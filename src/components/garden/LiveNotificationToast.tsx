import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X, ExternalLink, Camera, PenLine, Headphones, Heart, Calendar } from 'lucide-react';
import { notificationService } from '../../services/notificationService';
import { authService, DEFAULT_PROFILES } from '../../services/gardenService';
import type { GardenNotification } from '../../types/garden';
import { soundEngine } from '../../utils/audio';
import {
  extractMemoryIdFromNotification,
  extractSongIdFromNotification,
  cleanDisplayName,
  formatRelativeTime,
} from '../../utils/notificationHelpers';
import styles from './LiveNotificationToast.module.css';

interface LiveNotificationToastProps {
  onOpenTab: (tab: string) => void;
}

export const LiveNotificationToast: React.FC<LiveNotificationToastProps> = ({ onOpenTab }) => {
  const [activeToast, setActiveToast] = useState<GardenNotification | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const dismissTimerRef = useRef<number | null>(null);

  const showToast = useCallback((notif: GardenNotification) => {
    const currentUser = authService.getCurrentUser();
    if (!notif || notif.isPrivate) return;
    if (notif.recipientId !== currentUser.id && notif.senderId !== currentUser.id) return;

    setActiveToast(notif);
    setIsVisible(true);
    try {
      if (notif.senderId !== currentUser.id) {
        soundEngine.playMessagePop();
      } else {
        soundEngine.playSparkle();
      }
    } catch {
      // Audio autoplay policy fallback
    }

    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
    }
    dismissTimerRef.current = window.setTimeout(() => {
      setIsVisible(false);
    }, 8000);
  }, []);

  useEffect(() => {
    // 1. Listen for instant live toast events (incoming from partner OR sender feedback)
    const handleToastEvent = (e: CustomEvent<GardenNotification>) => {
      const notif = e.detail;
      if (!notif || notif.isPrivate) return;
      const currentUser = authService.getCurrentUser();
      if (notif.recipientId === currentUser.id || notif.senderId === currentUser.id) {
        showToast(notif);
      }
    };

    const handleDismissEvent = () => setIsVisible(false);

    window.addEventListener('garden-toast-notification' as any, handleToastEvent);
    window.addEventListener('garden-toast-dismiss', handleDismissEvent);

    // 2. On mount / sync, check if there is an unseen partner notification within 48h that hasn't been alerted yet
    const checkUnread = () => {
      const currentUser = authService.getCurrentUser();
      const nowMs = Date.now();
      const maxWindowMs = 48 * 60 * 60 * 1000;
      const unreadList = notificationService
        .getNotificationsForUser(currentUser.id)
        .filter((n) => {
          if (n.isRead || n.senderId === currentUser.id || n.senderId === 'garden') return false;
          if (notificationService.hasBeenAlerted(n.id)) return false;
          const ageMs = nowMs - new Date(n.createdAt).getTime();
          return Number.isFinite(ageMs) && ageMs >= -60000 && ageMs < maxWindowMs;
        });

      if (unreadList.length > 0) {
        const latest = unreadList[0];
        const toastKey = `pt_toasted_${latest.id}`;
        if (!sessionStorage.getItem(toastKey)) {
          sessionStorage.setItem(toastKey, 'true');
          showToast(latest);
        }
      }
    };

    // Check after short delay to allow syncCloudNotifications to complete
    const timer = setTimeout(checkUnread, 1200);
    const unsub = notificationService.subscribe(checkUnread);
    const unsubUser = authService.subscribeUser(() => {
      checkUnread();
    });

    return () => {
      window.removeEventListener('garden-toast-notification' as any, handleToastEvent);
      window.removeEventListener('garden-toast-dismiss', handleDismissEvent);
      clearTimeout(timer);
      if (dismissTimerRef.current) {
        window.clearTimeout(dismissTimerRef.current);
      }
      unsub();
      unsubUser();
    };
  }, [showToast]);

  const handleDismiss = () => {
    setIsVisible(false);
  };

  const handleOpen = () => {
    if (!activeToast) return;
    setIsVisible(false);
    const currentUser = authService.getCurrentUser();
    if (activeToast.recipientId === currentUser.id) {
      notificationService.markAsRead(activeToast.id, currentUser.id);
    }

    // If it's a memory / photo like notification, take them directly to the liked moment!
    const memoryId = extractMemoryIdFromNotification(activeToast);
    if (memoryId) {
      sessionStorage.setItem('pending_open_memory_id', memoryId);
      window.dispatchEvent(new CustomEvent('garden-open-memory', { detail: { memoryId } }));
    }

    // If it's a song like / recommendation notification, take them directly to the song!
    const songId = extractSongIdFromNotification(activeToast);
    if (songId) {
      sessionStorage.setItem('pending_open_song_id', songId);
      window.dispatchEvent(new CustomEvent('garden-open-song', { detail: { songId } }));
    }

    onOpenTab(activeToast.targetTab || 'garden');
  };

  if (!activeToast || !isVisible) return null;

  const activeUser = authService.getCurrentUser();
  const isSystemReminder = activeToast.senderId === 'garden';
  const isSentByMe = !isSystemReminder && activeToast.senderId === activeUser.id;
  const senderProfile =
    activeToast.senderId === DEFAULT_PROFILES.noella.id
      ? DEFAULT_PROFILES.noella
      : DEFAULT_PROFILES.solomon;
  const recipientProfile =
    activeToast.recipientId === DEFAULT_PROFILES.noella.id
      ? DEFAULT_PROFILES.noella
      : DEFAULT_PROFILES.solomon;
  const displayProfile = isSystemReminder
    ? {
        displayName: activeToast.senderName || 'Our Time',
        avatarUrl: '/icon-192.png',
      }
    : isSentByMe
    ? recipientProfile
    : senderProfile;

  const getIcon = () => {
    switch (activeToast.type) {
      case 'memory':
        return <Camera className="w-4 h-4 text-pink-300" />;
      case 'letter':
        return <PenLine className="w-4 h-4 text-rose-300" />;
      case 'petal':
        return <Sparkles className="w-4 h-4 text-amber-300" />;
      case 'song':
        return <Headphones className="w-4 h-4 text-purple-300" />;
      case 'date':
        return <Calendar className="w-4 h-4 text-teal-300" />;
      default:
        return <Heart className="w-4 h-4 text-pink-300" />;
    }
  };

  const toastContent = (
    <aside
      aria-label="Partner notification"
      className={styles.toastContainer}
    >
      <div className={styles.toastCard}>
        {/* Left Avatar / Icon with Glowing Ring */}
        <div className={styles.avatarWrap}>
          <img
            src={displayProfile.avatarUrl}
            alt={displayProfile.displayName}
            className={styles.avatarImg}
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/assets/memories/photo-sun-portrait.jpg';
            }}
          />
          <span className={styles.typeBadge}>
            {getIcon()}
          </span>
        </div>

        {/* Middle Notification Text */}
        <div className={styles.bodyCol} onClick={handleOpen}>
          <div className={styles.senderRow}>
            <span className={styles.senderName}>
              {isSentByMe
                ? `Sent to ${cleanDisplayName(recipientProfile.displayName)}`
                : cleanDisplayName(displayProfile.displayName)}
            </span>
            <span className={styles.timeTag}>
              • {isSentByMe ? 'Sent just now' : formatRelativeTime(activeToast.createdAt)}
            </span>
          </div>
          <p className={styles.toastTitle}>
            {activeToast.title}
          </p>
          <p className={styles.toastMsg}>
            {activeToast.message}
          </p>
        </div>

        {/* Right Actions */}
        <div className={styles.actions}>
          <button
            type="button"
            onClick={handleOpen}
            className={styles.viewBtn}
          >
            <span>View</span>
            <ExternalLink className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className={styles.dismissBtn}
            aria-label="Dismiss toast"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );

  return typeof document !== 'undefined'
    ? createPortal(toastContent, document.body)
    : toastContent;
};

