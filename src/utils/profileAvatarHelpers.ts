export type GardenCanonicalUser = 'solomon' | 'noella';

export interface ProfileAvatarRecord {
  username: GardenCanonicalUser;
  avatarUrl: string;
  updatedAt: string;
  updatedBy: string;
}

export const GARDEN_USER_IDS: Record<GardenCanonicalUser, string> = {
  solomon: 'user-solomon-uuid',
  noella: 'user-noella-uuid',
};

export const DEFAULT_GARDEN_AVATARS: Record<GardenCanonicalUser, string> = {
  solomon: '/assets/memories/photo-solomon-avatar.jpg',
  noella: '/assets/memories/photo-sun-portrait.jpg',
};

export function normalizeGardenUsername(raw?: string | null): GardenCanonicalUser | null {
  const normalized = (raw || '').trim().toLowerCase();
  if (normalized === 'solomon') return 'solomon';
  if (normalized === 'noella' || normalized === 'ella') return 'noella';
  return null;
}

/**
 * Merges cloud and local avatar records per canonical user (solomon / noella),
 * preserving whichever change has the newest updatedAt timestamp.
 */
export function mergeProfileAvatarRecords(
  records: ProfileAvatarRecord[]
): Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>> {
  const byUser: Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>> = {};
  for (const rec of records) {
    const username = normalizeGardenUsername(rec?.username);
    const trimmedUrl = typeof rec?.avatarUrl === 'string' ? rec.avatarUrl.trim() : '';
    if (!username || !trimmedUrl) continue;

    const candidate: ProfileAvatarRecord = {
      username,
      avatarUrl: trimmedUrl,
      updatedAt: rec.updatedAt || new Date(0).toISOString(),
      updatedBy: rec.updatedBy || username,
    };
    const prev = byUser[username];
    const prevTs = prev ? Date.parse(prev.updatedAt) || 0 : -1;
    const nextTs = Date.parse(candidate.updatedAt) || 0;
    if (!prev || nextTs >= prevTs) {
      byUser[username] = candidate;
    }
  }
  return byUser;
}

/**
 * If a partner customized their avatar locally on a device prior to cloud sync rollout
 * and Supabase has no cloud record for them yet, surface it once for upload.
 */
export function resolvePendingLocalAvatarToPush(
  localCustomAvatars: Partial<Record<GardenCanonicalUser, string | null | undefined>>,
  cloudByUser: Partial<Record<GardenCanonicalUser, ProfileAvatarRecord>>,
  activeUsername?: string | null,
  defaultAvatars: Record<GardenCanonicalUser, string> = DEFAULT_GARDEN_AVATARS
): { username: GardenCanonicalUser; avatarUrl: string } | null {
  const target = normalizeGardenUsername(activeUsername);
  if (!target) return null;
  if (cloudByUser[target]?.avatarUrl) return null;

  const localUrl = (localCustomAvatars[target] || '').trim();
  if (!localUrl || localUrl === defaultAvatars[target]) return null;

  return { username: target, avatarUrl: localUrl };
}
