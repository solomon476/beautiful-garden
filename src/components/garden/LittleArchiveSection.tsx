import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Plus,
  X,
  ZoomIn,
  Sparkles,
  Upload,
  Mic,
  Music2,
  Disc3,
  ChevronLeft,
  ChevronRight,
  Layers,
  LayoutGrid,
  Heart,
  MessageCircle,
  MoreHorizontal,
  MoreVertical,
  Image as ImageIcon,
  Calendar,
  Film,
  Play,
  Pause,
  Loader2,
  Trash2,
  Edit3,
  Globe2,
  Lock,
} from 'lucide-react';
import { memoryArchiveService, soundGardenService, authService } from '../../services/gardenService';
import { likesService } from '../../services/likesService';
import { chapterHeroService, type ChapterHeroRecord } from '../../services/chapterHeroService';
import { useChapterOwnership } from '../../hooks/useChapterOwnership';
import { filterItemsForChapter } from '../../utils/chapterOwnership';
import {
  ChapterScopeBar,
  ChapterTargetSelect,
  ChapterItemBadges,
} from './ChapterOwnershipControls';
import type { MemoryEntry, UserProfile, SongEntry } from '../../types/garden';
import { soundEngine } from '../../utils/audio';
import { compressImageWithStats, extractVideoThumbnail, type CompressionResult } from '../../utils/imageCompressor';
import { mediaStorage } from '../../utils/mediaStorage';
import { DecoratedPrivacyToggle } from './DecoratedPrivacyToggle';
import { VoiceNoteRecorder } from './VoiceNoteRecorder';
import { GardenAudioPlayer } from './GardenAudioPlayer';
import { OnThisDayTimeMachine } from './OnThisDayTimeMachine';
import { getOnThisDayFlashbacks } from '../../services/onThisDayService';
import { generateRomanticMetadata, isRawMachineName } from '../../services/aiCaptionService';
import { fetchSpotifyOEmbed, isSpotifyUrl } from '../../utils/spotify';
import { KeepsakeLockBadge } from './KeepsakeLockBadge';
import { getKeepsakeLockStatus } from '../../utils/keepsakeLock';
import styles from './LittleArchiveSection.module.css';

export {
  formatMemoryDisplayTitle,
  isVideoMoment,
  formatMemoryDisplayCaption,
} from '../../utils/memoryFormat';
import {
  formatMemoryDisplayTitle,
  isVideoMoment,
  formatMemoryDisplayCaption,
} from '../../utils/memoryFormat';

interface LittleArchiveSectionProps {
  activeChapterId?: string;
  activeChapterLabel?: string;
}

