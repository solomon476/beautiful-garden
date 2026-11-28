import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  Sparkles,
  X,
  Heart,
  PenLine,
  Headphones,
  Layers,
  Camera,
  CalendarDays,
  CheckCheck,
  Trash2,
  Smile,
} from 'lucide-react';
import { notificationService } from '../../services/notificationService';
import type { GardenNotification, UserProfile } from '../../types/garden';
import { soundEngine } from '../../utils/audio';
import {
  extractMemoryIdFromNotification,
  extractSongIdFromNotification,
  formatRelativeTime,
  formatSenderLabel,
} from '../../utils/notificationHelpers';
import styles from './GardenNotificationBell.module.css';

interface GardenNotificationBellProps {
  currentUser: UserProfile;
  onSelectTab: (tab: any) => void;
}

export const GardenNotificationBell: React.FC<GardenNotificationBellProps> = ({
  currentUser,
  onSelectTab,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<GardenNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const refresh = () => {
    const list = notificationService.getNotificationsForUser(currentUser.id);
    setNotifications(list);
    setUnreadCount(notificationService.getUnreadCount(currentUser.id));
  };

  useEffect(() => {
    refresh();
    notificationService.syncCloudNotifications(currentUser.id);
    const cleanupRealtime = notificationService.initRealtime(currentUser.id);
    const unsub = notificationService.subscribe(refresh);

    return () => {
      unsub();
      cleanupRealtime();
    };
  }, [currentUser]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleToggle = () => {
    soundEngine.playSparkle();
    const nextOpen = !isOpen;
    if (nextOpen && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('garden-toast-dismiss'));
    }
    setIsOpen(nextOpen);
  };

  const handleNotificationClick = (notif: GardenNotification) => {
    soundEngine.playSparkle();
    notificationService.markAsRead(notif.id, currentUser.id);
    setIsOpen(false);

    const memoryId = extractMemoryIdFromNotification(notif);
    if (memoryId) {
      sessionStorage.setItem('pending_open_memory_id', memoryId);
      window.dispatchEvent(new CustomEvent('garden-open-memory', { detail: { memoryId } }));
    }

    const songId = extractSongIdFromNotification(notif);
    if (songId) {
      sessionStorage.setItem('pending_open_song_id', songId);
      window.dispatchEvent(new CustomEvent('garden-open-song', { detail: { songId } }));
    }

    if (notif.targetTab) {
      onSelectTab(notif.targetTab);
    }
  };

  const handleDeleteNotification = (e: React.MouseEvent, notifId: string) => {
    e.stopPropagation();
    soundEngine.playSparkle();
    notificationService.deleteNotification(notifId, currentUser.id);
  };

  const handleMarkAllRead = () => {
    soundEngine.playChime(523.25, 0.5, 0.08);
    notificationService.markAllAsRead(currentUser.id);
  };

  const handleClearAll = () => {
    soundEngine.playSparkle();
    notificationService.clearAll(currentUser.id);
  };

  const getBadgeMeta = (type: string) => {
    switch (type) {
      case 'letter':
        return { icon: <PenLine className="w-4 h-4" />, tone: styles.toneLetter };
      case 'song':
        return { icon: <Headphones className="w-4 h-4" />, tone: styles.toneSong };
      case 'shelf':
        return { icon: <Layers className="w-4 h-4" />, tone: styles.toneShelf };
      case 'memory':
        return { icon: <Camera className="w-4 h-4" />, tone: styles.toneMemory };
      case 'date':
        return { icon: <CalendarDays className="w-4 h-4" />, tone: styles.toneDate };
      case 'mood':
        return { icon: <Smile className="w-4 h-4" />, tone: styles.toneMood };
      default:
        return { icon: <Sparkles className="w-4 h-4" />, tone: styles.toneDefault };
    }
  };

  const displayedNotifications =
    filterMode === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  return (
    <div className={styles.wrapper} ref={dropdownRef}>
      <button
        type="button"
        onClick={handleToggle}
        className={styles.bellButton}
        aria-label="Garden Notifications"
        title="Garden Updates & Reminders"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className={styles.unreadBadge}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className={`${styles.panel} notification-dropdown animate-fade-in`}>
          <div className={styles.header}>
            <div className={styles.headerLeft}>
              <span className={styles.headerIconTile}>
                <Bell className="w-4 h-4" />
              </span>
              <div>
                <h3 className={styles.headerTitle}>Garden Updates</h3>
                <p className={styles.headerSubtitle}>
                  {unreadCount === 0
                    ? 'You’re all caught up'
                    : `${unreadCount} unread update${unreadCount > 1 ? 's' : ''}`}
                </p>
              </div>
            </div>

            <div className={styles.headerActions}>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className={styles.markReadBtn}
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3 h-3" />
                  <span>Mark read</span>
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className={`${styles.iconActionBtn} ${styles.clearBtn}`}
                  title="Clear all notifications"
                  aria-label="Clear all notifications"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className={styles.iconActionBtn}
                title="Close"
                aria-label="Close notifications"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className={styles.filterBar}>
            <div className={styles.filterTabs}>
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`${styles.filterTab} ${filterMode === 'all' ? styles.filterTabActive : ''}`}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('unread')}
                className={`${styles.filterTab} ${filterMode === 'unread' ? styles.filterTabActive : ''}`}
              >
                Unread ({unreadCount})
              </button>
            </div>

            <span className={styles.hintText}>Tap to open</span>
          </div>

          <div className={`${styles.list} scrollbar-thin`}>
            {displayedNotifications.length === 0 ? (
              <div className={styles.emptyState}>
                <Heart className="w-6 h-6 text-pink-400/60" />
                <p className={styles.emptyTitle}>
                  {filterMode === 'unread' ? 'Nothing unread right now' : 'Nothing new just yet'}
                </p>
                <p className={styles.emptyDesc}>
                  {filterMode === 'unread'
                    ? 'Switch to All to look back through recent notes and dates.'
                    : 'New notes, songs, photos, and date plans will appear here.'}
                </p>
              </div>
            ) : (
              displayedNotifications.map((notif) => {
                const meta = getBadgeMeta(notif.type);
                const isUnread = !notif.isRead;

                return (
                  <div
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif)}
                    className={`${styles.itemCard} ${isUnread ? styles.itemCardUnread : ''}`}
                  >
                    <div className={`${styles.badgeTile} ${meta.tone}`}>{meta.icon}</div>

                    <div className={styles.itemBody}>
                      <div className={styles.itemTopRow}>
                        <h4 className={styles.itemTitle}>{notif.title}</h4>
                        <div className={styles.itemMetaRight}>
                          <span className={styles.timeText}>{formatRelativeTime(notif.createdAt)}</span>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteNotification(e, notif.id)}
                            className={styles.dismissBtn}
                            title="Dismiss notification"
                            aria-label="Dismiss notification"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className={styles.itemMessage}>{notif.message}</p>

                      <div className={styles.itemFooter}>
                        <span className={styles.senderPill}>
                          {formatSenderLabel(notif.senderName, notif.senderId)}
                        </span>
                        {isUnread && (
                          <span className={styles.newBadge}>
                            <span className={styles.newDot} />
                            New
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
