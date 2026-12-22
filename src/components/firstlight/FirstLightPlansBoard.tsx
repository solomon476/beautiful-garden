import React, { useEffect, useState } from 'react';
import { CalendarCheck2, Check, Plus, Sparkles, Trash2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { chapter3ActivityService } from '../../services/chapter3ActivityService';
import { authService } from '../../services/authService';
import { soundEngine } from '../../utils/audio';
import {
  CHAPTER_3_QUICK_PLANS,
  getChapter3Progress,
  type Chapter3FirstPlan,
} from '../../utils/chapter3Helpers';
import styles from './FirstLight.module.css';

export const FirstLightPlansBoard: React.FC = () => {
  const [plans, setPlans] = useState<Chapter3FirstPlan[]>(() =>
    chapter3ActivityService.getCachedPlans()
  );
  const [authedUser, setAuthedUser] = useState(() => authService.getAuthenticatedUser());
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setPlans(chapter3ActivityService.getCachedPlans());
    const unsub = chapter3ActivityService.subscribe(refresh);
    const unsubAuth = authService.subscribeUser(() =>
      setAuthedUser(authService.getAuthenticatedUser())
    );
    const stopRealtime = chapter3ActivityService.initRealtime();
    void chapter3ActivityService.syncFromCloud();
    return () => {
      unsub();
      unsubAuth();
      stopRealtime();
    };
  }, []);

  const progress = getChapter3Progress(plans);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSaving) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setIsSaving(true);
    try {
      await chapter3ActivityService.addPlan(title, note);
      soundEngine.playSparkle();
      setTitle('');
      setNote('');
      setStatusMsg('Added to our 2027 Firsts board ✨');
      window.setTimeout(() => setStatusMsg(null), 3200);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not add plan right now.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggle = async (plan: Chapter3FirstPlan) => {
    if (busyId) return;
    setErrorMsg(null);
    setBusyId(plan.id);
    try {
      const updated = await chapter3ActivityService.togglePlanDone(plan.id);
      if (updated?.completed) {
        soundEngine.playHarpStrum();
        try {
          confetti({
            particleCount: 45,
            spread: 65,
            origin: { y: 0.6 },
            colors: ['#fde68a', '#f59e0b', '#34d399', '#ffffff'],
          });
        } catch {
          // ignore headless canvas
        }
      } else {
        soundEngine.playSparkle();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Sign in inside Our Garden to update this board.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (planId: string) => {
    if (busyId) return;
    setBusyId(planId);
    try {
      await chapter3ActivityService.deletePlan(planId);
      soundEngine.playSparkle();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section id="first-light-plans" className={styles.sectionWrap}>
      <div className={styles.sectionShell}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionBadge}>
            <CalendarCheck2 className="w-3.5 h-3.5" />
            <span>Two-Way Shared List</span>
          </span>
          <h2 className={styles.sectionTitle}>Our 2027 Firsts ✨</h2>
          <p className={styles.sectionSub}>
            Both of us can add 3–5 simple plans, zero-cost hangs, or small promises for 2027 — then tick them off together as they happen.
          </p>

          {progress.total > 0 && (
            <div className={styles.progressWrap}>
              <div className={styles.progressMeta}>
                <span>
                  {progress.done} / {progress.total} done together
                </span>
                <span>{progress.percent}%</span>
              </div>
              <div className={styles.progressTrack}>
                <div
                  className={styles.progressFill}
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Add New Plan Form */}
        <div className={styles.formBox}>
          {!authedUser ? (
            <p className={styles.statusText} style={{ textAlign: 'center', marginTop: 0 }}>
              Sign in inside Our Garden (Solomon or Noella) to add or tick off 2027 plans.
            </p>
          ) : (
            <form onSubmit={(e) => void handleAdd(e)}>
              <div className={styles.chipRow}>
                {CHAPTER_3_QUICK_PLANS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    className={styles.ideaChip}
                    onClick={() => {
                      soundEngine.playSparkle();
                      setTitle(idea);
                    }}
                  >
                    <Plus className="w-3 h-3" />
                    <span>{idea}</span>
                  </button>
                ))}
              </div>

              <div className={styles.fieldGrid}>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Add a 2027 plan or promise..."
                  className={styles.field}
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional note or vibe..."
                  className={styles.field}
                />
              </div>

              <button
                type="submit"
                disabled={isSaving || !title.trim()}
                className={styles.primaryGoldBtn}
              >
                <Sparkles className="w-4 h-4" />
                <span>{isSaving ? 'Adding...' : 'Add to 2027 Firsts'}</span>
              </button>

              {errorMsg && <p className={styles.errorText}>{errorMsg}</p>}
              {statusMsg && <p className={styles.statusText}>{statusMsg}</p>}
            </form>
          )}
        </div>

        {/* Shared Checklist */}
        {plans.length === 0 ? (
          <div className={styles.emptyCard}>
            No 2027 Firsts on the board yet — drop the first one whenever midnight arrives ✨
          </div>
        ) : (
          <div className={styles.plansList}>
            {plans.map((plan) => {
              const canDelete = Boolean(authedUser && plan.authorId === authedUser.id);
              return (
                <div
                  key={plan.id}
                  className={`${styles.planRow} ${plan.completed ? styles.planRowDone : ''}`}
                >
                  <button
                    type="button"
                    disabled={busyId === plan.id}
                    onClick={() => void handleToggle(plan)}
                    className={`${styles.checkBtn} ${plan.completed ? styles.checkBtnDone : ''}`}
                    aria-label={plan.completed ? 'Mark plan undone' : 'Mark plan completed'}
                    title={plan.completed ? 'Mark undone' : 'Tick off together'}
                  >
                    {plan.completed ? <Check className="w-4 h-4" /> : null}
                  </button>

                  <div className={styles.planBody}>
                    <div
                      className={`${styles.planTitle} ${
                        plan.completed ? styles.planTitleDone : ''
                      }`}
                    >
                      {plan.title}
                    </div>
                    {plan.note && <div className={styles.planNote}>{plan.note}</div>}
                    <div className={styles.planMeta}>
                      Added by {plan.authorName}
                      {plan.completed && plan.completedByName
                        ? ` · Done by ${plan.completedByName} ✓`
                        : ''}
                    </div>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      disabled={busyId === plan.id}
                      onClick={() => void handleDelete(plan.id)}
                      className={styles.deleteIconBtn}
                      aria-label="Delete plan"
                      title="Remove plan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
