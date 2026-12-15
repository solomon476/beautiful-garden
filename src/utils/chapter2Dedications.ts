/**
 * Dedicated independent audio controller and track metadata for Chapter 2 (Moonlit Shoreline).
 * Completely separate from Chapter 1's Tom Odell soundtrack: defaults to New West – "Those Eyes"
 * as the primary Chapter 2 song, with Stephen Sanchez – "Until I Found You" as the second track.
 */

export type Chapter2DedicationId = 'those-eyes' | 'until-i-found-you';

export type DedicationSourceMode = 'youtube' | 'spotify';

export interface Chapter2DedicationSong {
  id: Chapter2DedicationId;
  title: string;
  artist: string;
  shortLabel: string;
  icon: string;
  tagline: string;
  youtubeId: string;
  spotifyTrackId: string;
}

export const CHAPTER_2_DEDICATION_SONGS: readonly Chapter2DedicationSong[] = [
  {
    id: 'those-eyes',
    title: 'Those Eyes',
    artist: 'New West',
    shortLabel: 'Those Eyes',
    icon: '🌙',
    tagline: 'All of the small things — Shawarma Street, getting lost, and smiling outdoors 🌙',
    youtubeId: 'GDND88fqt1o',
    spotifyTrackId: '50x1Ic8CaXkYNvjmxe3WXy',
  },
  {
    id: 'until-i-found-you',
    title: 'Until I Found You',
    artist: 'Stephen Sanchez',
    shortLabel: 'Until I Found You',
    icon: '✨',
    tagline: '“I would never fall in love again until I found her” — Dec 12 elevation ✨',
    youtubeId: 'GxldQ9eX2wo',
    spotifyTrackId: '0T5iIrXA4p5GsubkhuBIKV',
  },
] as const;

export function getDedicationEmbedUrl(
  song: Chapter2DedicationSong,
  source: DedicationSourceMode,
  enableJsApi: boolean = source === 'youtube'
): string {
  if (source === 'spotify') {
    return `https://open.spotify.com/embed/track/${encodeURIComponent(song.spotifyTrackId)}?utm_source=generator&theme=0`;
  }
  const id = encodeURIComponent(song.youtubeId);
  const base = `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1&loop=1&playlist=${id}`;
  return enableJsApi ? `${base}&enablejsapi=1&widgetid=1` : base;
}

export function getDedicationExternalUrl(
  song: Chapter2DedicationSong,
  source: DedicationSourceMode
): string {
  if (source === 'spotify') {
    return `https://open.spotify.com/track/${encodeURIComponent(song.spotifyTrackId)}`;
  }
  return `https://www.youtube.com/watch?v=${encodeURIComponent(song.youtubeId)}`;
}

function getSongById(id: Chapter2DedicationId): Chapter2DedicationSong {
  return (
    CHAPTER_2_DEDICATION_SONGS.find((song) => song.id === id) || CHAPTER_2_DEDICATION_SONGS[0]
  );
}

class Chapter2AudioEngine {
  private activeSongId: Chapter2DedicationId = 'those-eyes';
  private sourceMode: DedicationSourceMode = 'youtube';
  private isPlaying = false;
  private confirmedPlaying = false;
  private isPlayerReady = false;
  private pendingPlay = false;
  private needsTapUnlock = false;
  private iframeEl: HTMLIFrameElement | null = null;
  private mountedVideoId: string | null = null;
  private unlockTimer: number | null = null;
  private playListeners: Set<(playing: boolean) => void> = new Set();
  private songListeners: Set<(songId: Chapter2DedicationId) => void> = new Set();
  private sourceListeners: Set<(source: DedicationSourceMode) => void> = new Set();
  private unlockHintListeners: Set<(needsTap: boolean) => void> = new Set();
  private messageListenerBound = false;

  private ensureMessageListener() {
    if (this.messageListenerBound || typeof window === 'undefined') return;
    this.messageListenerBound = true;
    window.addEventListener('message', (event) => {
      if (!event.origin.includes('youtube')) return;
      let payload: any;
      try {
        payload = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (!payload || typeof payload !== 'object') return;

      if (payload.event === 'onReady') {
        this.isPlayerReady = true;
        if (this.pendingPlay) {
          this.postYouTubeCommand('playVideo');
        }
        return;
      }

      const nextState =
        payload.event === 'onStateChange'
          ? payload.info
          : payload.event === 'infoDelivery'
            ? payload.info?.playerState
            : undefined;

      if (typeof nextState === 'number') {
        // YouTube states: 1 = playing, 3 = buffering, 2 = paused, 0 = ended, -1 = unstarted
        if (nextState === 1) {
          this.confirmedPlaying = true;
          this.pendingPlay = false;
          this.clearUnlockTimer();
          this.setNeedsTapUnlock(false);
          this.setPlayingState(true);
        } else if (nextState === 2 || nextState === 0) {
          this.confirmedPlaying = false;
          this.pendingPlay = false;
          this.clearUnlockTimer();
          this.setPlayingState(false);
        }
      }
    });
  }

  private clearUnlockTimer() {
    if (this.unlockTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.unlockTimer);
      this.unlockTimer = null;
    }
  }

  private scheduleUnlockFallbackCheck(delayMs: number = 1800) {
    if (typeof window === 'undefined') return;
    this.clearUnlockTimer();
    this.unlockTimer = window.setTimeout(() => {
      if (!this.confirmedPlaying && this.pendingPlay) {
        this.pendingPlay = false;
        this.setPlayingState(false);
        this.setNeedsTapUnlock(true);
      }
    }, delayMs);
  }

