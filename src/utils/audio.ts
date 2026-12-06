// Background Music & Ambient Sound Engine
// Features "Flying" (Piano & Vocal) by Tom Odell, a gentle synthesized Twilight Music Box lullaby,
// smooth volume fades, Web Audio chimes, and automatic foreground audio/video ducking.

export type AmbientTrackId = 'piano' | 'vocal' | 'musicbox' | 'chapter' | 'unconfigured';

export interface ChapterMusicConfig {
  audioUrl: string;
  label: string;
  shortLabel?: string;
  artist: string;
  icon?: string;
}

export interface AmbientTrackMeta {
  id: AmbientTrackId;
  label: string;
  shortLabel: string;
  artist: string;
  description: string;
  icon: string;
}

export const AMBIENT_TRACK_ORDER: AmbientTrackId[] = ['piano', 'vocal', 'musicbox'];

export const AMBIENT_TRACKS: Record<AmbientTrackId, AmbientTrackMeta> = {
  piano: {
    id: 'piano',
    label: 'Flying (Piano)',
    shortLabel: 'Piano',
    artist: 'Tom Odell',
    description: 'Soft twilight piano instrumental',
    icon: '🎹',
  },
  vocal: {
    id: 'vocal',
    label: 'Flying (Vocal)',
    shortLabel: 'Vocal',
    artist: 'Tom Odell',
    description: 'Original vocal recording',
    icon: '🎤',
  },
  musicbox: {
    id: 'musicbox',
    label: 'Birthday Music Box',
    shortLabel: 'Music Box',
    artist: 'Twilight Celesta',
    description: 'Soft warm keepsake chimes',
    icon: '✨',
  },
  chapter: {
    id: 'chapter',
    label: 'Chapter Track',
    shortLabel: 'Chapter',
    artist: 'Soundtrack',
    description: 'Chapter soundtrack',
    icon: '🎶',
  },
  unconfigured: {
    id: 'unconfigured',
    label: 'Soundtrack Not Chosen Yet',
    shortLabel: 'No Song Yet',
    artist: 'Chapter 2',
    description: 'Choose a song for this chapter in Sound Garden',
    icon: '🌙',
  },
};

const TARGET_AMBIENT_VOLUME = 0.42;

// Gentle Fmaj7 -> Dm9 -> Bbmaj7 -> Csus4/C Twilight Celesta / Music Box phrase (Hz)
const MUSIC_BOX_SEQUENCE: { note: number; bass?: number; pause?: boolean }[] = [
  { note: 523.25, bass: 174.61 }, // C5 + F3
  { note: 659.25 }, // E5
  { note: 698.46 }, // F5
  { note: 880.0 }, // A5
  { note: 783.99 }, // G5
  { note: 659.25 }, // E5
  { note: 587.33, bass: 146.83 }, // D5 + D3
  { note: 659.25 }, // E5
  { note: 698.46 }, // F5
  { note: 523.25 }, // C5
  { note: 587.33, bass: 233.08 }, // D5 + Bb3
  { note: 698.46 }, // F5
  { note: 783.99 }, // G5
  { note: 659.25, bass: 196.0 }, // E5 + G3
  { note: 587.33 }, // D5
  { note: 523.25 }, // C5
  { note: 0, pause: true }, // gentle breath
];

