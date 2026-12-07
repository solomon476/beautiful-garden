import React, { useState, useEffect } from 'react';
import { Sparkles, Check } from 'lucide-react';
import {
  CHAPTER_2_RECAP_PROMPTS,
  type Chapter2RecapEntry,
  type Chapter2RecapPromptId,
} from '../../utils/chapter2Helpers';
import { chapter2ActivityService } from '../../services/chapter2ActivityService';
import { authService } from '../../services/authService';
import { soundEngine } from '../../utils/audio';
import styles from './ShorelineInteractive.module.css';

export const ShorelineRecapBoard: React.FC = () => {
  const [entries, setEntries] = useState<Chapter2RecapEntry[]>(() =>
    chapter2ActivityService.getCachedRecap()
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedToastId, setSavedToastId] = useState<string | null>(null);
  const [authedUser, setAuthedUser] = useState(() => authService.getAuthenticatedUser());

  useEffect(() => {
    const refresh = () => setEntries(chapter2ActivityService.getCachedRecap());
    const unsub = chapter2ActivityService.subscribe(refresh);
    const unsubAuth = authService.subscribeUser(() =>
      setAuthedUser(authService.getAuthenticatedUser())
    );
    const stopRealtime = chapter2ActivityService.initRealtime();
    void chapter2ActivityService.syncFromCloud();
    return () => {
      unsub();
      unsubAuth();
      stopRealtime();
    };
  }, []);

  const handleSave = async (promptId: Chapter2RecapPromptId) => {
    if (!authedUser) return;
    const text = (drafts[promptId] ?? '').trim();
    if (!text || savingId) return;
    setSavingId(promptId);
    try {
      await chapter2ActivityService.saveRecapAnswer(promptId, text);
      soundEngine.playChime(659.25, 0.9, 0.08);
      setDrafts((prev) => ({ ...prev, [promptId]: '' }));
      setSavedToastId(promptId);
      window.setTimeout(() => setSavedToastId((cur) => (cur === promptId ? null : cur)), 2500);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className={styles.recapBoard}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className={styles.badge}>
            <Sparkles className="w-3.5 h-3.5" />
            <span>Two-Way Chapter 2 Recap</span>
          </span>
          <h3 className="font-serif text-xl sm:text-2xl font-bold text-white mt-2">
            Both Sides of Today ✨
          </h3>
        </div>
        {!authedUser && (
          <span className="text-xs text-sky-200/80">
            Sign in inside Our Garden to add or update your side
          </span>
        )}
      </div>

      <div className={styles.recapList}>
        {CHAPTER_2_RECAP_PROMPTS.map((prompt) => {
          const solomonEntry = entries.find(
            (e) => e.promptId === prompt.id && e.userId === 'user-solomon-uuid'
          );
          const noellaEntry = entries.find(
            (e) => e.promptId === prompt.id && e.userId === 'user-noella-uuid'
          );
          const myCurrent =
            authedUser?.username === 'solomon' ? solomonEntry?.answer : noellaEntry?.answer;

          return (
            <div key={prompt.id} className={styles.promptCard}>
              <h4 className={styles.promptTitle}>{prompt.label}</h4>

              <div className={styles.twoSidesGrid}>
                <div className={styles.sideBox}>
                  <div className={styles.sideLabel}>
                    <span>Solomon 🌿</span>
                    {solomonEntry && <span className="text-emerald-300 text-[10px]">Saved ✓</span>}
                  </div>
                  {solomonEntry ? (
                    <p className={styles.sideAnswer}>{solomonEntry.answer}</p>
                  ) : (
                    <p className={styles.sideEmpty}>Waiting for Solomon’s note...</p>
                  )}
                </div>

                <div className={styles.sideBox}>
                  <div className={styles.sideLabel}>
                    <span>Noella ✨</span>
                    {noellaEntry && <span className="text-amber-300 text-[10px]">Saved ✓</span>}
                  </div>
                  {noellaEntry ? (
                    <p className={styles.sideAnswer}>{noellaEntry.answer}</p>
                  ) : (
                    <p className={styles.sideEmpty}>Waiting for Noella’s note...</p>
                  )}
                </div>
              </div>

              {authedUser && (
                <div className={styles.inlineForm}>
                  <input
                    type="text"
                    value={drafts[prompt.id] ?? ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [prompt.id]: e.target.value }))
                    }
                    placeholder={myCurrent ? `Update your answer (${myCurrent})` : prompt.placeholder}
                    className={styles.inlineInput}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSave(prompt.id);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={savingId === prompt.id || !(drafts[prompt.id] ?? '').trim()}
                    onClick={() => void handleSave(prompt.id)}
                    className={styles.inlineSaveBtn}
                  >
                    {savedToastId === prompt.id ? (
                      <span className="inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Saved
                      </span>
                    ) : savingId === prompt.id ? (
                      'Saving...'
                    ) : (
                      'Save ✨'
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