  private setPlayingState(playing: boolean) {
    if (this.isPlaying === playing) return;
    this.isPlaying = playing;
    this.playListeners.forEach((cb) => cb(playing));
  }

  private setNeedsTapUnlock(needsTap: boolean) {
    if (this.needsTapUnlock === needsTap) return;
    this.needsTapUnlock = needsTap;
    this.unlockHintListeners.forEach((cb) => cb(needsTap));
  }

  private postYouTubeCommand(func: string, args: unknown[] = []) {
    const win = this.iframeEl?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        '*'
      );
    } catch {
      // Ignore cross-origin frame teardown gracefully
    }
  }

  public notifyIframeLoad(el: HTMLIFrameElement | null, initialVideoId: string) {
    this.ensureMessageListener();
    this.iframeEl = el;
    this.mountedVideoId = initialVideoId;
    this.isPlayerReady = false;
    if (!el?.contentWindow) return;

    try {
      el.contentWindow.postMessage(
        JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }),
        '*'
      );
    } catch {
      // Ignore postMessage race safely
    }

    const activeSong = this.getActiveSong();
    if (activeSong.youtubeId !== initialVideoId) {
      this.postYouTubeCommand(this.pendingPlay || this.isPlaying ? 'loadVideoById' : 'cueVideoById', [
        activeSong.youtubeId,
      ]);
      this.mountedVideoId = activeSong.youtubeId;
    } else if (this.pendingPlay) {
      this.postYouTubeCommand('playVideo');
    }
  }

  public unregisterIframe(el: HTMLIFrameElement | null) {
    if (el && this.iframeEl && el !== this.iframeEl) return;
    this.iframeEl = null;
    this.isPlayerReady = false;
    this.confirmedPlaying = false;
    this.mountedVideoId = null;
    this.clearUnlockTimer();
  }

  public getActiveSongId(): Chapter2DedicationId {
    return this.activeSongId;
  }

  public getActiveSong(): Chapter2DedicationSong {
    return getSongById(this.activeSongId);
  }

  public getSourceMode(): DedicationSourceMode {
    return this.sourceMode;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getNeedsTapUnlock(): boolean {
    return this.needsTapUnlock;
  }

  public setSourceMode(source: DedicationSourceMode) {
    if (this.sourceMode === source) return;
    if (source === 'spotify') {
      this.pause();
    }
    this.sourceMode = source;
    this.sourceListeners.forEach((cb) => cb(source));
  }

  public selectSong(songId: Chapter2DedicationId, autoPlayIfActive: boolean = true) {
    this.activeSongId = songId;
    this.songListeners.forEach((cb) => cb(songId));
    const song = getSongById(songId);
    if (this.sourceMode === 'youtube' && this.iframeEl) {
      const shouldPlay = autoPlayIfActive && (this.isPlaying || this.pendingPlay);
      this.confirmedPlaying = false;
      this.postYouTubeCommand(shouldPlay ? 'loadVideoById' : 'cueVideoById', [song.youtubeId]);
      this.mountedVideoId = song.youtubeId;
      if (shouldPlay) {
        this.pendingPlay = true;
        this.scheduleUnlockFallbackCheck(2000);
      }
    }
  }

  public cycleSong(): Chapter2DedicationId {
    const idx = CHAPTER_2_DEDICATION_SONGS.findIndex((s) => s.id === this.activeSongId);
    const next =
      CHAPTER_2_DEDICATION_SONGS[(idx + 1) % CHAPTER_2_DEDICATION_SONGS.length];
    const shouldResume = this.isPlaying || this.pendingPlay;
    this.selectSong(next.id, shouldResume);
    return next.id;
  }

  public start(): boolean {
    this.ensureMessageListener();
    if (this.sourceMode !== 'youtube') {
      this.setSourceMode('youtube');
    }
    this.setNeedsTapUnlock(false);
    this.confirmedPlaying = false;
    this.pendingPlay = true;

    const song = this.getActiveSong();
    if (this.iframeEl) {
      if (this.mountedVideoId && this.mountedVideoId !== song.youtubeId) {
        this.postYouTubeCommand('loadVideoById', [song.youtubeId]);
        this.mountedVideoId = song.youtubeId;
      } else {
        this.postYouTubeCommand('playVideo');
      }
      this.scheduleUnlockFallbackCheck(this.isPlayerReady ? 1600 : 2600);
    }
    this.setPlayingState(true);
    return true;
  }

  public pause() {
    this.pendingPlay = false;
    this.confirmedPlaying = false;
    this.clearUnlockTimer();
    this.setNeedsTapUnlock(false);
    if (this.iframeEl) {
      this.postYouTubeCommand('pauseVideo');
    }
    this.setPlayingState(false);
  }

  public stop() {
    this.pause();
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.pause();
      return false;
    }
    return this.start();
  }

  public markDirectIframeInteraction() {
    this.clearUnlockTimer();
    this.setNeedsTapUnlock(false);
    this.pendingPlay = false;
  }

  public subscribe(cb: (playing: boolean) => void): () => void {
    this.playListeners.add(cb);
    return () => this.playListeners.delete(cb);
  }

  public subscribeSong(cb: (songId: Chapter2DedicationId) => void): () => void {
    this.songListeners.add(cb);
    return () => this.songListeners.delete(cb);
  }

  public subscribeSource(cb: (source: DedicationSourceMode) => void): () => void {
    this.sourceListeners.add(cb);
    return () => this.sourceListeners.delete(cb);
  }

  public subscribeUnlockHint(cb: (needsTap: boolean) => void): () => void {
    this.unlockHintListeners.add(cb);
    return () => this.unlockHintListeners.delete(cb);
  }
}

export const chapter2Audio = new Chapter2AudioEngine();
