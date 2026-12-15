import React, { useState, useEffect, useRef } from 'react';
import { ExternalLink, Mic, Music2, Pause, Play, Send, Trash2 } from 'lucide-react';
import { chapter2ActivityService } from '../../services/chapter2ActivityService';
import type { Chapter2BottleNote } from '../../utils/chapter2Helpers';
import { authService } from '../../services/authService';
import { soundGardenService } from '../../services/gardenService';
import { soundEngine } from '../../utils/audio';
import {
  chapter2Audio,
  CHAPTER_2_DEDICATION_SONGS,
  getDedicationEmbedUrl,
  getDedicationExternalUrl,
  type Chapter2DedicationId,
  type DedicationSourceMode,
} from '../../utils/chapter2Dedications';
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

  const [isPlaying, setIsPlaying] = useState<boolean>(chapter2Audio.getIsPlaying());
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  const [voiceSavedMsg, setVoiceSavedMsg] = useState<string | null>(null);
  const [selectedDedicationId, setSelectedDedicationId] = useState<Chapter2DedicationId>(
    chapter2Audio.getActiveSongId()
  );
  const [dedicationSource, setDedicationSource] = useState<DedicationSourceMode>(
    chapter2Audio.getSourceMode()
  );
  const [needsTapUnlock, setNeedsTapUnlock] = useState<boolean>(chapter2Audio.getNeedsTapUnlock());
  const [initialYoutubeSong] = useState(() => chapter2Audio.getActiveSong());
  const dedicationIframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    const refresh = () => setNotes(chapter2ActivityService.getCachedBottleNotes());
    const unsub = chapter2ActivityService.subscribe(refresh);
    const unsubAuth = authService.subscribeUser(() =>
      setAuthedUser(authService.getAuthenticatedUser())
    );
    const unsubPlay = chapter2Audio.subscribe(setIsPlaying);
    const unsubSong = chapter2Audio.subscribeSong(setSelectedDedicationId);
    const unsubSource = chapter2Audio.subscribeSource(setDedicationSource);
    const unsubHint = chapter2Audio.subscribeUnlockHint(setNeedsTapUnlock);
    const stopRealtime = chapter2ActivityService.initRealtime();
    void chapter2ActivityService.syncFromCloud();

    const handleWindowBlur = () => {
      window.setTimeout(() => {
        if (document.activeElement && document.activeElement === dedicationIframeRef.current) {
          chapter2Audio.markDirectIframeInteraction();
        }
      }, 0);
    };
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('blur', handleWindowBlur);
      chapter2Audio.unregisterIframe(null);
      unsub();
      unsubAuth();
      unsubPlay();
      unsubSong();
      unsubSource();
      unsubHint();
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

  const activeDedication =
    CHAPTER_2_DEDICATION_SONGS.find((item) => item.id === selectedDedicationId) ||
    CHAPTER_2_DEDICATION_SONGS[0];
  const dedicationEmbedUrl =
    dedicationSource === 'youtube'
      ? getDedicationEmbedUrl(initialYoutubeSong, 'youtube', true)
      : getDedicationEmbedUrl(activeDedication, 'spotify');
  const dedicationExternalUrl = getDedicationExternalUrl(activeDedication, dedicationSource);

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
            {/* Primary Chapter 2 Soundtrack Card: Those Eyes (New West) + Until I Found You */}
            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-amber-300/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-amber-200">
                    Chapter 2 Soundtrack {activeDedication.icon}
                  </div>
                  <div className="text-sm font-semibold text-white truncate">
                    {activeDedication.artist} — {activeDedication.title}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {dedicationSource === 'youtube' && (
                    <button
                      type="button"
                      onClick={() => chapter2Audio.toggle()}
                      className={styles.primaryAmberBtn}
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isPlaying ? 'Pause' : 'Play'}</span>
                    </button>
                  )}
                  <div className="inline-flex rounded-full bg-slate-900/90 border border-sky-300/25 p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => chapter2Audio.setSourceMode('youtube')}
                      className={`px-2.5 py-1 rounded-full font-semibold transition cursor-pointer ${
                        dedicationSource === 'youtube'
                          ? 'bg-amber-400 text-stone-950'
                          : 'text-sky-100/80 hover:text-white'
                      }`}
                    >
                      YouTube
                    </button>
                    <button
                      type="button"
                      onClick={() => chapter2Audio.setSourceMode('spotify')}
                      className={`px-2.5 py-1 rounded-full font-semibold transition cursor-pointer ${
                        dedicationSource === 'spotify'
                          ? 'bg-emerald-400 text-stone-950'
                          : 'text-sky-100/80 hover:text-white'
                      }`}
                    >
                      Spotify
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CHAPTER_2_DEDICATION_SONGS.map((song) => {
                  const selected = song.id === activeDedication.id;
                  return (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => chapter2Audio.selectSong(song.id, true)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                        selected
                          ? 'bg-amber-400/20 border-amber-300/65 text-amber-100 shadow-sm'
                          : 'bg-slate-900/65 border-sky-300/25 text-slate-200/85 hover:border-sky-300/50'
                      }`}
                    >
                      {song.title} — {song.artist}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-sky-100/85 italic">{activeDedication.tagline}</p>

              {needsTapUnlock && dedicationSource === 'youtube' && (
                <p className="text-[11px] text-amber-200 font-medium">
                  Tap ▶ inside the player below once if your browser paused remote autoplay.
                </p>
              )}

              <div className="rounded-xl overflow-hidden border border-sky-300/20 bg-slate-950/90">
                <iframe
                  ref={dedicationIframeRef}
                  key={dedicationSource === 'spotify' ? `spotify-${activeDedication.id}` : 'youtube-c2-primary'}
                  src={dedicationEmbedUrl}
                  title={`${activeDedication.artist} - ${activeDedication.title}`}
                  onLoad={() => {
                    if (dedicationSource === 'youtube') {
                      chapter2Audio.notifyIframeLoad(
                        dedicationIframeRef.current,
                        initialYoutubeSong.youtubeId
                      );
                    } else {
                      chapter2Audio.unregisterIframe(dedicationIframeRef.current);
                    }
                  }}
                  className={dedicationSource === 'spotify' ? 'w-full h-[152px] border-0' : 'w-full aspect-video border-0'}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-300/85">
                  Loops gently across Chapter 2 ✨
                </span>
                <a
                  href={dedicationExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sky-200/85 hover:text-white underline underline-offset-2"
                >
                  <span>Open in {dedicationSource === 'spotify' ? 'Spotify' : 'YouTube'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  chapter2Audio.cycleSong();
                }}
                className={styles.secondarySkyBtn}
              >
                <Music2 className="w-3.5 h-3.5" />
                <span>Switch Song</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  if (!showVoiceRecorder) {
                    chapter2Audio.pause();
                  }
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

