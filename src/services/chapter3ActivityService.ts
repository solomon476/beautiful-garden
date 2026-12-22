import { supabase, isLiveSupabaseConfigured } from './supabaseClient';
import { authService } from './authService';
import { notificationService } from './notificationService';
import { createRefCountedRealtime } from '../utils/realtimeSingleton';
import {
  mergeChapter3Plans,
  mergeChapter3Voices,
  mergeChapter3Answers,
  mergeThisOrThatVotes,
  reconcileChapter3PlansWithCloud,
  reconcileChapter3VoicesWithCloud,
  type Chapter3FirstPlan,
  type Chapter3PlanCategory,
  type Chapter3QuestionAnswer,
  type Chapter3ThisOrThatVote,
  type Chapter3VoiceEntry,
} from '../utils/chapter3Helpers';

export const CH3_PLANS_QID = '__garden_ch3_firsts__';
export const CH3_VOICES_QID = '__garden_ch3_voices__';
export const CH3_THIS_THAT_QID = '__garden_ch3_thisthat__';
export const CH3_QNA_QID = '__garden_ch3_qna__';

const STORAGE_KEY_PLANS = 'pt_ch3_firsts_v1';
const STORAGE_KEY_PLANS_DELETED = 'pt_ch3_firsts_deleted_v1';
const STORAGE_KEY_PLANS_KNOWN = 'pt_ch3_firsts_known_v1';
const STORAGE_KEY_VOICES = 'pt_ch3_voices_v1';
const STORAGE_KEY_VOICES_DELETED = 'pt_ch3_voices_deleted_v1';
const STORAGE_KEY_VOICES_KNOWN = 'pt_ch3_voices_known_v1';
const STORAGE_KEY_THIS_THAT = 'pt_ch3_thisthat_v1';
const STORAGE_KEY_QNA = 'pt_ch3_qna_v1';

const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors cleanly
    }
  });
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors cleanly
  }
}

function recordId(key: string, id: string, limit = 250): string[] {
  const existing = readLocalJson<string[]>(key, []);
  const next = Array.from(new Set([...(Array.isArray(existing) ? existing.map(String) : []), id])).slice(-limit);
  writeLocalJson(key, next);
  return next;
}

const acquireChapter3Realtime = createRefCountedRealtime(
  'garden-chapter3-firstlight-sync',
  (channel) =>
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'question_responses',
      },
      (payload: any) => {
        const qid = payload?.new?.question_id || payload?.old?.question_id;
        if (
          qid === CH3_PLANS_QID ||
          qid === CH3_VOICES_QID ||
          qid === CH3_THIS_THAT_QID ||
          qid === CH3_QNA_QID
        ) {
          void chapter3ActivityService.syncFromCloud();
        }
      }
    )
);

