import React, { useEffect, useState } from 'react';
import { Mic, Send, Trash2 } from 'lucide-react';
import { chapter3ActivityService } from '../../services/chapter3ActivityService';
import { authService } from '../../services/authService';
import { soundEngine } from '../../utils/audio';
import { VoiceNoteRecorder } from '../garden/VoiceNoteRecorder';
import { GardenAudioPlayer } from '../garden/GardenAudioPlayer';
import type { Chapter3VoiceEntry } from '../../utils/chapter3Helpers';
import styles from './FirstLight.module.css';

export const FirstLightVoiceExchange: React.FC = () => {
  const [voices, setVoices] = useState<Chapter3VoiceEntry[]>(() =>
    chapter3ActivityService.getCachedVoices()
  );
  const [authedUser, setAuthedUser] = useState(() => authService.getAuthenticatedUser());
  const [showRecorder, setShowRecorder] = useState(false);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [voiceDataUrl, setVoiceDataUrl] = useState('');
  const [voiceDuration, setVoiceDuration] = useState(0);
  const [isPosting, setIsPosting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setVoices(chapter3ActivityService.getCachedVoices());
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

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voiceDataUrl || isPosting) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setIsPosting(true);
    try {
      await chapter3ActivityService.addVoiceNote({
        title,
        caption,
        voiceDataUrl,
        voiceDuration,
      });
      soundEngine.playSparkle();
      setTitle('');
      setCaption('');
      setVoiceDataUrl('');
      setVoiceDuration(0);
      setShowRecorder(false);
      setStatusMsg('Voice note posted to our 2027 Exchange 🎙️');
      window.setTimeout(() => setStatusMsg(null), 3500);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not post voice note right now.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleDelete = async (voiceId: string) => {
    if (busyId) return;
    setBusyId(voiceId);
    try {
      await chapter3ActivityService.deleteVoiceNote(voiceId);
      soundEngine.playSparkle();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section id="first-light-voices" className={styles.sectionWrap}>
      <div className={styles.sectionShell}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionBadge}>
            <Mic className="w-3.5 h-3.5" />
            <span>Two-Way Audio</span>
          </span>
          <h2 className={styles.sectionTitle}>New Year Voice Exchange 🎙️</h2>
          <p className={styles.sectionSub}>
            Say something honest for 2027, tell a quick story, laugh, or hum a verse — open for both of us anytime.
          </p>
        </div>

        {/* Composer */}
        <div className={styles.formBox}>
          {!authedUser ? (
            <p className={styles.statusText} style={{ textAlign: 'center', marginTop: 0 }}>
              Sign in inside Our Garden (Solomon or Noella) to record and trade voice notes.
            </p>
          ) : (
            <form onSubmit={(e) => void handlePost(e)}>
              <div className={styles.fieldGrid}>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Title (e.g. 'Midnight wish for 2027')"
                  className={styles.field}
                />
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Short note (optional)..."
                  className={styles.field}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '0.65rem',
                  marginBottom: showRecorder || voiceDataUrl ? '0.85rem' : 0,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSparkle();
                    setShowRecorder((prev) => !prev);
                  }}
                  className={styles.secondaryGoldBtn}
                >
                  <Mic className="w-4 h-4" />
                  <span>
                    {showRecorder
                      ? 'Hide Recorder'
                      : voiceDataUrl
                      ? `Re-record (${voiceDuration}s)`
                      : 'Record Voice Note'}
                  </span>
                </button>

                {voiceDataUrl && !showRecorder && (
                  <button
                    type="submit"
                    disabled={isPosting}
                    className={styles.primaryGoldBtn}
                  >
                    <Send className="w-4 h-4" />
                    <span>{isPosting ? 'Posting...' : 'Post Voice Note'}</span>
                  </button>
                )}
              </div>

              {showRecorder && (
                <VoiceNoteRecorder
                  onRecorded={(dataUrl, dur) => {
                    setVoiceDataUrl(dataUrl);
                    setVoiceDuration(dur);
                    setShowRecorder(false);
                    soundEngine.playSparkle();
                  }}
                  onCancel={() => setShowRecorder(false)}
                />
              )}

              {voiceDataUrl && !showRecorder && (
                <GardenAudioPlayer
                  src={voiceDataUrl}
                  title={title.trim() || 'Preview Your 2027 Voice Note'}
                  subtitle={`${voiceDuration}s • Ready to post`}
                  expectedDuration={voiceDuration}
                  isVoiceNote
                />
              )}

              {errorMsg && <p className={styles.errorText}>{errorMsg}</p>}
              {statusMsg && <p className={styles.statusText}>{statusMsg}</p>}
            </form>
          )}
        </div>

        {/* Feed */}
        {voices.length === 0 ? (
          <div className={styles.emptyCard}>
            No 2027 voice notes recorded yet — whoever hits record first sets the tone 🎙️
          </div>
        ) : (
          <div className={styles.voiceGrid}>
            {voices.map((entry) => {
              const canDelete = Boolean(authedUser && entry.authorId === authedUser.id);
              return (
                <div key={entry.id} className={styles.voiceCard}>
                  <div className={styles.voiceCardHeader}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className={styles.planTitle}>{entry.title}</div>
                      <div className={styles.planMeta}>
                        From {entry.authorName}
                        {entry.voiceDuration ? ` • ${entry.voiceDuration}s` : ''}
                      </div>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        disabled={busyId === entry.id}
                        onClick={() => void handleDelete(entry.id)}
                        className={styles.deleteIconBtn}
                        aria-label="Delete voice note"
                        title="Remove voice note"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {entry.caption && <p className={styles.planNote}>{entry.caption}</p>}

                  <GardenAudioPlayer
                    src={entry.voiceDataUrl}
                    title={entry.title}
                    subtitle={
                      entry.voiceDuration
                        ? `From ${entry.authorName} • ${entry.voiceDuration}s`
                        : `From ${entry.authorName}`
                    }
                    expectedDuration={entry.voiceDuration}
                    isVoiceNote
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
