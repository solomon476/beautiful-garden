import React, { useEffect, useState } from 'react';
import { Lock, MessageCircle, Shuffle, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { chapter3ActivityService } from '../../services/chapter3ActivityService';
import { authService } from '../../services/authService';
import { soundEngine } from '../../utils/audio';
import {
  CHAPTER_3_QUESTIONS_DECK,
  CHAPTER_3_THIS_OR_THAT,
  getThisOrThatPairStatus,
  pickRandomQuestion,
  type Chapter3QuestionAnswer,
  type Chapter3QuestionCategory,
  type Chapter3QuestionItem,
  type Chapter3ThisOrThatVote,
} from '../../utils/chapter3Helpers';
import styles from './FirstLight.module.css';

const QUESTION_FILTERS: readonly { id: Chapter3QuestionCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'deep', label: 'Deep' },
  { id: 'funny', label: 'Funny' },
  { id: 'childhood', label: 'Childhood' },
  { id: 'future', label: '2027' },
] as const;

export const FirstLightGames: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'thisthat' | 'questions'>('thisthat');
  const [votes, setVotes] = useState<Chapter3ThisOrThatVote[]>(() =>
    chapter3ActivityService.getCachedThisOrThatVotes()
  );
  const [answers, setAnswers] = useState<Chapter3QuestionAnswer[]>(() =>
    chapter3ActivityService.getCachedQuestionAnswers()
  );
  const [authedUser, setAuthedUser] = useState(() => authService.getAuthenticatedUser());
  const [qCategory, setQCategory] = useState<Chapter3QuestionCategory | 'all'>('all');
  const [activeQuestion, setActiveQuestion] = useState<Chapter3QuestionItem>(
    CHAPTER_3_QUESTIONS_DECK[0]
  );
  const [answerDraft, setAnswerDraft] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      setVotes(chapter3ActivityService.getCachedThisOrThatVotes());
      setAnswers(chapter3ActivityService.getCachedQuestionAnswers());
    };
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

  const handleVote = async (promptId: string, choice: 'A' | 'B') => {
    if (!authedUser) {
      setErrorMsg('Sign in inside Our Garden (Solomon or Noella) to pick your answer.');
      return;
    }
    setErrorMsg(null);
    setBusyKey(`${promptId}-${choice}`);
    try {
      await chapter3ActivityService.submitThisOrThatVote(promptId, choice);
      const updatedVotes = chapter3ActivityService.getCachedThisOrThatVotes();
      const pair = getThisOrThatPairStatus(promptId, updatedVotes, authedUser.id);
      if (pair.isMatch) {
        soundEngine.playHarpStrum();
        try {
          confetti({
            particleCount: 45,
            spread: 65,
            origin: { y: 0.65 },
            colors: ['#fde68a', '#f59e0b', '#34d399', '#ffffff'],
          });
        } catch {
          // ignore headless env
        }
      } else {
        soundEngine.playSparkle();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save choice right now.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleShuffleQuestion = (nextCat: Chapter3QuestionCategory | 'all' = qCategory) => {
    soundEngine.playSparkle();
    setQCategory(nextCat);
    const nextQ = pickRandomQuestion(nextCat, activeQuestion.id);
    setActiveQuestion(nextQ);
    setAnswerDraft('');
    setErrorMsg(null);
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerDraft.trim() || busyKey) return;
    setErrorMsg(null);
    setBusyKey(`qna-${activeQuestion.id}`);
    try {
      await chapter3ActivityService.submitQuestionAnswer(activeQuestion.id, answerDraft);
      soundEngine.playSparkle();
      setAnswerDraft('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save answer right now.');
    } finally {
      setBusyKey(null);
    }
  };

  const qAnswers = answers.filter((a) => a.questionId === activeQuestion.id);
  const myAnswer = authedUser ? qAnswers.find((a) => a.userId === authedUser.id) || null : null;
  const partnerAnswer = authedUser ? qAnswers.find((a) => a.userId !== authedUser.id) || null : null;

  return (
    <section id="first-light-games" className={styles.sectionWrap}>
      <div className={styles.sectionShell}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionBadge}>
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Mutual Reveal</span>
          </span>
          <h2 className={styles.sectionTitle}>This or That &amp; Deep Prompts ✨</h2>
          <p className={styles.sectionSub}>
            Both picks stay sealed until both of us respond — then they unlock side-by-side.
          </p>

          <div className={styles.gameSwitchRow}>
            <button
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                setActiveTab('thisthat');
                setErrorMsg(null);
              }}
              className={`${styles.ideaChip} ${
                activeTab === 'thisthat' ? styles.ideaChipActive : ''
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>This or That</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                setActiveTab('questions');
                setErrorMsg(null);
              }}
              className={`${styles.ideaChip} ${
                activeTab === 'questions' ? styles.ideaChipActive : ''
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Questions We Never Asked</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <p className={styles.errorText} style={{ textAlign: 'center', marginBottom: '0.85rem' }}>
            {errorMsg}
          </p>
        )}

        {activeTab === 'thisthat' ? (
          <div className={styles.totGrid}>
            {CHAPTER_3_THIS_OR_THAT.map((item) => {
              const pair = getThisOrThatPairStatus(item.id, votes, authedUser?.id);
              const myChoice = pair.mine?.choice || null;
              return (
                <div key={item.id} className={styles.totCard}>
                  <div className={styles.totBtns}>
                    <button
                      type="button"
                      disabled={busyKey === `${item.id}-A`}
                      onClick={() => void handleVote(item.id, 'A')}
                      className={`${styles.totOptionBtn} ${
                        myChoice === 'A' ? styles.totOptionActive : ''
                      }`}
                    >
                      <span>{item.emojiA}</span>
                      <span>{item.optionA}</span>
                    </button>
                    <span className={styles.totVs}>or</span>
                    <button
                      type="button"
                      disabled={busyKey === `${item.id}-B`}
                      onClick={() => void handleVote(item.id, 'B')}
                      className={`${styles.totOptionBtn} ${
                        myChoice === 'B' ? styles.totOptionActive : ''
                      }`}
                    >
                      <span>{item.emojiB}</span>
                      <span>{item.optionB}</span>
                    </button>
                  </div>

                  <div className={styles.totRevealBar}>
                    {!authedUser ? (
                      <span>Sign in inside Our Garden to lock your pick.</span>
                    ) : pair.bothAnswered ? (
                      <span className={pair.isMatch ? styles.totMatchText : ''}>
                        {pair.isMatch ? 'Matched! ✨ ' : 'Different vibes — '}
                        {pair.partner!.userName} picked{' '}
                        {pair.partner!.choice === 'A' ? item.optionA : item.optionB}
                      </span>
                    ) : pair.partner && !pair.mine ? (
                      <span className={styles.totSealed}>
                        <Lock className="w-3 h-3" />
                        <span>{pair.partner.userName} picked — tap yours to reveal</span>
                      </span>
                    ) : pair.mine && !pair.partner ? (
                      <span>Locked in — waiting for the other pick ✨</span>
                    ) : (
                      <span>Tap one to lock your side</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className={styles.qnaShell}>
            <div className={styles.chipRow} style={{ justifyContent: 'center' }}>
              {QUESTION_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleShuffleQuestion(f.id)}
                  className={`${styles.ideaChip} ${
                    qCategory === f.id ? styles.ideaChipActive : ''
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className={styles.qnaPromptCard}>
              <div className={styles.qnaMetaRow}>
                <span className={styles.timelineDate}>
                  {activeQuestion.category.toUpperCase()} PROMPT
                </span>
                <button
                  type="button"
                  onClick={() => handleShuffleQuestion(qCategory)}
                  className={styles.timelineJumpBtn}
                  style={{ marginTop: 0 }}
                >
                  <Shuffle className="w-3 h-3" />
                  <span>Shuffle</span>
                </button>
              </div>
              <p className={styles.qnaPromptText}>“{activeQuestion.text}”</p>
            </div>

            {authedUser ? (
              <form onSubmit={(e) => void handleSubmitAnswer(e)} className={styles.formBox}>
                <textarea
                  value={answerDraft}
                  onChange={(e) => setAnswerDraft(e.target.value)}
                  rows={3}
                  placeholder={
                    myAnswer
                      ? 'Update your sealed answer...'
                      : 'Write your answer — reveals together once both respond...'
                  }
                  className={styles.field}
                  style={{ marginBottom: '0.65rem' }}
                />
                <button
                  type="submit"
                  disabled={!answerDraft.trim() || busyKey === `qna-${activeQuestion.id}`}
                  className={styles.primaryGoldBtn}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {busyKey === `qna-${activeQuestion.id}`
                      ? 'Sealing...'
                      : myAnswer
                      ? 'Update Answer'
                      : 'Seal My Answer'}
                  </span>
                </button>
              </form>
            ) : (
              <div className={styles.emptyCard}>
                Sign in inside Our Garden (Solomon or Noella) to answer &amp; reveal together.
              </div>
            )}

            <div className={styles.qnaPairGrid}>
              <div className={styles.qnaAnswerBox}>
                <span className={styles.timelineDate}>Your Side</span>
                <p className={styles.qnaAnswerText}>
                  {myAnswer ? myAnswer.answer : 'Not answered yet.'}
                </p>
              </div>
              <div className={styles.qnaAnswerBox}>
                <span className={styles.timelineDate}>
                  {partnerAnswer ? partnerAnswer.userName : 'Partner Side'}
                </span>
                {myAnswer && partnerAnswer ? (
                  <p className={styles.qnaAnswerText}>{partnerAnswer.answer}</p>
                ) : partnerAnswer ? (
                  <p className={styles.totSealed} style={{ marginTop: '0.35rem' }}>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Answered! Seal yours to unlock &amp; read together.</span>
                  </p>
                ) : (
                  <p className={styles.qnaAnswerMuted}>Waiting for their answer...</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
