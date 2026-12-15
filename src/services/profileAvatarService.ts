import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { createRefCountedRealtime } from '../utils/realtimeSingleton';
import {
  GARDEN_USER_IDS,
  mergeProfileAvatarRecords,
  normalizeGardenUsername,
  type GardenCanonicalUser,
  type ProfileAvatarRecord,
} from '../utils/profileAvatarHelpers';

export const PROFILE_AVATAR_QUESTION_ID = '__garden_profile_avatar__';
const STORAGE_KEY_META = 'perfect_time_profile_avatars_meta_v1';

type AvatarSyncListener = (
  merged: Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>>,
  remote: Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>>
) => void;

const listeners = new Set<AvatarSyncListener>();

function notifyListeners(
  merged: Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>>,
  remote: Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>>
): void {
  listeners.forEach((fn) => {
    try {
      fn(merged, remote);
    } catch {
      // ignore listener errors cleanly
    }
  });
}

function readLocalAvatarMeta(): Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_META);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalAvatarMeta(
  map: Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_META, JSON.stringify(map));
  } catch {
    // ignore storage quota limits cleanly
  }
}

const acquireAvatarRealtime = createRefCountedRealtime(
  'garden-profile-avatar-sync',
  (channel) =>
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'question_responses',
        filter: `question_id=eq.${PROFILE_AVATAR_QUESTION_ID}`,
      },
      () => {
        void profileAvatarService.syncFromCloud();
      }
    )
);

export const profileAvatarService = {
  subscribe(listener: AvatarSyncListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  initRealtime(): () => void {
    return acquireAvatarRealtime(supabase, isLiveSupabaseConfigured);
  },

  getLocalMeta(): Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>> {
    return readLocalAvatarMeta();
  },

  async saveAvatar(
    usernameInput: string,
    avatarUrl: string,
    updatedById?: string
  ): Promise<ProfileAvatarRecord | null> {
    const canonical = normalizeGardenUsername(usernameInput);
    const trimmed = avatarUrl.trim();
    if (!canonical || !trimmed) return null;

    const record: ProfileAvatarRecord = {
      username: canonical,
      avatarUrl: trimmed,
      updatedAt: new Date().toISOString(),
      updatedBy: updatedById || GARDEN_USER_IDS[canonical],
    };

    const nextMeta = {
      ...readLocalAvatarMeta(),
      [canonical]: record,
    };
    writeLocalAvatarMeta(nextMeta);

    if (isLiveSupabaseConfigured && supabase) {
      try {
        await supabase.from('question_responses').upsert({
          id: `profile-avatar-${canonical}`,
          question_id: PROFILE_AVATAR_QUESTION_ID,
          user_id: GARDEN_USER_IDS[canonical],
          response: JSON.stringify(record),
          is_shared: true,
        });
      } catch (err) {
        console.warn('Could not sync profile avatar to cloud:', err);
      }
    }

    return record;
  },

  async syncFromCloud(): Promise<{
    merged: Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>>;
    remote: Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>>;
  }> {
    const localMeta = readLocalAvatarMeta();
    if (!isLiveSupabaseConfigured || !supabase) {
      return { merged: localMeta, remote: {} };
    }

    try {
      const { data, error } = await supabase
        .from('question_responses')
        .select('id, user_id, response, created_at')
        .eq('question_id', PROFILE_AVATAR_QUESTION_ID);

      if (error || !data) {
        return { merged: localMeta, remote: {} };
      }

      const remoteRecords: ProfileAvatarRecord[] = [];
      for (const row of data) {
        try {
          const payload = JSON.parse(row.response || '{}') as Partial<ProfileAvatarRecord>;
          const canonical = normalizeGardenUsername(payload.username);
          if (canonical && typeof payload.avatarUrl === 'string' && payload.avatarUrl.trim()) {
            remoteRecords.push({
              username: canonical,
              avatarUrl: payload.avatarUrl.trim(),
              updatedAt: payload.updatedAt || row.created_at || new Date(0).toISOString(),
              updatedBy: payload.updatedBy || row.user_id || canonical,
            });
          }
        } catch {
          // ignore malformed row payloads cleanly
        }
      }

      const remoteByUser = mergeProfileAvatarRecords(remoteRecords);
      const localList = Object.values(localMeta).filter(Boolean) as ProfileAvatarRecord[];
      const merged = mergeProfileAvatarRecords([...localList, ...remoteRecords]);

      writeLocalAvatarMeta(merged);
      notifyListeners(merged, remoteByUser);
      return { merged, remote: remoteByUser };
    } catch (err) {
      console.warn('Profile avatar cloud sync warning:', err);
      return { merged: localMeta, remote: {} };
    }
  },
};
