import React, { useState, useEffect } from 'react';
import { Mic, Music2, Pause, Play, Send, Trash2 } from 'lucide-react';
import { chapter2ActivityService } from '../../services/chapter2ActivityService';
import type { Chapter2BottleNote } from '../../utils/chapter2Helpers';
import { authService } from '../../services/authService';
import { soundGardenService } from '../../services/gardenService';
import { soundEngine, type AmbientTrackId } from '../../utils/audio';
import { VoiceNoteRecorder } from '../garden/VoiceNoteRecorder';
import styles from './ShorelineInteractive.module.css';

interface ShorelineBottleAndAudioProps {
  onOpenSoundGarden?: () => void;
}

export const ShorelineBottleAndAudio: React.FC<ShorelineBottleAndAudioProps> = ({
  onOpenSoundGarden,
}) => {
  const [notes, setNotes] = useState<Chapter2BottleNote[]>(() =>
    chapter2ActivityService.getCachedBottleNotes()
  );
  const [draftNote, setDraftNote] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [bottleError, setBottleError] = useState<string | null>(null);
  const [authedUser, setAuthedUser] = useState(() => authService.getAuthenticatedUser());

  const [isPlaying, setIsPlaying] = useState<boolean>(soundEngine.getIsPlaying());
  const [track, setTrack] = useState<AmbientTrackId>(soundEngine.getCurrentTrack());
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  const [voiceSavedMsg, setVoiceSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setNotes(chapter2ActivityService.getCachedBottleNotes());
    const unsub = chapter2ActivityService.subscribe(refresh);
    const unsubAuth = authService.subscribeUser(() =>
      setAuthedUser(authService.getAuthenticatedUser())
    );
    const unsubPlay = soundEngine.subscribe(setIsPlaying);
    const unsubTrack = soundEngine.subscribeTrack(setTrack);
    const stopRealtime = chapter2ActivityService.initRealtime();
    void chapter2ActivityService.syncFromCloud();
    return () => {
      unsub();
      unsubAuth();
      unsubPlay();
      unsubTrack();
      stopRealtime();
    };
  }, []);

  const handleTossBottleNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftNote.trim() || isSending) return;
    if (!authedUser) {
      setBottleError('Sign in inside Our Garden first so your note syncs cleanly.');
      return;
    }
    setBottleError(null);
    setIsSending(true);
    try {
      await chapter2ActivityService.addBottleNote(draftNote);
      soundEngine.playHarpStrum();
      setDraftNote('');
    } catch (err: any) {
      setBottleError(err?.message || 'Could not save bottle note.');
    } finally {
      setIsSending(false);
    }
  };

  const handleVoiceRecorded = async (
    audioDataUrl: string,
    durationSeconds: number,
    _fileName: string
  ) => {
    try {
      const user = authService.getCurrentUser();
      await soundGardenService.addSong({
        title: `Shoreline Voice Echo (${durationSeconds}s)`,
        artist: user.displayName || 'Shoreline Echo',
        musicUrl: '',
        audioUrl: audioDataUrl,
        isVoiceNote: true,
        voiceNoteDuration: durationSeconds,
        message: 'Recorded right on Moonlit Shoreline 🐚',
        status: 'want_to_listen',
      });
      setShowVoiceRecorder(false);
      setVoiceSavedMsg('Saved to Sound Garden ✨');
      window.setTimeout(() => setVoiceSavedMsg(null), 3500);
    } catch {
      setVoiceSavedMsg('Could not save voice note — check sign-in inside Our Garden.');
    }
  };

  const trackMeta = soundEngine.getTrackMeta(track);

  return (
    <section className={styles.wrap} aria-label="Shoreline Bottle & Audio">
      <div className={styles.dualGrid}>
        {/* Panel 3: Invites & Message in a Bottle */}
        <div id="shoreline-bottle" className={styles.glassPanel}>
          <div className={styles.artHeader}>
            <img
              src="/assets/shoreline/bottle_note_scene.jpg"
              alt="Message in a Bottle on Moonlit Sand"
              className={styles.artImg}
            />
            <div className={styles.artScrim} />
            <div className={styles.artTitleBar}>
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-amber-200">
                  3 · Share
                </span>
                <h3 className={styles.artHeading}>Invites &amp; Open Note 🍾</h3>
              </div>
              <span className="text-xs text-sky-200 font-mono">{notes.length} saved</span>
            </div>
          </div>

          <div className={styles.panelBody}>
            <form onSubmit={handleTossBottleNote} className={styles.bottleComposer}>
              <textarea
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="Write a quick note, inside joke, or open thought and toss it in the bottle..."
                className={styles.bottleTextarea}
              />
              {bottleError && <p className="text-xs text-rose-300">{bottleError}</p>}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-300/80">
                  {authedUser
                    ? `Posting as ${authedUser.displayName}`
                    : 'Sign in inside Our Garden to toss a note'}
                </span>
                <button
                  type="submit"
                  disabled={isSending || !draftNote.trim()}
                  className={styles.primaryAmberBtn}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSending ? 'Sending...' : 'Toss Into Bottle 🍾'}</span>
                </button>
              </div>
            </form>

            {notes.length > 0 ? (
              <div className={styles.bottleList}>
                {notes.map((n) => (
                  <div key={n.id} className={styles.parchmentNote}>
                    <div className={styles.parchmentMeta}>
                      <span>{n.authorName}</span>
                      <span className="inline-flex items-center gap-2">
                        <span>{new Date(n.createdAt).toLocaleDateString()}</span>
                        {authedUser?.id === n.authorId && (
                          <button
                            type="button"
                            onClick={() => void chapter2ActivityService.deleteBottleNote(n.id)}
                            className="text-rose-300/80 hover:text-rose-200 cursor-pointer"
                            title="Delete your note"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </span>
                    </div>
                    <p className={styles.parchmentText}>“{n.message}”</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-300/80 italic text-center py-3">
                The bottle is waiting on the sand — leave the first shoreline note ✨
              </p>
            )}
          </div>
        </div>

        {/* Panel 4: Nighttide Audio & Voice Echo */}
        <div id="shoreline-audio" className={styles.glassPanel}>
          <div className={styles.artHeader}>
            <img
              src="/assets/shoreline/shells_audio_scene.jpg"
              alt="Iridescent Seashell Audio by Candlelight"
              className={styles.artImg}
            />
            <div className={styles.artScrim} />
            <div className={styles.artTitleBar}>
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-sky-200">
                  4 · Feel
                </span>
                <h3 className={styles.artHeading}>Nighttide Audio 🐚</h3>
              </div>
            </div>
          </div>

          <div className={styles.panelBody}>
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-sky-300/20 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-mono uppercase tracking-wider text-amber-200">
                  Now Playing
                </div>
                <div className="text-sm font-semibold text-white truncate">
                  {trackMeta.artist} — {trackMeta.label} {trackMeta.icon}
                </div>
              </div>
              <button
                type="button"
                onClick={() => soundEngine.toggle()}
                className={styles.primaryAmberBtn}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Listen'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  soundEngine.cycleTrack();
                }}
                className={styles.secondarySkyBtn}
              >
                <Music2 className="w-3.5 h-3.5" />
                <span>Switch Track</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  setShowVoiceRecorder((prev) => !prev);
                }}
                className={styles.secondarySkyBtn}
              >
                <Mic className="w-3.5 h-3.5 text-amber-300" />
                <span>{showVoiceRecorder ? 'Hide Recorder' : 'Leave Voice Echo 🎙️'}</span>
              </button>

              {onOpenSoundGarden && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSparkle();
                    onOpenSoundGarden();
                  }}
                  className={styles.secondarySkyBtn}
                >
                  <span>Full Sound Garden 🎵</span>
                </button>
              )}
            </div>

            {voiceSavedMsg && (
              <p className="text-xs text-emerald-300 font-medium">{voiceSavedMsg}</p>
            )}

            {showVoiceRecorder && (
              <div className="mt-1">
                <VoiceNoteRecorder
                  onRecorded={(url, dur, name) => void handleVoiceRecorded(url, dur, name)}
                  onCancel={() => setShowVoiceRecorder(false)}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

