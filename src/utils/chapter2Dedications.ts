/**
 * Curated Chapter 2 song dedications (Option 2 embedded full-track players inside Nighttide Audio).
 */

export type Chapter2DedicationId = 'until-i-found-you' | 'those-eyes';

export type DedicationSourceMode = 'youtube' | 'spotify';

export interface Chapter2DedicationSong {
  id: Chapter2DedicationId;
  title: string;
  artist: string;
  tagline: string;
  youtubeId: string;
  spotifyTrackId: string;
}

export const CHAPTER_2_DEDICATION_SONGS: readonly Chapter2DedicationSong[] = [
  {
    id: 'until-i-found-you',
    title: 'Until I Found You',
    artist: 'Stephen Sanchez',
    tagline: '“I would never fall in love again until I found her” — Dec 12 elevation ✨',
    youtubeId: 'GxldQ9eX2wo',
    spotifyTrackId: '0T5iIrXA4p5GsubkhuBIKV',
  },
  {
    id: 'those-eyes',
    title: 'Those Eyes',
    artist: 'New West',
    tagline: 'All of the small things — Shawarma Street, getting lost, and smiling outdoors 🌙',
    youtubeId: 'GDND88fqt1o',
    spotifyTrackId: '50x1Ic8CaXkYNvjmxe3WXy',
  },
] as const;

export function getDedicationEmbedUrl(
  song: Chapter2DedicationSong,
  source: DedicationSourceMode
): string {
  if (source === 'spotify') {
    return `https://open.spotify.com/embed/track/${encodeURIComponent(song.spotifyTrackId)}?utm_source=generator&theme=0`;
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(song.youtubeId)}?rel=0&modestbranding=1&playsinline=1`;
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

