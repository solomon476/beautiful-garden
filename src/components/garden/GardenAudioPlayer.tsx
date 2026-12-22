import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Play, Pause, Volume2, Mic, Heart } from 'lucide-react';
import { soundEngine } from '../../utils/audio';
import styles from './GardenAudioPlayer.module.css';

interface GardenAudioPlayerProps {
  src: string;
  title?: string;
  subtitle?: string;
  isVoiceNote?: boolean;
  expectedDuration?: number;
}

function resolveFiniteDuration(rawDuration: number, fallbackSeconds?: number): number {
  if (Number.isFinite(rawDuration) && rawDuration > 0) {
    return rawDuration;
  }
  if (typeof fallbackSeconds === 'number' && Number.isFinite(fallbackSeconds) && fallbackSeconds > 0) {
    return fallbackSeconds;
  }
  return 0;
}

// Generates a realistic, pleasing voice soundwave profile based on src and bar count
function generateWaveformPattern(seedStr: string, count: number = 32): number[] {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash << 5) - hash + seedStr.charCodeAt(i);
    hash |= 0;
  }

  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const envelope = Math.sin(t * Math.PI);
    const pseudoRand = Math.abs(Math.sin((i + 1) * (hash || 12345) * 0.231));
    const harmonic = Math.sin(i * 0.7) * 0.25;
    const height = Math.min(100, Math.max(22, Math.round((envelope * 0.7 + pseudoRand * 0.45 + harmonic) * 100)));
    bars.push(height);
  }
  return bars;
}

export const GardenAudioPlayer: React.FC<GardenAudioPlayerProps> = ({
  src,
  title,
  subtitle,
  isVoiceNote = true,
  expectedDuration,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(() => resolveFiniteDuration(0, expectedDuration));
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [hasError, setHasError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveformContainerRef = useRef<HTMLDivElement | null>(null);

  const waveformBars = useMemo(() => generateWaveformPattern(src || 'voice-note', 30), [src]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(resolveFiniteDuration(0, expectedDuration));
    setHasError(false);

    const audio = audioRef.current;
    if (!audio) return;

    const foregroundId = 'garden-audio-player';

    const syncDuration = () => {
      const resolved = resolveFiniteDuration(audio.duration, expectedDuration);
      if (resolved > 0) {
        setDuration(resolved);
      }
    };

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      syncDuration();
    };
    const onPlay = () => {
      setIsPlaying(true);
      soundEngine.pauseForForeground(foregroundId);
    };
    const onPause = () => {
      setIsPlaying(false);
      soundEngine.resumeFromForeground(foregroundId);
    };
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      soundEngine.resumeFromForeground(foregroundId);
    };
    const onError = () => {
      setIsPlaying(false);
      setHasError(true);
      soundEngine.resumeFromForeground(foregroundId);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', syncDuration);
    audio.addEventListener('durationchange', syncDuration);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', syncDuration);
      audio.removeEventListener('durationchange', syncDuration);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.pause();
      soundEngine.resumeFromForeground(foregroundId);
    };
  }, [src, expectedDuration]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || hasError) return;

    soundEngine.playSparkle();

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch((err) => {
          console.warn('Audio playback error', err);
          setIsPlaying(false);
        });
    }
  };

  const togglePlaybackRate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    soundEngine.playSparkle();
    const nextRate = playbackRate === 1 ? 1.5 : playbackRate === 1.5 ? 2 : 1;
    audio.playbackRate = nextRate;
    setPlaybackRate(nextRate);
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    const container = waveformContainerRef.current;
    if (!audio || !container) return;

    soundEngine.playSparkle();
    const rect = container.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, clickX / rect.width));
    const effectiveDuration = duration > 0 ? duration : resolveFiniteDuration(audio.duration, expectedDuration) || 1;
    const targetTime = effectiveDuration * percentage;

    audio.currentTime = targetTime;
    setCurrentTime(targetTime);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || !isFinite(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const effectiveDuration = duration > 0 ? duration : resolveFiniteDuration(0, expectedDuration);
  const progressRatio = effectiveDuration > 0 ? Math.min(1, currentTime / effectiveDuration) : 0;
  const activeBarIndex = progressRatio > 0 ? Math.floor(progressRatio * (waveformBars.length - 1)) : -1;

  return (
    <div className={styles.playerCard}>
      <audio ref={audioRef} src={src} preload="metadata" />

      {/* Top Row: Play Circle + Full Readable Title & Subtitle */}
      <div className={styles.topRow}>
        <button
          type="button"
          onClick={togglePlay}
          className={`${styles.playBtn} ${isPlaying ? styles.playBtnPlaying : ''}`}
          aria-label={isPlaying ? 'Pause' : 'Play voice note'}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-white" />
          ) : (
            <Play className="w-4 h-4 fill-white" style={{ marginLeft: '2px' }} />
          )}
        </button>

        <div className={styles.metaBlock}>
          <div className={styles.titleRow}>
            {isVoiceNote && <Mic className={styles.micIcon} />}
            <span className={styles.titleText}>
              {title || (isVoiceNote ? 'Voice Note' : 'Audio Track')}
            </span>
            {isPlaying && (
              <span className={styles.listeningBadge}>
                <Heart className="w-2.5 h-2.5 fill-rose-400 text-rose-400" />
                <span>Listening</span>
              </span>
            )}
          </div>
          {hasError ? (
            <span className={styles.errorText}>Audio unavailable</span>
          ) : (
            subtitle && <span className={styles.subtitleText}>{subtitle}</span>
          )}
        </div>
      </div>

      {/* Interactive Soundwave Visualizer */}
      <div
        ref={waveformContainerRef}
        onClick={handleWaveformClick}
        className={styles.waveform}
        title="Tap anywhere on the waveform to seek"
      >
        {waveformBars.map((heightPercent, idx) => {
          const isCurrent = idx === activeBarIndex && isPlaying;
          const isPassed = idx <= activeBarIndex;
          const barHeight = isCurrent
            ? Math.min(100, heightPercent * 1.18)
            : heightPercent;

          return (
            <div key={idx} className={styles.waveBarWrap}>
              <div
                className={`${styles.waveBar} ${
                  isCurrent
                    ? styles.waveBarCurrent
                    : isPassed
                    ? styles.waveBarPassed
                    : styles.waveBarIdle
                }`}
                style={{ height: `${barHeight}%` }}
              />
            </div>
          );
        })}
      </div>

      {/* Footer Controls: Timestamp & Speed Toggle Pill */}
      <div className={styles.footerBar}>
        <div className={styles.timeReadout}>
          <Volume2 className="w-3.5 h-3.5 text-pink-400 shrink-0" />
          <span>
            {formatTime(currentTime)} / {formatTime(effectiveDuration)}
          </span>
        </div>

        <button
          type="button"
          onClick={togglePlaybackRate}
          className={styles.speedBtn}
          title="Toggle playback speed (1x, 1.5x, 2x)"
        >
          {playbackRate}x
        </button>
      </div>
    </div>
  );
};