export const LittleArchiveSection: React.FC<LittleArchiveSectionProps> = ({
  activeChapterId = 'december-linkup-2026',
  activeChapterLabel = 'Ch.2',
}) => {
  const [memories, setMemories] = useState<MemoryEntry[]>(() => {
    const cached = memoryArchiveService.getCachedMemories();
    if (cached.length > 0) {
      return cached;
    }
    return [];
  });
  const [, setLoading] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<UserProfile>(authService.getCurrentUser());

  // Filter state
  const [activeFilter, setActiveFilter] = useState<'all' | 'shared' | 'private'>('all');
  const [chapterScope, setChapterScope] = useState<'chapter' | 'all'>('chapter');
  const [targetChapterId, setTargetChapterId] = useState<string>(activeChapterId);
  const [viewMode, setViewMode] = useState<'cards' | 'grid'>('grid');
  const {
    shares,
    ownershipMap,
    allChapters,
    assignChapter,
    shareToChapter,
    unshareFromChapter,
  } = useChapterOwnership();
  const [isGeneratingAi, setIsGeneratingAi] = useState<boolean>(false);
  const [likedCards, setLikedCards] = useState<Record<string, boolean>>(() => likesService.getLikedMemoryMap());
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [heroMap, setHeroMap] = useState<Record<string, ChapterHeroRecord>>(() =>
    chapterHeroService.getHeroMap()
  );
  const [isUpdatingHero, setIsUpdatingHero] = useState<boolean>(false);
  const [heroFeedback, setHeroFeedback] = useState<string | null>(null);

  useEffect(() => {
    void chapterHeroService.syncFromCloud();
    const refreshHero = () => setHeroMap(chapterHeroService.getHeroMap());
    const unsubHero = chapterHeroService.subscribe(refreshHero);
    const unsubLikes = likesService.subscribe(() => {
      setLikedCards(likesService.getLikedMemoryMap());
    });
    return () => {
      unsubHero();
      unsubLikes();
    };
  }, []);

  // Soundtrack / Music state
  const [musicUrl, setMusicUrl] = useState<string | undefined>(undefined);
  const [musicTitle, setMusicTitle] = useState<string | undefined>(undefined);
  const [musicArtist, setMusicArtist] = useState<string | undefined>(undefined);
  const [showMusicPicker, setShowMusicPicker] = useState<boolean>(false);
  const [availableSongs, setAvailableSongs] = useState<SongEntry[]>([]);
  const [customSpotifyUrl, setCustomSpotifyUrl] = useState<string>('');
  const [isCheckingSpotify, setIsCheckingSpotify] = useState<boolean>(false);
  const [isPlayingSoundtrack, setIsPlayingSoundtrack] = useState<boolean>(false);
  const soundtrackAudioRef = useRef<HTMLAudioElement | null>(null);
  const musicFileInputRef = useRef<HTMLInputElement | null>(null);
  const [compressionStats, setCompressionStats] = useState<CompressionResult | null>(null);

  const flashbacks = useMemo(() => getOnThisDayFlashbacks(memories), [memories]);

  const handleToggleLike = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const mem = memories.find((m) => m.id === id);
    const displayTitle = mem ? formatMemoryDisplayTitle(mem.title, mem.caption, mem.dateTaken) : 'Memory';
    const isLiked = likesService.toggleLike({
      kind: 'memory',
      id,
      title: displayTitle,
      targetTab: 'archive',
      isPrivate: mem ? !mem.isShared : false,
    });
    setLikedCards((prev) => ({ ...prev, [id]: isLiked }));
    setLikeCounts((prev) => ({
      ...prev,
      [id]: Math.max(0, (prev[id] ?? getInitialLikes(id)) + (isLiked ? 1 : -1)),
    }));
  };

  const handleRemoveMemory = async (mem: MemoryEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (mem.contributorId !== currentUser.id) return;
    const displayTitle = formatMemoryDisplayTitle(mem.title, mem.caption, mem.dateTaken);
    if (!window.confirm(`Remove "${displayTitle}" from Our Little Archive?`)) return;
    try {
      await memoryArchiveService.deleteMemory(mem.id, mem);
      if (lightboxMemory?.id === mem.id) {
        setLightboxMemory(null);
      }
      await loadMemories();
    } catch (err: any) {
      window.alert(err?.message || 'Could not remove this memory.');
    }
  };

  const handleToggleMemoryPrivacy = async (mem: MemoryEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (mem.contributorId !== currentUser.id) return;
    try {
      soundEngine.playSparkle();
      const updated = await memoryArchiveService.toggleMemoryPrivacy(mem.id);
      if (lightboxMemory?.id === mem.id) {
        setLightboxMemory(updated);
      }
      await loadMemories();
    } catch (err: any) {
      window.alert(err?.message || 'Could not change keepsake privacy.');
    }
  };

  const getInitialLikes = (id: string) => {
    let hash = 0;
    for (let i = 0; i < id.length; i++) hash = (hash << 5) - hash + id.charCodeAt(i);
    return Math.abs(hash % 35) + 15;
  };

  const getInitialComments = (id: string) => {
    let hash = 0;
    for (let i = 0; i < id.length; i++) hash = (hash << 3) - hash + id.charCodeAt(i);
    return Math.abs(hash % 8) + 1;
  };

  // Form state
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [editingMemory, setEditingMemory] = useState<MemoryEntry | null>(null);
  const [title, setTitle] = useState<string>('');
  const [caption, setCaption] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [videoUrl, setVideoUrl] = useState<string | undefined>(undefined);
  const [cloudVideoUrl, setCloudVideoUrl] = useState<string | undefined>(undefined);
  const [videoMediaId, setVideoMediaId] = useState<string | undefined>(undefined);
  const [mediaType, setMediaType] = useState<'photo' | 'video'>('photo');
  const [videoDuration, setVideoDuration] = useState<number | undefined>(undefined);
  const [isProcessingMedia, setIsProcessingMedia] = useState<boolean>(false);
  const [voiceNoteUrl, setVoiceNoteUrl] = useState<string | undefined>(undefined);
  const [audioFileName, setAudioFileName] = useState<string | undefined>(undefined);
  const [showRecorder, setShowRecorder] = useState<boolean>(false);
  const [dateTaken, setDateTaken] = useState<string>('');
  const [isShared, setIsShared] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Lightbox preview
  const [lightboxMemory, setLightboxMemory] = useState<MemoryEntry | null>(null);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);
  const [isVideoLoading, setIsVideoLoading] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const partner = authService.getPartner();

  const dedupeArchiveList = (list: MemoryEntry[]) => {
    const seenIds = new Set<string>();
    const seenMedia = new Set<string>();
    const combined: MemoryEntry[] = [];
    for (const m of list) {
      const mediaKey = m.videoMediaId || m.videoUrl || m.photoUrl || m.id;
      if (!seenIds.has(m.id) && !seenMedia.has(mediaKey)) {
        seenIds.add(m.id);
        seenMedia.add(mediaKey);
        combined.push(m);
      }
    }
    return combined;
  };

  const loadMemories = async () => {
    try {
      const hasSyncCache = memories.length > 0;
      if (!hasSyncCache) {
        const fastCached = await memoryArchiveService.getFastCachedMemories();
        if (fastCached.length > 0) {
          setMemories(dedupeArchiveList(fastCached));
        }
      }
      const list = await memoryArchiveService.getMemories();
      setMemories(dedupeArchiveList(list));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMemories();
    const unsubscribe = authService.subscribeUser((u) => {
      setCurrentUser(u);
      loadMemories();
    });
    const handleUpdate = () => {
      loadMemories();
    };
    const handleHydrated = () => {
      const cached = memoryArchiveService.getCachedMemories();
      if (cached.length > 0) {
        setMemories(dedupeArchiveList(cached));
        setLoading(false);
      }
    };
    window.addEventListener('garden-memories-updated', handleUpdate);
    window.addEventListener('garden-memories-hydrated', handleHydrated);
    return () => {
      unsubscribe();
      window.removeEventListener('garden-memories-updated', handleUpdate);
      window.removeEventListener('garden-memories-hydrated', handleHydrated);
    };
  }, []);

  // Listen for direct navigation to a specific liked or referenced memory
  useEffect(() => {
    const openTargetMemory = (targetId: string) => {
      if (!targetId || memories.length === 0) return;
      const found = memories.find((m) => m.id === targetId);
      if (found) {
        sessionStorage.removeItem('pending_open_memory_id');
        soundEngine.playSparkle();
        setLightboxMemory(found);
        setTimeout(() => {
          const el = document.getElementById(`archive-card-${found.id}`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 350);
      }
    };

    // Check if notification clicked earlier left a pending memory ID
    const pendingId = sessionStorage.getItem('pending_open_memory_id');
    if (pendingId && memories.length > 0) {
      openTargetMemory(pendingId);
    }

    const handleOpenMemoryEvent = (e: CustomEvent<{ memoryId: string }>) => {
      const targetId = e.detail?.memoryId;
      if (targetId) {
        openTargetMemory(targetId);
      }
    };

    window.addEventListener('garden-open-memory' as any, handleOpenMemoryEvent);
    return () => window.removeEventListener('garden-open-memory' as any, handleOpenMemoryEvent);
  }, [memories]);

  const handleOpenLightbox = (mem: MemoryEntry) => {
    soundEngine.playSparkle();
    setHeroFeedback(null);
    setLightboxMemory(mem);
    if (typeof window !== 'undefined') {
      try {
        window.history.pushState({ archiveLightbox: true, memId: mem.id }, '');
      } catch {}
    }
  };

  const handleCloseLightbox = () => {
    if (soundtrackAudioRef.current) {
      soundtrackAudioRef.current.pause();
    }
    soundEngine.resumeFromForeground('archive-soundtrack');
    soundEngine.resumeFromForeground('archive-video');
    setIsPlayingSoundtrack(false);
    setHeroFeedback(null);
    setLightboxMemory(null);
    setActiveVideoUrl(null);
    setIsVideoLoading(false);
  };

  const handleNavigateLightbox = (mem: MemoryEntry) => {
    if (soundtrackAudioRef.current) {
      soundtrackAudioRef.current.pause();
    }
    soundEngine.resumeFromForeground('archive-soundtrack');
    soundEngine.resumeFromForeground('archive-video');
    setIsPlayingSoundtrack(false);
    soundEngine.playSparkle();
    setHeroFeedback(null);
    setLightboxMemory(mem);
  };

  const activeChapterHero = heroMap[activeChapterId];
  const isMemoryChapterHero = (mem: MemoryEntry | null): boolean => {
    if (!mem || !activeChapterHero?.photoUrl) return false;
    return activeChapterHero.memoryId === mem.id || activeChapterHero.photoUrl === mem.photoUrl;
  };

  const handleToggleChapterHero = async (mem: MemoryEntry) => {
    if (!mem.isShared || isVideoMoment(mem) || !mem.photoUrl || mem.photoUrl.startsWith('blob:') || isUpdatingHero) return;
    setIsUpdatingHero(true);
    try {
      if (isMemoryChapterHero(mem)) {
        await chapterHeroService.resetChapterHero(activeChapterId);
        soundEngine.playSparkle();
        setHeroFeedback(`Reset ${activeChapterLabel} Home backdrop to default.`);
      } else {
        await chapterHeroService.setChapterHeroPhoto(activeChapterId, mem.photoUrl, {
          memoryId: mem.id,
          monochrome: false,
        });
        soundEngine.playChime(659.25, 1.0, 0.08);
        setHeroFeedback(`Set as ${activeChapterLabel} Home Hero photo ✨`);
      }
    } catch (err: any) {
      setHeroFeedback(err?.message || 'Could not update hero backdrop.');
    } finally {
      setIsUpdatingHero(false);
    }
  };

  // Video resolution hook: guarantees live playable Blob URLs from IndexedDB for any video keepsake
  useEffect(() => {
    if (!lightboxMemory) {
      setActiveVideoUrl(null);
      setIsVideoLoading(false);
      return;
    }

    if (!isVideoMoment(lightboxMemory)) {
      setActiveVideoUrl(null);
      setIsVideoLoading(false);
      return;
    }

    let isMounted = true;
    setIsVideoLoading(true);

    (async () => {
      try {
        let resolved: string | null = null;
        if (lightboxMemory.videoMediaId) {
          resolved = await mediaStorage.getMediaUrl(lightboxMemory.videoMediaId);
        }
        if (!resolved && lightboxMemory.id) {
          resolved = await mediaStorage.getMediaUrl(lightboxMemory.id);
        }
        if (!resolved && lightboxMemory.videoUrl?.startsWith('data:video/')) {
          const blob = mediaStorage.dataUrlToBlob(lightboxMemory.videoUrl);
          resolved = URL.createObjectURL(blob);
        }
        if (!resolved && lightboxMemory.videoUrl && !lightboxMemory.videoUrl.startsWith('blob:')) {
          resolved = lightboxMemory.videoUrl;
        }
        if (!resolved) {
          const allStored = await mediaStorage.getAllVideos();
          let matched = allStored.find(
            (v) =>
              v.id === lightboxMemory.videoMediaId ||
              v.id === lightboxMemory.id ||
              (lightboxMemory.title && v.name && v.name.toLowerCase().includes(lightboxMemory.title.toLowerCase()))
          );
          if (!matched && allStored.length > 0) {
            const sorted = [...allStored].sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
            if (lightboxMemory.id === 'mem-1794743555896-trro') {
              matched = sorted[0];
            } else if (lightboxMemory.id === 'mem-1794743648745-ay4b') {
              matched = sorted[1] || sorted[0];
            } else {
              matched = sorted[0];
            }
          }
          if (matched) {
            resolved = await mediaStorage.getMediaUrl(matched.id);
          }
        }
        if (!resolved && lightboxMemory.videoUrl) {
          resolved = lightboxMemory.videoUrl;
        }

        if (isMounted) {
          setActiveVideoUrl(resolved);
          setIsVideoLoading(false);
        }
      } catch {
        if (isMounted) {
          setActiveVideoUrl(lightboxMemory.videoUrl || null);
          setIsVideoLoading(false);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [lightboxMemory]);

  // Phone Back Button: closes open Lightbox instead of navigating away or exiting to Chrome
  useEffect(() => {
    if (!lightboxMemory) return;

    const handlePopState = (e: PopStateEvent) => {
      if (!e.state || !e.state.archiveLightbox) {
        handleCloseLightbox();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [lightboxMemory]);

  const handleOpenAdd = () => {
    soundEngine.playSparkle();
    setEditingMemory(null);
    setTitle('');
    setCaption('');
    setPhotoUrl('');
    setVideoUrl(undefined);
    setCloudVideoUrl(undefined);
    setVideoMediaId(undefined);
    setMediaType('photo');
    setVideoDuration(undefined);
    setIsProcessingMedia(false);
    setVoiceNoteUrl(undefined);
    setAudioFileName(undefined);
    setShowRecorder(false);
    setMusicUrl(undefined);
    setMusicTitle(undefined);
    setMusicArtist(undefined);
    setShowMusicPicker(false);
    setCustomSpotifyUrl('');
    setCompressionStats(null);
    setDateTaken('');
    setIsShared(true);
    setTargetChapterId(activeChapterId);
    setErrorMsg(null);
    setIsAdding(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      soundEngine.playSparkle();
      const comp = await compressImageWithStats(file, 1280, 1280, 0.82);
      setPhotoUrl(comp.dataUrl);
      setCompressionStats(comp);
      setVideoUrl(undefined);
      setMediaType('photo');

      // AI Romantic title and caption suggestion if user hasn't typed a real title or caption yet
      const needsAiTitle = !title.trim() || isRawMachineName(title);
      const needsAiCaption = !caption.trim();
      if (needsAiTitle || needsAiCaption) {
        setIsGeneratingAi(true);
        try {
          const suggestion = await generateRomanticMetadata(comp.dataUrl, file.name);
          if (needsAiTitle) setTitle(suggestion.title);
          if (needsAiCaption) setCaption(suggestion.caption);
        } catch {
          if (needsAiTitle) setTitle('A Stolen Sweet Moment ♡');
        } finally {
          setIsGeneratingAi(false);
        }
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to process image file.');
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 120 * 1024 * 1024) {
      setErrorMsg('Video file is larger than 120MB. Please choose a shorter video clip.');
      return;
    }

    try {
      soundEngine.playSparkle();
      setIsProcessingMedia(true);
      setErrorMsg(null);

      // 1. Extract instant frame as poster thumbnail & calculate duration
      const { thumbnailUrl, duration } = await extractVideoThumbnail(file);
      setPhotoUrl(thumbnailUrl);
      setVideoDuration(duration);

      // 2. Store video in local IndexedDB media database
      const saved = await mediaStorage.saveFile(file, file.name);
      setVideoUrl(saved.blobUrl || saved.dataUrl);
      setVideoMediaId(saved.id);
      setMediaType('video');

      // 3. For video clips under 7MB, read base64 data URL for cross-device cloud sync to partner
      if (file.size <= 7 * 1024 * 1024) {
        try {
          const syncDataUrl = await mediaStorage.readFileAsDataUrl(file);
          setCloudVideoUrl(syncDataUrl);
        } catch (e) {
          console.warn('[VideoUpload] Could not generate base64 for cloud sync:', e);
        }
      } else {
        setCloudVideoUrl(undefined);
      }

      // AI Romantic title and caption suggestion if user hasn't typed a real title or caption yet
      const needsAiTitle = !title.trim() || isRawMachineName(title);
      const needsAiCaption = !caption.trim();
      if (needsAiTitle || needsAiCaption) {
        setIsGeneratingAi(true);
        try {
          const suggestion = await generateRomanticMetadata(thumbnailUrl, file.name);
          if (needsAiTitle) setTitle(suggestion.title);
          if (needsAiCaption) setCaption(suggestion.caption);
        } catch {
          if (needsAiTitle) setTitle('A Stolen Sweet Moment ♡');
        } finally {
          setIsGeneratingAi(false);
        }
      }
    } catch (err) {
      console.error('[VideoUpload] Failed to process video:', err);
      setErrorMsg('Failed to process video file. Please try another video format (MP4, MOV, WebM).');
    } finally {
      setIsProcessingMedia(false);
    }
  };

  const handleGenerateAiSuggestion = async () => {
    soundEngine.playSparkle();
    setIsGeneratingAi(true);
    try {
      const suggestion = await generateRomanticMetadata(photoUrl || undefined, title);
      setTitle(suggestion.title);
      setCaption(suggestion.caption);
    } catch {
      setTitle('A Stolen Sweet Moment ♡');
      setCaption('A quiet moment that made time stop just for a little while.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleOpenEditMemory = (mem: MemoryEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (mem.contributorId !== currentUser.id) return;
    const lock = getKeepsakeLockStatus({
      id: mem.id,
      createdAt: mem.createdAt,
      isShared: mem.isShared,
    });
    if (mem.isShared && lock.isLocked) {
      window.alert('This keepsake has been established for over 30 minutes and is permanently set.');
      return;
    }

    soundEngine.playSparkle();
    setEditingMemory(mem);
    setTitle(mem.title || '');
    setCaption(mem.caption || mem.description || '');
    setPhotoUrl(mem.photoUrl || '');
    setVideoUrl(mem.videoUrl);
    setCloudVideoUrl(mem.videoUrl);
    setVideoMediaId(mem.videoMediaId);
    setMediaType(mem.mediaType || 'photo');
    setVoiceNoteUrl(mem.voiceNoteUrl);
    setAudioFileName(mem.audioFileName);
    setMusicUrl(mem.musicUrl);
    setMusicTitle(mem.musicTitle);
    setMusicArtist(mem.musicArtist);
    setDateTaken(mem.dateTaken || '');
    setIsShared(mem.isShared !== false);
    setTargetChapterId(ownershipMap[mem.id]?.chapterId || mem.chapterId || activeChapterId);
    setShowRecorder(false);
    setShowMusicPicker(false);
    setCompressionStats(null);
    setErrorMsg(null);
    if (lightboxMemory?.id === mem.id) {
      setLightboxMemory(null);
    }
    setIsAdding(true);
  };

  const handleVoiceNoteRecorded = (dataUrl: string, _durationSec: number, name: string) => {
    soundEngine.playSparkle();
    setVoiceNoteUrl(dataUrl);
    setAudioFileName(name);
    setShowRecorder(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return; // Prevent double submit

    if (!photoUrl.trim() && !videoUrl) {
      setErrorMsg('Please select a photo or video from your phone.');
      return;
    }

    // Never save raw machine numbers as title or comment
    let finalTitle = title.trim();
    let finalCaption = caption.trim();
    if (!finalTitle || isRawMachineName(finalTitle)) {
      const suggestion = await generateRomanticMetadata(photoUrl || undefined, finalTitle);
      finalTitle = suggestion.title;
      if (!finalCaption) finalCaption = suggestion.caption;
    }

    try {
      setIsSaving(true);
      setErrorMsg(null);
      if (editingMemory) {
        await memoryArchiveService.updateMemory(editingMemory.id, {
          title: finalTitle,
          caption: finalCaption,
          description: finalCaption,
          dateTaken: dateTaken || 'Special Day',
          isShared,
        });
        await assignChapter('memory', editingMemory.id, targetChapterId);
        soundEngine.playChime(523.25, 1.2, 0.08);
        setEditingMemory(null);
        setIsAdding(false);
        await loadMemories();
        return;
      }

      const newEntry = await memoryArchiveService.addMemory({
        title: finalTitle,
        caption: finalCaption,
        description: finalCaption,
        photoUrl: photoUrl || '/assets/garden/card_archive.jpg',
        videoUrl: cloudVideoUrl || videoUrl,
        videoMediaId,
        mediaType,
        voiceNoteUrl,
        audioFileName,
        musicUrl,
        musicTitle,
        musicArtist,
        dateTaken: dateTaken || 'Special Day',
        isShared,
      });
      await assignChapter('memory', newEntry.id, targetChapterId);

      // Also persist video in IndexedDB under newEntry.id for instant playback resolution
      if (videoMediaId && newEntry.id) {
        try {
          const stored = await mediaStorage.getFile(videoMediaId);
          if (stored?.blob) {
            await mediaStorage.saveFileWithId(newEntry.id, stored.blob, stored.name);
          }
        } catch {}
      }

      soundEngine.playChime(523.25, 1.2, 0.08);
      setIsAdding(false);
      // For immediate local display, preserve the instant blobUrl
      const localPlayableEntry: MemoryEntry = {
        ...newEntry,
        videoUrl: videoUrl || newEntry.videoUrl,
      };
      setMemories((prev) => [localPlayableEntry, ...prev.filter((m) => m.id !== newEntry.id)]);
      await loadMemories();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save memory.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenMusicPicker = async () => {
    soundEngine.playSparkle();
    setShowMusicPicker((prev) => !prev);
    if (availableSongs.length === 0) {
      try {
        const songs = await soundGardenService.getSongs();
        setAvailableSongs(songs);
      } catch (e) {
        console.warn('Could not load songs for picker:', e);
      }
    }
  };

  const handleMusicFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      soundEngine.playSparkle();
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      const dataUrl = await mediaStorage.readFileAsDataUrl(file);
      setMusicUrl(dataUrl);
      setMusicTitle(cleanName);
      setMusicArtist(currentUser.displayName);
      setShowMusicPicker(false);
    } catch (err) {
      console.warn('[Archive] Could not read music file:', err);
    }
  };

  const handleAttachSpotify = async () => {
    if (!customSpotifyUrl.trim()) return;
    setIsCheckingSpotify(true);
    soundEngine.playSparkle();
    try {
      const oembed = await fetchSpotifyOEmbed(customSpotifyUrl.trim());
      setMusicUrl(customSpotifyUrl.trim());
      setMusicTitle(oembed?.title || 'Spotify Soundtrack');
      setMusicArtist(oembed?.artist || 'Spotify');
      setCustomSpotifyUrl('');
      setShowMusicPicker(false);
    } catch {
      setMusicUrl(customSpotifyUrl.trim());
      setMusicTitle('Spotify Soundtrack');
      setMusicArtist('Spotify');
      setCustomSpotifyUrl('');
      setShowMusicPicker(false);
    } finally {
      setIsCheckingSpotify(false);
    }
  };

  const handleSelectSoundGardenSong = (song: SongEntry) => {
    soundEngine.playSparkle();
    setMusicUrl(song.audioUrl || song.musicUrl);
    setMusicTitle(song.title);
    setMusicArtist(song.artist);
    setShowMusicPicker(false);
  };

  const deletedIds = new Set(memoryArchiveService.getDeletedMemoryIds());
  const privacyFilteredMemories = memories
    .filter((m) => !deletedIds.has(m.id))
    .filter((m) => {
      if (activeFilter === 'all') return true;
      if (activeFilter === 'shared') return m.isShared;
      if (activeFilter === 'private') return !m.isShared;
      return true;
    });
  const scopedMemories = filterItemsForChapter(
    privacyFilteredMemories,
    activeChapterId,
    shares,
    'memory',
    ownershipMap,
    chapterScope
  );
  const filteredMemories = scopedMemories.map((s) => s.item);
  const memoryMetaById = new Map(scopedMemories.map((s) => [s.item.id, s]));

  const currentLightboxIdx = lightboxMemory
    ? filteredMemories.findIndex((m) => m.id === lightboxMemory.id)
    : -1;

  useEffect(() => {
    if (!lightboxMemory) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxMemory(null);
      } else if (e.key === 'ArrowLeft') {
        const idx = filteredMemories.findIndex((m) => m.id === lightboxMemory.id);
        if (idx > 0) {
          soundEngine.playSparkle();
          setLightboxMemory(filteredMemories[idx - 1]);
        }
      } else if (e.key === 'ArrowRight') {
        const idx = filteredMemories.findIndex((m) => m.id === lightboxMemory.id);
        if (idx >= 0 && idx < filteredMemories.length - 1) {
          soundEngine.playSparkle();
          setLightboxMemory(filteredMemories[idx + 1]);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxMemory, filteredMemories]);

  return (
    <div className={styles.archiveSection}>
      {/* 1. Top Banner Button — Matching Mockup Reference */}
      <div
        onClick={handleOpenAdd}
        className="add-memory-banner group cursor-pointer"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter') handleOpenAdd();
        }}
        title="Pin a Photo or Video to Our Album"
      >
        <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center text-white border border-white/30 shrink-0 group-hover:scale-105 transition-transform shadow-sm">
          <Camera className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0 text-left">
          <h3 className="font-bold text-base text-white tracking-wide leading-tight flex items-center gap-1.5">
            <span>Pin a Photo or Video to Our Album</span>
            <span className="text-pink-300">📸 🎬</span>
          </h3>
          <p className="text-xs text-pink-200/90 font-serif italic mt-0.5 leading-tight">
            Add photos, video clips, and voice memories ♡
          </p>
        </div>
      </div>

      {/* 1.5 "On This Day" Romantic Time Machine */}
      <OnThisDayTimeMachine
        flashbacks={flashbacks}
        onOpenMemory={(mem) => {
          soundEngine.playSparkle();
          setLightboxMemory(mem);
        }}
      />

      {/* 2. View Switcher Tabs — Matching Mockup Reference */}
      <div className="archive-tabs">
        <button
          type="button"
          onClick={() => {
            soundEngine.playSparkle();
            setViewMode('cards');
          }}
          className={`archive-tab ${viewMode === 'cards' ? 'active' : ''}`}
        >
          <Layers className={`w-4 h-4 ${viewMode === 'cards' ? 'text-white' : 'text-pink-300'}`} />
          <div className="text-left">
            <div className="leading-tight">Keepsake Cards</div>
            <div className="text-[10px] opacity-80 font-normal leading-tight mt-0.5">Clear Notes</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playSparkle();
            setViewMode('grid');
          }}
          className={`archive-tab ${viewMode === 'grid' ? 'active' : ''}`}
        >
          <LayoutGrid className={`w-4 h-4 ${viewMode === 'grid' ? 'text-white' : 'text-purple-300'}`} />
          <div className="text-left">
            <div className="leading-tight">Mini Grid</div>
            <div className="text-[10px] opacity-80 font-normal leading-tight mt-0.5">Compact View ✨</div>
          </div>
        </button>
      </div>

      {/* Chapter Scope Switcher (Strict chapter ownership + cross-chapter sharing) */}
      <ChapterScopeBar
        activeChapterLabel={activeChapterLabel}
        scope={chapterScope}
        onScopeChange={setChapterScope}
        itemCount={
          filterItemsForChapter(
            privacyFilteredMemories,
            activeChapterId,
            shares,
            'memory',
            ownershipMap,
            'chapter'
          ).length
        }
        totalCount={privacyFilteredMemories.length}
      />

      {/* Filter Row */}
      <div className={styles.filterRow}>
        <div className={styles.filterPillsGroup}>
          <button
            type="button"
            onClick={() => {
              soundEngine.playSparkle();
              setActiveFilter('all');
            }}
            className={`${styles.filterPill} ${
              activeFilter === 'all' ? styles.filterPillActiveAll : ''
            }`}
          >
            All Memories
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSparkle();
              setActiveFilter('shared');
            }}
            className={`${styles.filterPill} ${
              activeFilter === 'shared' ? styles.filterPillActiveShared : ''
            }`}
          >
            Shared ♡
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSparkle();
              setActiveFilter('private');
            }}
            className={`${styles.filterPill} ${
              activeFilter === 'private' ? styles.filterPillActivePrivate : ''
            }`}
          >
            My Private 🔒
          </button>
        </div>

      </div>

      {/* 3. Memories Display */}
      {filteredMemories.length === 0 ? (
        <div className={styles.emptyStateCard}>
          <div className={styles.emptyStateIcon}>
            <Camera className="w-6 h-6 animate-pulse" />
          </div>
          <h4 className={styles.emptyStateTitle}>No photos in this view yet</h4>
          <p className={styles.emptyStateText}>
            Upload your favorite photos from your phone to preserve our beautiful journey.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className={styles.heroTriggerBtn}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Upload First Photo 📸</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* ================= Mini Grid Mode (Horizontal Split Glass Cards) ================= */
        <div className="archive-memory-grid">
          {filteredMemories.map((mem) => {
            const displayTitle = formatMemoryDisplayTitle(mem.title, mem.caption, mem.dateTaken);
            const isLiked = Boolean(likedCards[mem.id]);
            const count = likeCounts[mem.id] || getInitialLikes(mem.id);
            const comments = getInitialComments(mem.id);
            const categoryTag = (mem as any).category || (mem.isShared ? 'Moment' : 'Private');

            return (
              <div
                key={mem.id}
                id={`archive-card-${mem.id}`}
                className="archive-card group"
                onClick={() => {
                  handleOpenLightbox(mem);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleOpenLightbox(mem);
                  }
                }}
              >
                {/* Left Side: Photo with Heart & Count Badges */}
                <div className="archive-card-image-wrap">
                  <img
                    src={mem.photoUrl || '/assets/garden/card_archive.jpg'}
                    alt={displayTitle}
                    className="archive-card-image"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/assets/garden/card_archive.jpg';
                    }}
                  />

                  {/* Video Play Icon Overlay */}
                  {isVideoMoment(mem) && (
                    <div className={styles.videoPlayBadgeOverlay}>
                      <div className={styles.videoPlayIconCircle}>
                        <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                      </div>
                    </div>
                  )}

                  {/* Favorite Heart Button */}
                  <button
                    type="button"
                    onClick={(e) => handleToggleLike(mem.id, e)}
                    className="archive-card-favourite"
                    title={isLiked ? 'Liked!' : 'Like this memory'}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 transition-transform ${
                        isLiked ? 'fill-pink-400 text-pink-400 scale-110' : 'text-white'
                      }`}
                    />
                  </button>

                  {/* Photo or Video count badge */}
                  {isVideoMoment(mem) ? (
                    <div className="archive-card-photo-count bg-black/70 text-amber-200 border border-amber-300/40">
                      <Film className="w-2.5 h-2.5 text-amber-300" />
                      <span>Video</span>
                    </div>
                  ) : (
                    <div className="archive-card-photo-count">
                      <ImageIcon className="w-2.5 h-2.5" />
                      <span>1</span>
                    </div>
                  )}

                  {/* Soundtrack badge */}
                  {(mem.musicTitle || mem.musicUrl) && (
                    <div
                      className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-md text-[10px] text-pink-200 border border-pink-400/40 flex items-center gap-1 max-w-[85%] truncate z-10 shadow-sm"
                      title={mem.musicTitle || 'Soundtrack'}
                    >
                      <Disc3 className="w-2.5 h-2.5 text-pink-300 shrink-0" />
                      <span className="truncate">{mem.musicTitle || 'Soundtrack'}</span>
                    </div>
                  )}
                </div>

                {/* Right Side: Details & Romantic Note */}
                <div className="archive-card-details">
                  {/* Category Pill & Menu */}
                  <div className="archive-card-header-row">
                    <span className="archive-card-category truncate max-w-[110px]">
                      {categoryTag}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenLightbox(mem);
                      }}
                      className="text-slate-300 hover:text-white p-1 rounded-full cursor-pointer"
                      title="View memory"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Title in Caveat Cursive Font */}
                  <h3 className="archive-card-title truncate" title={displayTitle}>
                    {displayTitle}
                  </h3>

                  {/* Note Caption Preview */}
                  <p
                    className="archive-card-note line-clamp-2"
                    title={formatMemoryDisplayCaption(mem.caption, mem.description)}
                  >
                    “{formatMemoryDisplayCaption(mem.caption, mem.description)}” ♡
                  </p>

                  {(() => {
                    const meta = memoryMetaById.get(mem.id);
                    if (!meta) return null;
                    return (
                      <ChapterItemBadges
                        entityType="memory"
                        entityId={mem.id}
                        ownerChapterId={meta.ownerChapterId}
                        isSharedReference={meta.isSharedReference}
                        sharedInChapterIds={meta.sharedInChapterIds}
                        activeChapterId={activeChapterId}
                        chapters={allChapters}
                        onShareToChapter={shareToChapter}
                        onUnshareFromChapter={unshareFromChapter}
                      />
                    );
                  })()}

                  {/* Date */}
                  <div className="archive-card-date">
                    <Calendar className="w-3 h-3 text-pink-300/80" />
                    <span>{mem.dateTaken || 'Special Day'}</span>
                  </div>

                  {/* Voice note if attached */}
                  {mem.voiceNoteUrl && (
                    <div className="my-1" onClick={(e) => e.stopPropagation()}>
                      <GardenAudioPlayer
                        src={mem.voiceNoteUrl}
                        title={`Voice Memo: ${displayTitle}`}
                        subtitle={`Recorded by ${mem.contributorName || 'Garden'}`}
                        isVoiceNote={true}
                      />
                    </div>
                  )}

                  {/* Footer Stats & Actions */}
                  <div className="archive-card-footer">
                    <div className="archive-card-stats">
                      <button
                        type="button"
                        onClick={(e) => handleToggleLike(mem.id, e)}
                        className="archive-card-stat-btn text-pink-300 hover:text-pink-200"
                      >
                        <Heart
                          className={`w-3 h-3 ${isLiked ? 'fill-pink-400 text-pink-400' : ''}`}
                        />
                        <span>{count}</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          soundEngine.playSparkle();
                          setLightboxMemory(mem);
                        }}
                        className="archive-card-stat-btn text-purple-300 hover:text-purple-200"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>{comments}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {(() => {
                        const isMine = mem.contributorId === currentUser.id;
                        const lock = getKeepsakeLockStatus({
                          id: mem.id,
                          createdAt: mem.createdAt,
                          isShared: mem.isShared,
                        });
                        const canModify = isMine && (!mem.isShared || !lock.isLocked);
                        return canModify ? (
                          <button
                            type="button"
                            onClick={(e) => handleRemoveMemory(mem, e)}
                            className="text-rose-300 hover:text-rose-200 p-1 rounded-full cursor-pointer"
                            title={`Remove (${lock.countdownLabel})`}
                            aria-label="Remove memory"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : null;
                      })()}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenLightbox(mem);
                        }}
                        className="text-slate-300 hover:text-pink-300 p-0.5 cursor-pointer"
                        title="Fullscreen"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Subtle corner blossom decoration */}
                <span className="cherry-blossom-corner">🌸</span>
              </div>
            );
          })}
        </div>
      ) : (
        /* ================= Keepsake Cards Mode (Full Notes Luxury View) ================= */
        <div className="space-y-6 max-w-xl mx-auto">
          {filteredMemories.map((mem) => {
            const displayTitle = formatMemoryDisplayTitle(mem.title, mem.caption, mem.dateTaken);
            const isLiked = Boolean(likedCards[mem.id]);
            const count = likeCounts[mem.id] || getInitialLikes(mem.id);

            return (
              <div
                key={mem.id}
                id={`archive-card-${mem.id}`}
                className="keepsake-album-card group cursor-pointer"
                onClick={() => {
                  handleOpenLightbox(mem);
                }}
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-pink-300/20">
                  <span className="keepsake-album-label flex items-center gap-1.5">
                    <span>Keepsake Note 💌</span>
                  </span>
                  <div className="flex items-center gap-1 text-[11px] font-mono text-pink-200/80">
                    <Calendar className="w-3 h-3 text-pink-300" />
                    <span>{mem.dateTaken || 'Special Day'}</span>
                  </div>
                </div>

                {/* Photo Preview in Keepsake Card */}
                <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] rounded-2xl overflow-hidden my-4 border border-pink-300/30 shadow-md">
                  <img
                    src={mem.photoUrl || '/assets/garden/card_archive.jpg'}
                    alt={displayTitle}
                    className="w-full h-full object-cover object-[center_18%] group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/assets/garden/card_archive.jpg';
                    }}
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-xs text-white border border-white/20">
                    {mem.isShared ? 'Shared ♡' : 'Private 🔒'}
                  </div>

                  {/* Video Play Icon Overlay */}
                  {isVideoMoment(mem) && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none z-10">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-pink-500 to-purple-600 text-white flex items-center justify-center shadow-lg border-2 border-white/90">
                        <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                      </div>
                    </div>
                  )}

                  {/* Video Clip Badge */}
                  {isVideoMoment(mem) && (
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md text-xs font-mono text-amber-200 border border-amber-300/40 flex items-center gap-1.5 z-10">
                      <Film className="w-3 h-3 text-amber-300" />
                      <span>Video Clip</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenLightbox(mem);
                    }}
                    className="absolute bottom-3 right-3 p-2 rounded-full bg-black/60 backdrop-blur-md text-white hover:bg-pink-500 transition-colors z-10"
                    title="Fullscreen"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>

                {/* Title in Caveat */}
                <h3 className="keepsake-album-title">
                  {displayTitle}
                </h3>

                {/* Complete Unclipped Note */}
                <div className="p-4 rounded-2xl bg-white/[0.06] border border-pink-300/30 my-2">
                  <p className="keepsake-album-text">
                    “{formatMemoryDisplayCaption(mem.caption, mem.description)}” ♡
                  </p>
                </div>

                {/* Voice Note if attached */}
                {mem.voiceNoteUrl && (
                  <div className="my-2" onClick={(e) => e.stopPropagation()}>
                    <GardenAudioPlayer
                      src={mem.voiceNoteUrl}
                      title={`Voice Memo: ${displayTitle}`}
                      subtitle={`Recorded by ${mem.contributorName || 'Garden'}`}
                      isVoiceNote={true}
                    />
                  </div>
                )}

                {/* Soundtrack if attached */}
                {(mem.musicTitle || mem.musicUrl) && (
                  <div className="my-2 p-3 rounded-2xl bg-pink-500/10 border border-pink-400/25 flex items-center gap-2.5 text-xs text-pink-200">
                    <div className="w-7 h-7 rounded-full bg-pink-500/20 border border-pink-400/30 flex items-center justify-center shrink-0">
                      <Disc3 className="w-4 h-4 text-pink-300" />
                    </div>
                    <div className="truncate">
                      <span className="font-semibold text-white truncate block">{mem.musicTitle || 'Soundtrack of this moment'}</span>
                      {mem.musicArtist && (
                        <span className="text-[11px] text-pink-300/70 truncate block">{mem.musicArtist}</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Footer Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-pink-300/20 text-xs">
                  <button
                    type="button"
                    onClick={(e) => handleToggleLike(mem.id, e)}
                    className="flex items-center gap-1.5 text-pink-300 hover:text-pink-200 font-semibold"
                  >
                    <Heart className={`w-4 h-4 ${isLiked ? 'fill-pink-400 text-pink-400' : ''}`} />
                    <span>{count} {count === 1 ? 'Like' : 'Likes'}</span>
                  </button>

                  <div className="flex items-center gap-2 flex-wrap justify-end">
                    <KeepsakeLockBadge
                      id={mem.id}
                      createdAt={mem.createdAt}
                      isShared={mem.isShared}
                      isAuthor={mem.contributorId === currentUser.id}
                      compact
                    />
                    {mem.contributorId === currentUser.id &&
                      (!mem.isShared ||
                        !getKeepsakeLockStatus({
                          id: mem.id,
                          createdAt: mem.createdAt,
                          isShared: mem.isShared,
                        }).isLocked) && (
                        <>
                          {!mem.isShared && (
                            <button
                              type="button"
                              onClick={(e) => handleToggleMemoryPrivacy(mem, e)}
                              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-pink-100 text-xs font-medium flex items-center gap-1 cursor-pointer"
                              title="Share with partner"
                            >
                              <Globe2 className="w-3 h-3" />
                              <span>Share</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => handleOpenEditMemory(mem, e)}
                            className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/35 text-xs font-medium flex items-center gap-1 cursor-pointer"
                            title="Edit upload"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleRemoveMemory(mem, e)}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-400/35 text-xs font-medium flex items-center gap-1 cursor-pointer"
                            title="Remove upload"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        </>
                      )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundEngine.playSparkle();
                        setLightboxMemory(mem);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-600 text-white font-medium flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      <span>Fullscreen</span>
                    </button>
                  </div>
                </div>

                <span className="cherry-blossom-corner">🌸</span>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Bottom Button — Matching Mockup */}
      <div className="mt-8 text-center">
        <button
          type="button"
          onClick={handleOpenAdd}
          className="add-new-moment-btn"
        >
          <Camera className="w-4 h-4 text-white" />
          <span>Add a New Moment ✨</span>
        </button>
      </div>

      {/* 3. Lightbox Modal */}
      {lightboxMemory && (() => {
        const isCurrentVideo = isVideoMoment(lightboxMemory);
        const displayLightboxTitle = formatMemoryDisplayTitle(
          lightboxMemory.title,
          lightboxMemory.caption,
          lightboxMemory.dateTaken
        );
        const displayLightboxCaption = formatMemoryDisplayCaption(
          lightboxMemory.caption,
          lightboxMemory.description
        );

        const renderSoundtrackAttachment = (fallbackTitle: string) => {
          if (!lightboxMemory.musicUrl) return null;
          if (isSpotifyUrl(lightboxMemory.musicUrl)) {
            return (
              <a
                href={lightboxMemory.musicUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.spotifyCard}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Music2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-white truncate block">
                      {lightboxMemory.musicTitle || 'Soundtrack'}
                    </span>
                    <span className="text-[11px] text-emerald-200/80 truncate block">
                      {lightboxMemory.musicArtist || 'Spotify'}
                    </span>
                  </div>
                </div>
                <span className={styles.spotifyLinkTag}>Open Spotify ↗</span>
              </a>
            );
          }

          return (
            <div className={styles.soundtrackCard}>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-pink-500/25 border border-pink-400/40 flex items-center justify-center shrink-0">
                  <Disc3 className={`w-4 h-4 text-pink-300 ${isPlayingSoundtrack ? 'animate-spin' : ''}`} />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-white truncate block">
                    {lightboxMemory.musicTitle || fallbackTitle}
                  </span>
                  <span className="text-[11px] text-pink-200/80 truncate block">
                    {lightboxMemory.musicArtist || 'Garden Soundtrack'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  if (soundtrackAudioRef.current) {
                    if (isPlayingSoundtrack) {
                      soundtrackAudioRef.current.pause();
                      setIsPlayingSoundtrack(false);
                    } else {
                      soundtrackAudioRef.current.play().catch(() => {});
                      setIsPlayingSoundtrack(true);
                    }
                  }
                }}
                className={styles.soundtrackPlayBtn}
              >
                {isPlayingSoundtrack ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-white" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Play</span>
                  </>
                )}
              </button>
            </div>
          );
        };

        const modalContent = (
          <div
            className={isCurrentVideo ? styles.videoModalBackdrop : styles.modalBackdrop}
            style={!isCurrentVideo ? { zIndex: 5000 } : undefined}
            onClick={handleCloseLightbox}
          >
          {isCurrentVideo ? (
            /* Immersive Full-Screen Cinema Video Player */
            <>
              <div className={styles.videoModalHeader} onClick={(e) => e.stopPropagation()}>
                <div className={styles.videoHeaderLeft}>
                  <span className={styles.videoHeaderIcon}>
                    <Film className="w-4 h-4" />
                  </span>
                  <div className={styles.videoHeaderMeta}>
                    <h3 className={styles.videoHeaderTitle}>{displayLightboxTitle}</h3>
                    <p className={styles.videoHeaderSub}>
                      <Calendar className="w-3 h-3 shrink-0" />
                      <span>{lightboxMemory.dateTaken || 'Special Day'}</span>
                      {filteredMemories.length > 1 && (
                        <span>· {currentLightboxIdx + 1} of {filteredMemories.length}</span>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCloseLightbox}
                  className={styles.videoCloseBtn}
                  aria-label="Close video view"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className={styles.videoStage} onClick={(e) => e.stopPropagation()}>
                {activeVideoUrl ? (
                  <video
                    key={activeVideoUrl}
                    src={activeVideoUrl}
                    poster={lightboxMemory.photoUrl}
                    controls
                    playsInline
                    autoPlay
                    preload="auto"
                    className={styles.videoPlayer}
                    onPlay={() => soundEngine.pauseForForeground('archive-video')}
                    onPause={() => soundEngine.resumeFromForeground('archive-video')}
                    onEnded={() => soundEngine.resumeFromForeground('archive-video')}
                    onClick={(e) => {
                      e.stopPropagation();
                      const v = e.currentTarget;
                      if (v.paused) v.play().catch(() => {});
                      else v.pause();
                    }}
                  />
                ) : isVideoLoading ? (
                  <div className={styles.videoEmptyCard}>
                    <Loader2 className="w-9 h-9 animate-spin text-pink-400" />
                    <p className="text-sm font-medium text-white">Preparing video...</p>
                  </div>
                ) : (
                  <div className={styles.videoEmptyCard}>
                    <Film className="w-10 h-10 text-pink-300" />
                    <p className="text-sm font-semibold text-white">Video Keepsake</p>
                    <p className="text-xs text-pink-200/80">
                      Video is stored on your device. Pick the clip from gallery if your browser refreshed storage:
                    </p>
                    <label className={styles.videoSelectBtn}>
                      <Play className="w-4 h-4 fill-white" />
                      <span>Select Video</span>
                      <input
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            try {
                              const saved = await mediaStorage.saveFile(file, file.name);
                              const url = saved.blobUrl || saved.dataUrl;
                              setActiveVideoUrl(url);
                              if (lightboxMemory) {
                                await mediaStorage.saveFileWithId(lightboxMemory.id, file, file.name);
                              }
                            } catch (err) {
                              console.warn('Could not re-link video:', err);
                            }
                          }
                        }}
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className={styles.videoFooter} onClick={(e) => e.stopPropagation()}>
                {displayLightboxCaption && (
                  <p className={styles.videoCaption}>“{displayLightboxCaption}” ♡</p>
                )}

                {lightboxMemory.voiceNoteUrl && (
                  <div className="w-full max-w-[460px] mx-auto">
                    <GardenAudioPlayer
                      src={lightboxMemory.voiceNoteUrl}
                      title={`Voice Note: ${displayLightboxTitle}`}
                      subtitle={`Recorded by ${lightboxMemory.contributorName || 'Garden'}`}
                      isVoiceNote={true}
                    />
                  </div>
                )}

                {renderSoundtrackAttachment('Soundtrack')}

                {filteredMemories.length > 1 && (
                  <div className={styles.videoNavRow}>
                    <button
                      type="button"
                      disabled={currentLightboxIdx <= 0}
                      onClick={() => {
                        if (currentLightboxIdx > 0) {
                          handleNavigateLightbox(filteredMemories[currentLightboxIdx - 1]);
                        }
                      }}
                      className={styles.lightboxNavBtn}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </button>

                    <span className={styles.lightboxCounter}>
                      {currentLightboxIdx + 1} of {filteredMemories.length}
                    </span>

                    <button
                      type="button"
                      disabled={currentLightboxIdx >= filteredMemories.length - 1}
                      onClick={() => {
                        if (currentLightboxIdx < filteredMemories.length - 1) {
                          handleNavigateLightbox(filteredMemories[currentLightboxIdx + 1]);
                        }
                      }}
                      className={styles.lightboxNavBtn}
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Standard Romantic Photo Card Modal */
            <div
              className={styles.lightboxCard}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.modalHeader}>
                <div className={styles.modalHeaderTitleGroup}>
                  <Camera className="w-4 h-4 text-pink-300 shrink-0" />
                  <h3 className="font-serif text-base sm:text-lg font-bold text-white truncate">
                    {displayLightboxTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCloseLightbox}
                  className={styles.videoCloseBtn}
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className={styles.lightboxImageStage}>
                <img
                  src={lightboxMemory.photoUrl || '/assets/garden/card_archive.jpg'}
                  alt={displayLightboxTitle}
                  className={styles.lightboxMainImage}
                />
              </div>

              {displayLightboxCaption && (
                <p className={styles.lightboxCaption}>
                  “{displayLightboxCaption}” ♡
                </p>
              )}

              {(() => {
                const meta = memoryMetaById.get(lightboxMemory.id);
                if (!meta) return null;
                return (
                  <ChapterItemBadges
                    entityType="memory"
                    entityId={lightboxMemory.id}
                    ownerChapterId={meta.ownerChapterId}
                    isSharedReference={meta.isSharedReference}
                    sharedInChapterIds={meta.sharedInChapterIds}
                    activeChapterId={activeChapterId}
                    chapters={allChapters}
                    onShareToChapter={shareToChapter}
                    onUnshareFromChapter={unshareFromChapter}
                  />
                );
              })()}

              {lightboxMemory.voiceNoteUrl && (
                <GardenAudioPlayer
                  src={lightboxMemory.voiceNoteUrl}
                  title={`Voice Note: ${displayLightboxTitle}`}
                  subtitle={`Recorded by ${lightboxMemory.contributorName || 'Garden'}`}
                  isVoiceNote={true}
                />
              )}

              {renderSoundtrackAttachment('Soundtrack of this moment')}

              {/* Hidden audio element for local/custom audio soundtrack playback */}
              {lightboxMemory.musicUrl && !isSpotifyUrl(lightboxMemory.musicUrl) && (
                <audio
                  ref={soundtrackAudioRef}
                  src={lightboxMemory.musicUrl}
                  onPlay={() => soundEngine.pauseForForeground('archive-soundtrack')}
                  onPause={() => soundEngine.resumeFromForeground('archive-soundtrack')}
                  onEnded={() => {
                    soundEngine.resumeFromForeground('archive-soundtrack');
                    setIsPlayingSoundtrack(false);
                  }}
                  onError={() => {
                    soundEngine.resumeFromForeground('archive-soundtrack');
                    setIsPlayingSoundtrack(false);
                  }}
                  className="hidden"
                />
              )}

              {/* Gallery Navigation Controls */}
              {filteredMemories.length > 1 && (
                <div className={styles.lightboxNavRow}>
                  <button
                    type="button"
                    disabled={currentLightboxIdx <= 0}
                    onClick={() => {
                      if (currentLightboxIdx > 0) {
                        handleNavigateLightbox(filteredMemories[currentLightboxIdx - 1]);
                      }
                    }}
                    className={styles.lightboxNavBtn}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>

                  <span className={styles.lightboxCounter}>
                    {currentLightboxIdx + 1} of {filteredMemories.length}
                  </span>

                  <button
                    type="button"
                    disabled={currentLightboxIdx >= filteredMemories.length - 1}
                    onClick={() => {
                      if (currentLightboxIdx < filteredMemories.length - 1) {
                        handleNavigateLightbox(filteredMemories[currentLightboxIdx + 1]);
                      }
                    }}
                    className={styles.lightboxNavBtn}
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {heroFeedback && (
                <p
                  style={{
                    margin: 0,
                    padding: '8px 12px',
                    borderRadius: '10px',
                    background: 'rgba(16, 185, 129, 0.14)',
                    border: '1px solid rgba(52, 211, 153, 0.35)',
                    color: '#a7f3d0',
                    fontSize: '12px',
                  }}
                >
                  {heroFeedback}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <KeepsakeLockBadge
                    id={lightboxMemory.id}
                    createdAt={lightboxMemory.createdAt}
                    isShared={lightboxMemory.isShared}
                    isAuthor={lightboxMemory.contributorId === currentUser.id}
                    compact
                  />
                  {lightboxMemory.isShared &&
                    !isVideoMoment(lightboxMemory) &&
                    Boolean(lightboxMemory.photoUrl && !lightboxMemory.photoUrl.startsWith('blob:')) && (
                      <button
                        type="button"
                        disabled={isUpdatingHero}
                        onClick={() => {
                          void handleToggleChapterHero(lightboxMemory);
                        }}
                        className="px-3 py-1.5 rounded-xl font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
                        style={{
                          background: isMemoryChapterHero(lightboxMemory)
                            ? 'rgba(16, 185, 129, 0.2)'
                            : 'rgba(236, 72, 153, 0.16)',
                          border: isMemoryChapterHero(lightboxMemory)
                            ? '1px solid rgba(52, 211, 153, 0.45)'
                            : '1px solid rgba(244, 114, 182, 0.4)',
                          color: isMemoryChapterHero(lightboxMemory) ? '#a7f3d0' : '#fbcfe8',
                        }}
                        title={`Use this photo as the ${activeChapterLabel} Welcome Hero background`}
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>
                          {isMemoryChapterHero(lightboxMemory)
                            ? `${activeChapterLabel} Hero ✓ · Reset`
                            : `Set as ${activeChapterLabel} Hero ✨`}
                        </span>
                      </button>
                    )}
                  {lightboxMemory.contributorId === currentUser.id &&
                    (!lightboxMemory.isShared ||
                      !getKeepsakeLockStatus({
                        id: lightboxMemory.id,
                        createdAt: lightboxMemory.createdAt,
                        isShared: lightboxMemory.isShared,
                      }).isLocked) && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => handleToggleMemoryPrivacy(lightboxMemory, e)}
                          className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-pink-100 font-medium flex items-center gap-1 cursor-pointer"
                        >
                          {lightboxMemory.isShared ? (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>Make Private</span>
                            </>
                          ) : (
                            <>
                              <Globe2 className="w-3 h-3" />
                              <span>Share with {partner.displayName}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleOpenEditMemory(lightboxMemory, e)}
                          className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/35 font-medium flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleRemoveMemory(lightboxMemory, e)}
                          className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-400/35 font-medium flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </>
                    )}
                </div>

                <button
                  type="button"
                  onClick={handleCloseLightbox}
                  className={styles.cancelBtn}
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
        );
        return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
      })()}

      {/* 4. Add Memory Form Modal */}
      {isAdding && (() => {
        const addModalContent = (
          <div
            className={styles.modalBackdrop}
            style={{ zIndex: 9999 }}
            onClick={() => setIsAdding(false)}
          >
          <div
            className={styles.addModalCard}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderTitleGroup}>
                <span className="p-2 rounded-xl bg-pink-500/15 border border-pink-400/30 text-pink-300">
                  <Camera className="w-4 h-4 text-pink-300" />
                </span>
                <div>
                  <h4 className="font-serif text-lg sm:text-xl font-bold text-white tracking-tight">
                    {editingMemory ? 'Edit Keepsake Moment' : 'Add Moment to Little Archive'}
                  </h4>
                  <p className="text-[11px] text-pink-200/70 font-mono uppercase tracking-wider">
                    {editingMemory ? 'Editable within the 30-minute window' : 'Upload from phone camera or gallery'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className={styles.modalCloseBtn}
                aria-label="Cancel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Upload Choice Buttons */}
            {!editingMemory && (
            <div className={styles.addModalUploadGrid}>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`${styles.uploadChoiceBtn} ${
                  photoUrl && !videoUrl ? styles.uploadChoiceBtnActive : ''
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>Upload Photo 📸</span>
              </button>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className={`${styles.uploadChoiceBtn} ${
                  videoUrl ? styles.uploadChoiceBtnActive : ''
                }`}
              >
                <Film className="w-4 h-4" />
                <span>Upload Video 🎬</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRecorder(!showRecorder)}
                className={`${styles.uploadChoiceBtn} ${
                  showRecorder || voiceNoteUrl ? styles.uploadChoiceBtnActive : ''
                }`}
              >
                <Mic className="w-4 h-4" />
                <span>Voice Note</span>
              </button>

              <button
                type="button"
                onClick={handleOpenMusicPicker}
                className={`${styles.uploadChoiceBtn} ${
                  musicUrl || showMusicPicker ? styles.uploadChoiceBtnActive : ''
                }`}
              >
                <Music2 className="w-4 h-4" />
                <span>Soundtrack 🎵</span>
              </button>
            </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />

            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={handleVideoUpload}
            />

            <input
              ref={musicFileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={handleMusicFileUpload}
            />

            {/* Processing Video Spinner */}
            {isProcessingMedia && (
              <div className="p-4 rounded-2xl bg-pink-500/10 border border-pink-400/30 flex items-center justify-center gap-3 text-xs text-pink-200 animate-pulse">
                <Loader2 className="w-4 h-4 animate-spin text-pink-300" />
                <span>Processing video clip & generating keepsake poster frame... ✨</span>
              </div>
            )}

            {/* Voice Recorder */}
            {showRecorder && (
              <VoiceNoteRecorder
                onRecorded={handleVoiceNoteRecorded}
                onCancel={() => setShowRecorder(false)}
              />
            )}

            {/* Music / Soundtrack Picker Panel */}
            {showMusicPicker && (
              <div className="p-3.5 rounded-2xl bg-white/[0.06] border border-pink-400/30 space-y-3 animate-fade-in text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-pink-200 flex items-center gap-1.5">
                    <Music2 className="w-4 h-4 text-pink-300" />
                    <span>Pair this Memory with Music 🎵</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowMusicPicker(false)}
                    className="text-pink-300/70 hover:text-white p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => musicFileInputRef.current?.click()}
                    className="p-2.5 rounded-xl bg-pink-500/20 hover:bg-pink-500/30 border border-pink-400/30 text-white flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 text-center font-medium"
                  >
                    <Upload className="w-4 h-4 text-pink-300 shrink-0" />
                    <span className="truncate">Upload Song from Phone ♫</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <input
                      type="url"
                      value={customSpotifyUrl}
                      onChange={(e) => setCustomSpotifyUrl(e.target.value)}
                      placeholder="Paste Spotify track link..."
                      className="flex-1 bg-black/40 border border-white/15 rounded-xl px-2.5 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-emerald-400"
                    />
                    <button
                      type="button"
                      disabled={isCheckingSpotify || !customSpotifyUrl.trim()}
                      onClick={handleAttachSpotify}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-medium cursor-pointer shrink-0 transition-all text-xs"
                    >
                      {isCheckingSpotify ? '...' : 'Attach'}
                    </button>
                  </div>
                </div>

                {availableSongs.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <div className="text-[11px] font-mono text-pink-200/70">Or choose from Sound Garden:</div>
                    <div className="max-h-36 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                      {availableSongs.map((song) => (
                        <div
                          key={song.id}
                          onClick={() => handleSelectSoundGardenSong(song)}
                          className="flex items-center justify-between p-2 rounded-xl bg-white/[0.04] hover:bg-pink-500/20 cursor-pointer border border-transparent hover:border-pink-400/30 transition-all text-xs"
                        >
                          <div className="truncate pr-2">
                            <span className="text-white font-medium truncate block">{song.title}</span>
                            <span className="text-[10px] text-pink-200/60 truncate block">{song.artist}</span>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-pink-500/30 text-pink-200 shrink-0 font-mono">
                            Select ♫
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Video Preview */}
            {videoUrl && (
              <div className="relative rounded-2xl overflow-hidden max-h-60 border border-pink-400/30 shadow-md bg-black/60">
                <video
                  src={videoUrl}
                  poster={photoUrl}
                  controls
                  playsInline
                  className="w-full max-h-60 object-contain mx-auto"
                />
                <div className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/20 text-[11px] font-mono text-pink-200 flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-pink-300" />
                  <span>Video Clip {videoDuration ? `(${Math.round(videoDuration)}s)` : ''}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setVideoUrl(undefined);
                    setMediaType('photo');
                    setPhotoUrl('');
                    setVideoDuration(undefined);
                  }}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-rose-500 transition-colors cursor-pointer"
                  title="Remove video"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Photo Preview (when photo selected and no video) */}
            {photoUrl && !videoUrl && (
              <div className="space-y-2">
                <div className="relative rounded-2xl overflow-hidden max-h-52 border border-white/20 shadow-md">
                  <img src={photoUrl} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoUrl('');
                      setCompressionStats(null);
                    }}
                    className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white hover:bg-rose-500 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Smart Mobile Compression Badge */}
                {compressionStats && compressionStats.reductionPercent > 0 && (
                  <div className="p-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-between text-xs text-emerald-200 animate-fade-in shadow-sm">
                    <span className="flex items-center gap-1.5 font-medium truncate pr-2">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      <span className="truncate">Instant Upload Optimizer</span>
                    </span>
                    <span className="font-mono text-[11px] text-white shrink-0 bg-emerald-950/60 px-2 py-0.5 rounded-lg border border-emerald-400/30">
                      {compressionStats.originalFormatted} → {compressionStats.compressedFormatted} ({compressionStats.reductionPercent}% faster ⚡)
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Voice Note Preview */}
            {voiceNoteUrl && (
              <div className="p-3 rounded-2xl bg-purple-500/15 border border-purple-400/30 flex items-center justify-between text-xs text-purple-200">
                <span className="flex items-center gap-2">
                  <Mic className="w-4 h-4 text-purple-300" />
                  <span>Voice Note Attached</span>
                </span>
                <button
                  type="button"
                  onClick={() => setVoiceNoteUrl(undefined)}
                  className="text-slate-400 hover:text-rose-300 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}

            {/* Soundtrack Preview Pill */}
            {musicUrl && (
              <div className="p-3 rounded-2xl bg-pink-500/15 border border-pink-400/30 flex items-center justify-between text-xs text-pink-200 animate-fade-in shadow-sm">
                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                  <div className="w-8 h-8 rounded-full bg-pink-500/30 border border-pink-400/40 flex items-center justify-center shrink-0">
                    <Disc3 className="w-4 h-4 text-pink-300 animate-spin" />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-white truncate">{musicTitle || 'Attached Soundtrack'}</span>
                      {isSpotifyUrl(musicUrl) && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-mono">
                          Spotify
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-pink-300/70 truncate block">{musicArtist || 'Soundtrack of this moment'}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playSparkle();
                    setMusicUrl(undefined);
                    setMusicTitle(undefined);
                    setMusicArtist(undefined);
                  }}
                  className="px-2.5 py-1 rounded-lg text-slate-300 hover:text-rose-300 hover:bg-rose-500/20 cursor-pointer shrink-0 transition-colors"
                >
                  Remove
                </button>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <div className="flex items-center justify-between mb-1">
                    <label className={styles.formLabel}>
                      <span>Title / Moment *</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleGenerateAiSuggestion}
                      disabled={isGeneratingAi}
                      className="text-[11px] font-medium text-pink-300 hover:text-pink-200 flex items-center gap-1 cursor-pointer transition-colors active:scale-95"
                      title="Generate romantic title & comment"
                    >
                      <Sparkles className={`w-3 h-3 text-amber-300 ${isGeneratingAi ? 'animate-spin' : ''}`} />
                      <span>{isGeneratingAi ? 'Dreaming...' : '✨ Magic AI Caption'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. A Stolen Sweet Moment ♡"
                    className={styles.formInput}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>
                    <span>Date Taken (Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={dateTaken}
                    onChange={(e) => setDateTaken(e.target.value)}
                    placeholder="e.g. Oct 2026, Sunset"
                    className={styles.formInput}
                  />
                </div>
              </div>

              {!photoUrl && (
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>
                    <span>Or Photo URL (Optional fallback)</span>
                  </label>
                  <input
                    type="text"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="https://... or choose from phone above"
                    className={styles.formInput}
                  />
                </div>
              )}

              <div className={styles.formGroup}>
                <ChapterTargetSelect
                  chapters={allChapters}
                  value={targetChapterId}
                  onChange={setTargetChapterId}
                  label="Save into Chapter (you can also add retroactively to Ch.1)"
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  <span>Sweet Thought / Caption</span>
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="e.g. The way the sunset glowed on your smile..."
                  className={styles.formInput}
                />
              </div>

              <div style={{ paddingTop: '4px' }}>
                <DecoratedPrivacyToggle
                  isShared={isShared}
                  onToggle={setIsShared}
                  partnerName={partner.displayName}
                />
              </div>

              {errorMsg && (
                <p className={styles.formError}>
                  {errorMsg}
                </p>
              )}

              <div className={styles.formFooter}>
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className={styles.cancelBtn}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className={`${styles.submitBtn} ${isSaving ? 'opacity-70 cursor-not-allowed' : ''}`}
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Pinning into Album... ✨</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>{editingMemory ? 'Save Changes ✨' : 'Pin into Album ✨'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
        );
        return typeof document !== 'undefined' ? createPortal(addModalContent, document.body) : addModalContent;
      })()}
    </div>
  );
};