export const chapter3ActivityService = {
  getCachedPlans(): Chapter3FirstPlan[] {
    return mergeChapter3Plans(
      readLocalJson<Chapter3FirstPlan[]>(STORAGE_KEY_PLANS, []),
      readLocalJson<string[]>(STORAGE_KEY_PLANS_DELETED, [])
    );
  },

  getCachedVoices(): Chapter3VoiceEntry[] {
    return mergeChapter3Voices(
      readLocalJson<Chapter3VoiceEntry[]>(STORAGE_KEY_VOICES, []),
      readLocalJson<string[]>(STORAGE_KEY_VOICES_DELETED, [])
    );
  },

  getCachedThisOrThatVotes(): Chapter3ThisOrThatVote[] {
    return mergeThisOrThatVotes(
      readLocalJson<Chapter3ThisOrThatVote[]>(STORAGE_KEY_THIS_THAT, [])
    );
  },

  getCachedQuestionAnswers(): Chapter3QuestionAnswer[] {
    return mergeChapter3Answers(
      readLocalJson<Chapter3QuestionAnswer[]>(STORAGE_KEY_QNA, [])
    );
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  initRealtime(): () => void {
    return acquireChapter3Realtime(supabase, isLiveSupabaseConfigured);
  },

  async syncFromCloud(): Promise<void> {
    const localPlans = this.getCachedPlans();
    const localVoices = this.getCachedVoices();
    const localVotes = this.getCachedThisOrThatVotes();
    const localAnswers = this.getCachedQuestionAnswers();
    if (!isLiveSupabaseConfigured || !supabase) return;

    try {
      const { data, error } = await supabase
        .from('question_responses')
        .select('id, user_id, question_id, response, created_at')
        .in('question_id', [CH3_PLANS_QID, CH3_VOICES_QID, CH3_THIS_THAT_QID, CH3_QNA_QID]);

      if (error || !data) return;

      const remotePlans: Chapter3FirstPlan[] = [];
      const remoteVoices: Chapter3VoiceEntry[] = [];
      const remoteVotes: Chapter3ThisOrThatVote[] = [];
      const remoteAnswers: Chapter3QuestionAnswer[] = [];

      for (const row of data) {
        try {
          const payload = JSON.parse(row.response || '{}');
          if (row.question_id === CH3_PLANS_QID && payload.title) {
            remotePlans.push({
              id: String(payload.id || row.id),
              title: String(payload.title),
              note: payload.note ? String(payload.note) : undefined,
              category: payload.category || undefined,
              authorId: String(payload.authorId || row.user_id),
              authorName: String(payload.authorName || 'Garden'),
              completed: Boolean(payload.completed),
              completedById: payload.completedById ? String(payload.completedById) : undefined,
              completedByName: payload.completedByName ? String(payload.completedByName) : undefined,
              completedAt: payload.completedAt ? String(payload.completedAt) : undefined,
              createdAt: String(payload.createdAt || row.created_at || new Date().toISOString()),
              updatedAt: String(payload.updatedAt || row.created_at || new Date().toISOString()),
            });
          } else if (
            row.question_id === CH3_VOICES_QID &&
            typeof payload.voiceDataUrl === 'string' &&
            payload.voiceDataUrl.startsWith('data:audio/')
          ) {
            remoteVoices.push({
              id: String(payload.id || row.id),
              authorId: String(payload.authorId || row.user_id),
              authorName: String(payload.authorName || 'Garden'),
              title: String(payload.title || '2027 Voice Note'),
              caption: payload.caption ? String(payload.caption) : undefined,
              voiceDataUrl: payload.voiceDataUrl,
              voiceDuration:
                typeof payload.voiceDuration === 'number' && payload.voiceDuration > 0
                  ? payload.voiceDuration
                  : undefined,
              createdAt: String(payload.createdAt || row.created_at || new Date().toISOString()),
              updatedAt: String(payload.updatedAt || row.created_at || new Date().toISOString()),
            });
          } else if (
            row.question_id === CH3_THIS_THAT_QID &&
            payload.promptId &&
            (payload.choice === 'A' || payload.choice === 'B')
          ) {
            remoteVotes.push({
              promptId: String(payload.promptId),
              userId: String(payload.userId || row.user_id),
              userName: String(payload.userName || 'Garden'),
              choice: payload.choice,
              updatedAt: String(payload.updatedAt || row.created_at || new Date().toISOString()),
            });
          } else if (
            row.question_id === CH3_QNA_QID &&
            payload.questionId &&
            payload.answer
          ) {
            remoteAnswers.push({
              questionId: String(payload.questionId),
              userId: String(payload.userId || row.user_id),
              userName: String(payload.userName || 'Garden'),
              answer: String(payload.answer),
              updatedAt: String(payload.updatedAt || row.created_at || new Date().toISOString()),
            });
          }
        } catch {
          // ignore malformed row payloads cleanly
        }
      }

      const planSync = reconcileChapter3PlansWithCloud({
        localPlans,
        remotePlans,
        knownCloudIds: readLocalJson<string[]>(STORAGE_KEY_PLANS_KNOWN, []),
        deletedIds: readLocalJson<string[]>(STORAGE_KEY_PLANS_DELETED, []),
      });
      writeLocalJson(STORAGE_KEY_PLANS, planSync.mergedPlans);
      writeLocalJson(STORAGE_KEY_PLANS_KNOWN, planSync.nextKnownCloudIds);
      writeLocalJson(STORAGE_KEY_PLANS_DELETED, planSync.nextDeletedIds);
      for (const prunedId of planSync.prunedIds) {
        notificationService.removeNotificationsForEntity(prunedId);
      }

      const voiceSync = reconcileChapter3VoicesWithCloud({
        localVoices,
        remoteVoices,
        knownCloudIds: readLocalJson<string[]>(STORAGE_KEY_VOICES_KNOWN, []),
        deletedIds: readLocalJson<string[]>(STORAGE_KEY_VOICES_DELETED, []),
      });
      writeLocalJson(STORAGE_KEY_VOICES, voiceSync.mergedVoices);
      writeLocalJson(STORAGE_KEY_VOICES_KNOWN, voiceSync.nextKnownCloudIds);
      writeLocalJson(STORAGE_KEY_VOICES_DELETED, voiceSync.nextDeletedIds);
      for (const prunedId of voiceSync.prunedIds) {
        notificationService.removeNotificationsForEntity(prunedId);
      }

      writeLocalJson(
        STORAGE_KEY_THIS_THAT,
        mergeThisOrThatVotes([...localVotes, ...remoteVotes])
      );
      writeLocalJson(
        STORAGE_KEY_QNA,
        mergeChapter3Answers([...localAnswers, ...remoteAnswers])
      );

      notifyListeners();
    } catch (err) {
      console.warn('Chapter 3 sync warning:', err);
    }
  },

  async addPlan(
    title: string,
    note?: string,
    category?: Chapter3PlanCategory
  ): Promise<Chapter3FirstPlan> {
    const user = authService.getAuthenticatedUser();
    if (!user) throw new Error('Sign in inside Our Garden to add a 2027 plan.');
    const partner = authService.getPartner();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) throw new Error('Write a short 2027 plan first.');

    const nowIso = new Date().toISOString();
    const plan: Chapter3FirstPlan = {
      id: `ch3-plan-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: trimmedTitle,
      note: note?.trim() || undefined,
      category: category || 'experience',
      authorId: user.id,
      authorName: user.displayName || user.username,
      completed: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const next = mergeChapter3Plans([plan, ...this.getCachedPlans()], readLocalJson<string[]>(STORAGE_KEY_PLANS_DELETED, []));
    writeLocalJson(STORAGE_KEY_PLANS, next);
    recordId(STORAGE_KEY_PLANS_KNOWN, plan.id);
    notifyListeners();

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').upsert({
        id: plan.id,
        question_id: CH3_PLANS_QID,
        user_id: user.id,
        response: JSON.stringify(plan),
        is_shared: true,
      });
    }

    notificationService.sendNotification({
      id: `notif-ch3-plan-${plan.id}`,
      type: 'date',
      title: 'Added to 2027 Firsts ✨',
      message: plan.title,
      targetTab: 'first-light-plans',
      senderId: user.id,
      senderName: user.displayName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: plan.id,
    });

    return plan;
  },

  async togglePlanDone(planId: string): Promise<Chapter3FirstPlan | null> {
    const user = authService.getAuthenticatedUser();
    if (!user) throw new Error('Sign in inside Our Garden to update this list.');
    const partner = authService.getPartner();
    const existing = this.getCachedPlans().find((p) => p.id === planId);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const nextDone = !existing.completed;
    const updated: Chapter3FirstPlan = {
      ...existing,
      completed: nextDone,
      completedById: nextDone ? user.id : undefined,
      completedByName: nextDone ? user.displayName : undefined,
      completedAt: nextDone ? nowIso : undefined,
      updatedAt: nowIso,
    };

    const next = mergeChapter3Plans(
      [...this.getCachedPlans(), updated],
      readLocalJson<string[]>(STORAGE_KEY_PLANS_DELETED, [])
    );
    writeLocalJson(STORAGE_KEY_PLANS, next);
    notifyListeners();

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').upsert({
        id: updated.id,
        question_id: CH3_PLANS_QID,
        user_id: user.id,
        response: JSON.stringify(updated),
        is_shared: true,
      });
    }

    if (nextDone) {
      notificationService.sendNotification({
        id: `notif-ch3-done-${updated.id}-${nowIso}`,
        type: 'date',
        title: '2027 First Completed! ✨',
        message: `${user.displayName} ticked off "${updated.title}"`,
        targetTab: 'first-light-plans',
        senderId: user.id,
        senderName: user.displayName,
        recipientId: partner.id,
        isPrivate: false,
        entityId: updated.id,
      });
    }

    return updated;
  },

  async deletePlan(planId: string): Promise<void> {
    const user = authService.getAuthenticatedUser();
    if (!user) return;
    const existing = this.getCachedPlans().find((p) => p.id === planId);
    if (!existing || existing.authorId !== user.id) return;

    const deleted = recordId(STORAGE_KEY_PLANS_DELETED, planId, 200);
    const next = mergeChapter3Plans(
      this.getCachedPlans().filter((p) => p.id !== planId),
      deleted
    );
    writeLocalJson(STORAGE_KEY_PLANS, next);
    notificationService.removeNotificationsForEntity(planId);
    notifyListeners();

    if (isLiveSupabaseConfigured && supabase) {
      await supabase
        .from('question_responses')
        .delete()
        .eq('id', planId)
        .eq('user_id', user.id);
    }
  },

  async addVoiceNote(params: {
    title: string;
    caption?: string;
    voiceDataUrl: string;
    voiceDuration?: number;
  }): Promise<Chapter3VoiceEntry> {
    const user = authService.getAuthenticatedUser();
    if (!user) throw new Error('Sign in inside Our Garden to leave a voice note.');
    const partner = authService.getPartner();
    if (!params.voiceDataUrl.startsWith('data:audio/')) {
      throw new Error('Record a voice note before posting.');
    }

    const nowIso = new Date().toISOString();
    const entry: Chapter3VoiceEntry = {
      id: `ch3-voice-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorId: user.id,
      authorName: user.displayName || user.username,
      title: params.title.trim() || `New Year Voice Note from ${user.displayName}`,
      caption: params.caption?.trim() || undefined,
      voiceDataUrl: params.voiceDataUrl,
      voiceDuration: params.voiceDuration,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const next = mergeChapter3Voices(
      [entry, ...this.getCachedVoices()],
      readLocalJson<string[]>(STORAGE_KEY_VOICES_DELETED, [])
    );
    writeLocalJson(STORAGE_KEY_VOICES, next);
    recordId(STORAGE_KEY_VOICES_KNOWN, entry.id, 200);
    notifyListeners();

    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').upsert({
        id: entry.id,
        question_id: CH3_VOICES_QID,
        user_id: user.id,
        response: JSON.stringify(entry),
        is_shared: true,
      });
    }

    notificationService.sendNotification({
      id: `notif-ch3-voice-${entry.id}`,
      type: 'song',
      title: 'New Year Voice Note 🎙️',
      message: `${entry.title}${entry.voiceDuration ? ` (${entry.voiceDuration}s)` : ''}`,
      targetTab: 'first-light-voices',
      senderId: user.id,
      senderName: user.displayName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: entry.id,
    });

    return entry;
  },

  async deleteVoiceNote(voiceId: string): Promise<void> {
    const user = authService.getAuthenticatedUser();
    if (!user) return;
    const existing = this.getCachedVoices().find((v) => v.id === voiceId);
    if (!existing || existing.authorId !== user.id) return;

    const deleted = recordId(STORAGE_KEY_VOICES_DELETED, voiceId, 200);
    const next = mergeChapter3Voices(
      this.getCachedVoices().filter((v) => v.id !== voiceId),
      deleted
    );
    writeLocalJson(STORAGE_KEY_VOICES, next);
    notificationService.removeNotificationsForEntity(voiceId);
    notifyListeners();

    if (isLiveSupabaseConfigured && supabase) {
      await supabase
        .from('question_responses')
        .delete()
        .eq('id', voiceId)
        .eq('user_id', user.id);
    }
  },

  async submitThisOrThatVote(
    promptId: string,
    choice: 'A' | 'B'
  ): Promise<Chapter3ThisOrThatVote> {
    const user = authService.getAuthenticatedUser();
    if (!user) throw new Error('Sign in inside Our Garden to pick your side.');
    const partner = authService.getPartner();
    const entry: Chapter3ThisOrThatVote = {
      promptId,
      userId: user.id,
      userName: user.displayName || user.username,
      choice,
      updatedAt: new Date().toISOString(),
    };

    const next = mergeThisOrThatVotes([...this.getCachedThisOrThatVotes(), entry]);
    writeLocalJson(STORAGE_KEY_THIS_THAT, next);
    notifyListeners();

    const rowId = `ch3-tot-${promptId}-${user.id}`;
    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').upsert({
        id: rowId,
        question_id: CH3_THIS_THAT_QID,
        user_id: user.id,
        response: JSON.stringify(entry),
        is_shared: true,
      });
    }

    notificationService.sendNotification({
      id: `notif-ch3-tot-${promptId}-${user.id}-${entry.updatedAt}`,
      type: 'petal',
      title: 'This or That Picked ✨',
      message: `${user.displayName} locked in a choice — tap to match & reveal!`,
      targetTab: 'first-light-games',
      senderId: user.id,
      senderName: user.displayName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: rowId,
    });

    return entry;
  },

  async submitQuestionAnswer(
    questionId: string,
    answer: string
  ): Promise<Chapter3QuestionAnswer> {
    const user = authService.getAuthenticatedUser();
    if (!user) throw new Error('Sign in inside Our Garden to answer.');
    const partner = authService.getPartner();
    const trimmed = answer.trim();
    if (!trimmed) throw new Error('Write your answer before sealing it.');

    const entry: Chapter3QuestionAnswer = {
      questionId,
      userId: user.id,
      userName: user.displayName || user.username,
      answer: trimmed,
      updatedAt: new Date().toISOString(),
    };

    const next = mergeChapter3Answers([...this.getCachedQuestionAnswers(), entry]);
    writeLocalJson(STORAGE_KEY_QNA, next);
    notifyListeners();

    const rowId = `ch3-qna-${questionId}-${user.id}`;
    if (isLiveSupabaseConfigured && supabase) {
      await supabase.from('question_responses').upsert({
        id: rowId,
        question_id: CH3_QNA_QID,
        user_id: user.id,
        response: JSON.stringify(entry),
        is_shared: true,
      });
    }

    notificationService.sendNotification({
      id: `notif-ch3-qna-${questionId}-${user.id}-${entry.updatedAt}`,
      type: 'letter',
      title: 'Answered a 2027 Question 💬',
      message: `${user.displayName} sealed an answer — reply to reveal both together!`,
      targetTab: 'first-light-games',
      senderId: user.id,
      senderName: user.displayName,
      recipientId: partner.id,
      isPrivate: false,
      entityId: rowId,
    });

    return entry;
  },
};