export class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private isPlaying: boolean = false;
  private masterGain: GainNode | null = null;
  private customAudio: HTMLAudioElement | null = null;
  private isMuted: boolean = false;
  private currentTrack: AmbientTrackId = 'piano';
  private lastMessagePopAt: number = 0;
  private unlockAttached: boolean = false;
  private hasUserInteracted: boolean = false;
  private fadeTimer: ReturnType<typeof setInterval> | null = null;
  private musicBoxTimer: ReturnType<typeof setInterval> | null = null;
  private musicBoxStep: number = 0;
  private activeForegroundSources: Set<string> = new Set();
  private pausedByForeground: boolean = false;
  private chapterMusic: ChapterMusicConfig | null = null;
  private requireConfiguredTrack: boolean = false;
  private activeChapterSoundtrackKey: string | null = null;
  private activeLoadedAudioUrl: string | null = null;

  private audioUrls: Record<'piano' | 'vocal', string> = {
    piano: '/assets/music.mp3',
    vocal: '/assets/tom_odell_flying_vocal.mp3',
  };

  private getAudioUrlForTrack(track: AmbientTrackId): string | null {
    if (track === 'unconfigured') {
      return null;
    }
    if (track === 'chapter') {
      return this.chapterMusic?.audioUrl || null;
    }
    if (track === 'piano' || track === 'vocal') {
      return this.audioUrls[track];
    }
    return null;
  }

  public getAvailableTrackOrder(): AmbientTrackId[] {
    if (this.requireConfiguredTrack) {
      return this.chapterMusic ? ['chapter'] : ['unconfigured'];
    }
    return this.chapterMusic ? ['chapter', ...AMBIENT_TRACK_ORDER] : AMBIENT_TRACK_ORDER;
  }

  public isTrackUnconfigured(): boolean {
    return (
      this.currentTrack === 'unconfigured' ||
      (this.requireConfiguredTrack && !this.chapterMusic)
    );
  }

  constructor() {
    if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      try {
        this.customAudio = new Audio(this.audioUrls.piano);
        this.customAudio.loop = true;
        this.customAudio.preload = 'metadata';
        this.customAudio.volume = 0;
      } catch {
        this.customAudio = null;
      }
      this.attachAutoUnlock();
    }
  }

  private attachAutoUnlock() {
    if (this.unlockAttached || typeof window === 'undefined') return;
    this.unlockAttached = true;

    const unlock = () => {
      this.hasUserInteracted = true;
      this.ensureContextReady();
      if (this.ctx && this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('touchstart', unlock, true);
        window.removeEventListener('keydown', unlock, true);
      }
    };

    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('touchstart', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
  }

  private ensureContextReady(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      this.initContext();
      return Boolean(this.ctx && this.masterGain);
    } catch {
      return false;
    }
  }

  private initContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.24, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private listeners: Set<(playing: boolean) => void> = new Set();
  private trackListeners: Set<(track: AmbientTrackId) => void> = new Set();

  public subscribe(listener: (playing: boolean) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public subscribeTrack(listener: (track: AmbientTrackId) => void) {
    this.trackListeners.add(listener);
    return () => {
      this.trackListeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((fn) => fn(this.isPlaying));
  }

  private notifyTrack() {
    this.trackListeners.forEach((fn) => fn(this.currentTrack));
  }

  private clearFadeTimer() {
    if (this.fadeTimer) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private fadeAudioTo(targetVolume: number, durationMs: number, onComplete?: () => void) {
    this.clearFadeTimer();
    const audio = this.customAudio;
    if (!audio) {
      onComplete?.();
      return;
    }
    const clampedTarget = Math.max(0, Math.min(1, targetVolume));
    const startVol = audio.volume;
    if (Math.abs(startVol - clampedTarget) < 0.01 || durationMs <= 0) {
      audio.volume = clampedTarget;
      onComplete?.();
      return;
    }

    const steps = 16;
    const stepMs = Math.max(16, Math.round(durationMs / steps));
    let step = 0;

    this.fadeTimer = setInterval(() => {
      step += 1;
      const progress = Math.min(1, step / steps);
      // Smooth ease-in-out cubic
      const eased =
        progress < 0.5
          ? 4 * progress * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;
      audio.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * eased));
      if (progress >= 1) {
        this.clearFadeTimer();
        audio.volume = clampedTarget;
        onComplete?.();
      }
    }, stepMs);
  }

  private playMusicBoxVoice(freq: number, duration: number, peakGain: number, type: OscillatorType = 'sine') {
    if (this.isMuted || !this.ensureContextReady() || !this.ctx || !this.masterGain) return;
    try {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.08);
    } catch {
      // Ignore Web Audio errors safely
    }
  }

  private startMusicBoxLoop() {
    this.stopMusicBoxLoop();
    if (!this.ensureContextReady()) return;

    const tick = () => {
      if (!this.isPlaying || this.currentTrack !== 'musicbox' || this.pausedByForeground) return;
      const step = MUSIC_BOX_SEQUENCE[this.musicBoxStep % MUSIC_BOX_SEQUENCE.length];
      this.musicBoxStep += 1;
      if (step.pause || !step.note) return;

      this.playMusicBoxVoice(step.note, 2.3, 0.075, 'sine');
      // Soft octave shimmer
      this.playMusicBoxVoice(step.note * 2, 1.3, 0.018, 'triangle');
      if (step.bass) {
        this.playMusicBoxVoice(step.bass, 3.2, 0.055, 'sine');
      }
    };

    tick();
    this.musicBoxTimer = setInterval(tick, 740);
  }

  private stopMusicBoxLoop() {
    if (this.musicBoxTimer) {
      clearInterval(this.musicBoxTimer);
      this.musicBoxTimer = null;
    }
  }

  private async startActiveTrack(): Promise<boolean> {
    if (this.isTrackUnconfigured()) {
      this.stopMusicBoxLoop();
      if (this.customAudio) {
        this.clearFadeTimer();
        this.customAudio.pause();
      }
      this.isPlaying = false;
      this.notify();
      return false;
    }

    if (this.currentTrack === 'musicbox') {
      if (this.customAudio) {
        this.clearFadeTimer();
        this.customAudio.pause();
      }
      this.startMusicBoxLoop();
      return true;
    }

    this.stopMusicBoxLoop();
    const audioUrl = this.getAudioUrlForTrack(this.currentTrack);
    if (!audioUrl) {
      this.startMusicBoxLoop();
      return true;
    }
    if (!this.customAudio && typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      this.customAudio = new Audio(audioUrl);
      this.customAudio.loop = true;
      this.customAudio.volume = 0;
      this.activeLoadedAudioUrl = audioUrl;
    }

    if (this.customAudio) {
      if (this.activeLoadedAudioUrl !== audioUrl) {
        this.customAudio.src = audioUrl;
        this.customAudio.load();
        this.activeLoadedAudioUrl = audioUrl;
      }
      this.customAudio.volume = 0;
      await this.customAudio.play();
      this.fadeAudioTo(TARGET_AMBIENT_VOLUME, 950);
    }
    return true;
  }

  public async start(): Promise<boolean> {
    try {
      if (this.isTrackUnconfigured()) {
        this.stop();
        return false;
      }
      this.initContext();
      this.pausedByForeground = false;
      this.isPlaying = true;
      this.notify();

      if (this.activeForegroundSources.size > 0) {
        // Defer audible playback until foreground voice note / video / song pauses or ends
        this.pausedByForeground = true;
        return true;
      }

      return await this.startActiveTrack();
    } catch (e) {
      console.warn('Audio playback notice:', e);
      return false;
    }
  }

  public stop() {
    this.isPlaying = false;
    this.pausedByForeground = false;
    this.notify();
    this.stopMusicBoxLoop();
    if (this.customAudio) {
      const audio = this.customAudio;
      this.fadeAudioTo(0, 380, () => {
        if (!this.isPlaying || this.pausedByForeground) {
          audio.pause();
        }
      });
    }
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
      return false;
    } else {
      this.start();
      return true;
    }
  }

  public setTrack(track: AmbientTrackId) {
    const resolvedTrack: AmbientTrackId =
      track === 'chapter' && !this.chapterMusic
        ? this.requireConfiguredTrack
          ? 'unconfigured'
          : 'piano'
        : track;
    const prevTrack = this.currentTrack;
    const audioUrl = this.getAudioUrlForTrack(resolvedTrack);

    // Avoid restarting/stuttering audio if the resolved track and audio source are identical
    if (
      prevTrack === resolvedTrack &&
      resolvedTrack !== 'unconfigured' &&
      (resolvedTrack === 'musicbox' || this.activeLoadedAudioUrl === audioUrl)
    ) {
      this.notifyTrack();
      return;
    }

    this.currentTrack = resolvedTrack;
    this.notifyTrack();

    if (resolvedTrack === 'unconfigured') {
      this.stopMusicBoxLoop();
      this.isPlaying = false;
      this.pausedByForeground = false;
      this.notify();
      if (this.customAudio) {
        const audio = this.customAudio;
        this.fadeAudioTo(0, 280, () => {
          if (this.currentTrack === 'unconfigured' || !this.isPlaying) {
            audio.pause();
          }
        });
      }
      return;
    }

    const shouldPlay = this.isPlaying && !this.pausedByForeground && this.activeForegroundSources.size === 0;

    this.stopMusicBoxLoop();
    if (this.customAudio) {
      this.clearFadeTimer();
      this.customAudio.pause();
      if (audioUrl && this.activeLoadedAudioUrl !== audioUrl) {
        this.customAudio.src = audioUrl;
        this.customAudio.load();
        this.activeLoadedAudioUrl = audioUrl;
      }
    }

    if (shouldPlay) {
      if (resolvedTrack === 'musicbox' || !audioUrl) {
        this.musicBoxStep = 0;
        this.startMusicBoxLoop();
      } else if (this.customAudio) {
        const audioEl = this.customAudio;
        audioEl.volume = 0.08;
        audioEl
          .play()
          .then(() => {
            this.fadeAudioTo(TARGET_AMBIENT_VOLUME, 650);
          })
          .catch(() => {
            audioEl.addEventListener(
              'canplay',
              () => {
                if (this.isPlaying && this.currentTrack === resolvedTrack && !this.pausedByForeground) {
                  audioEl
                    .play()
                    .then(() => {
                      this.fadeAudioTo(TARGET_AMBIENT_VOLUME, 650);
                    })
                    .catch(() => {});
                }
              },
              { once: true }
            );
          });
      }
    }
  }

  public setChapterMusic(
    config: ChapterMusicConfig | null,
    fallbackTrack: AmbientTrackId = 'piano',
    applyRecommendedFallback: boolean = false
  ) {
    const prevUrl = this.chapterMusic?.audioUrl || null;
    const nextUrl = config?.audioUrl?.trim() ? config.audioUrl.trim() : null;
    this.chapterMusic = nextUrl && config ? { ...config, audioUrl: nextUrl } : null;

    if (this.chapterMusic) {
      if (prevUrl !== nextUrl || this.currentTrack !== 'chapter') {
        this.setTrack('chapter');
      } else {
        this.notifyTrack();
      }
      return;
    }

    if (this.requireConfiguredTrack) {
      this.setTrack('unconfigured');
      return;
    }

    const nextFallback = fallbackTrack === 'chapter' || fallbackTrack === 'unconfigured' ? 'piano' : fallbackTrack;
    if (
      this.currentTrack === 'chapter' ||
      this.currentTrack === 'unconfigured' ||
      (applyRecommendedFallback && this.currentTrack !== nextFallback)
    ) {
      this.setTrack(nextFallback);
    } else {
      this.notifyTrack();
    }
  }

  /**
   * Synchronizes background audio state with the currently active chapter without
   * restarting audio unnecessarily when React components rerender.
   */
  public configureChapterSoundtrack(options: {
    chapterId: string;
    customMusic?: ChapterMusicConfig | null;
    fallbackTrack?: AmbientTrackId | null;
    requireConfiguredTrack?: boolean;
  }) {
    const cleanUrl = options.customMusic?.audioUrl?.trim() || '';
    const requireTrack = Boolean(options.requireConfiguredTrack);
    const key = `${options.chapterId}|${cleanUrl}|${options.customMusic?.label || ''}|${
      options.fallbackTrack || ''
    }|${requireTrack ? 'req' : 'opt'}`;

    if (this.activeChapterSoundtrackKey === key) {
      return;
    }
    this.activeChapterSoundtrackKey = key;
    this.requireConfiguredTrack = requireTrack;

    if (cleanUrl && options.customMusic) {
      this.setChapterMusic({ ...options.customMusic, audioUrl: cleanUrl }, 'piano', true);
      return;
    }

    if (requireTrack) {
      this.chapterMusic = null;
      this.setTrack('unconfigured');
      return;
    }

    this.setChapterMusic(null, options.fallbackTrack || 'piano', true);
  }

  public cycleTrack(): AmbientTrackId {
    const order = this.getAvailableTrackOrder();
    if (order.length === 0) return this.currentTrack;
    const idx = order.indexOf(this.currentTrack);
    const next = idx === -1 ? order[0] : order[(idx + 1) % order.length];
    this.setTrack(next);
    return next;
  }

  public getCurrentTrack(): AmbientTrackId {
    return this.currentTrack;
  }

  public getTrackMeta(trackId: AmbientTrackId = this.currentTrack): AmbientTrackMeta {
    if (trackId === 'chapter' && this.chapterMusic) {
      return {
        id: 'chapter',
        label: this.chapterMusic.label,
        shortLabel: this.chapterMusic.shortLabel || this.chapterMusic.label,
        artist: this.chapterMusic.artist,
        description: 'Chapter soundtrack',
        icon: this.chapterMusic.icon || '🎶',
      };
    }
    return AMBIENT_TRACKS[trackId] || AMBIENT_TRACKS.piano;
  }

  public getCurrentTrackMeta(): AmbientTrackMeta {
    return this.getTrackMeta(this.currentTrack);
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getActiveForegroundCount(): number {
    return this.activeForegroundSources.size;
  }

  /**
   * Pause ambient background music cleanly whenever foreground audio/video
   * (voice note, song player, video memory) starts playing, and restore smoothly when finished.
   */
  public pauseForForeground(sourceId: string) {
    this.activeForegroundSources.add(sourceId);
    if (!this.isPlaying || this.pausedByForeground) return;

    this.pausedByForeground = true;
    this.stopMusicBoxLoop();
    if (this.customAudio) {
      this.clearFadeTimer();
      this.customAudio.volume = 0;
      this.customAudio.pause();
    }
  }

  public resumeFromForeground(sourceId: string) {
    this.activeForegroundSources.delete(sourceId);
    if (this.activeForegroundSources.size > 0) return;
    if (!this.isPlaying || !this.pausedByForeground) return;

    this.pausedByForeground = false;
    this.startActiveTrack().catch(() => {});
  }

  // Play a soft bell/chime note (music box tone on touch)
  public playChime(freq: number, duration: number = 2.0, gainAmount: number = 0.15) {
    if (this.isMuted || !this.ensureContextReady() || !this.ctx || !this.masterGain) return;

    try {
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      const now = this.ctx.currentTime;
      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.linearRampToValueAtTime(gainAmount, now + 0.03);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(oscGain);
      oscGain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + duration + 0.1);
    } catch {
      // Ignore audio context glitches gracefully
    }
  }

  /**
   * Crisp WhatsApp-style two-tone incoming notification chime + soft haptic pulse.
   * Debounced so simultaneous toast/realtime events only chime once cleanly.
   */
  public playMessagePop() {
    if (this.isMuted) return;
    const nowMs = Date.now();
    if (nowMs - this.lastMessagePopAt < 450) return;
    this.lastMessagePopAt = nowMs;

    const canVibrate =
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function' &&
      (this.hasUserInteracted || Boolean((navigator as { userActivation?: { hasBeenActive?: boolean } }).userActivation?.hasBeenActive));
    if (canVibrate) {
      try {
        navigator.vibrate([40, 35, 70]);
      } catch {}
    }

    if (!this.ensureContextReady() || !this.ctx || !this.masterGain) return;
    try {
      const ctx = this.ctx;
      const dest = this.masterGain;
      const playNote = (freq: number, offsetSec: number, durSec: number, peak: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + offsetSec);
        const start = ctx.currentTime + offsetSec;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(peak, start + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + durSec);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(start);
        osc.stop(start + durSec + 0.05);
      };

      playNote(880, 0, 0.16, 0.28);
      playNote(1174.66, 0.095, 0.28, 0.32);
    } catch {
      // Ignore audio autoplay block cleanly
    }
  }

  // Play a sparkling sound effect for unlocking petals / surprises
  public playSparkle() {
    if (this.isMuted || !this.ensureContextReady()) return;
    const sparklePitches = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    sparklePitches.forEach((pitch, i) => {
      setTimeout(() => {
        this.playChime(pitch, 1.2, 0.12);
      }, i * 70);
    });
  }

  // Play a tender harp strum when opening the letter
  public playHarpStrum() {
    if (this.isMuted || !this.ensureContextReady()) return;
    const notes = [329.63, 392.0, 440.0, 523.25, 659.25, 880.0];
    notes.forEach((pitch, i) => {
      setTimeout(() => {
        this.playChime(pitch, 2.2, 0.14);
      }, i * 90);
    });
  }
}

export const soundEngine = new AmbientSoundEngine();
