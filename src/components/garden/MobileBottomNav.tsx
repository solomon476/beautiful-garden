import React, { useState, useEffect } from 'react';
import {
  Home,
  Sparkles,
  Music2,
  Camera,
  Heart,
} from 'lucide-react';
import { soundEngine } from '../../utils/audio';
import { notificationService } from '../../services/notificationService';
import { authService } from '../../services/gardenService';
import type { ChapterAccentTheme } from '../../data/chapters';

interface MobileBottomNavProps {
  currentView: 'home' | 'garden' | 'music' | 'archive' | 'more' | string;
  onNavigate: (target: 'home' | 'garden' | 'music' | 'archive' | 'more' | string) => void;
  isGardenOpen: boolean;
  unreadCount?: number;
  accentTheme?: ChapterAccentTheme;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  onNavigate,
  isGardenOpen,
  unreadCount: controlledUnreadCount,
  accentTheme = 'rose',
}) => {
  const [liveUnreadCount, setLiveUnreadCount] = useState<number>(() =>
    notificationService.getUnreadCount(authService.getCurrentUser().id)
  );

  useEffect(() => {
    if (controlledUnreadCount !== undefined) return;
    const refresh = () => {
      setLiveUnreadCount(notificationService.getUnreadCount(authService.getCurrentUser().id));
    };
    refresh();
    const unsubNotif = notificationService.subscribe(refresh);
    const unsubUser = authService.subscribeUser(refresh);
    return () => {
      unsubNotif();
      unsubUser();
    };
  }, [controlledUnreadCount]);

  const unreadCount = controlledUnreadCount ?? liveUnreadCount;

  const handleNavClick = (target: 'home' | 'garden' | 'music' | 'archive' | 'more') => {
    soundEngine.playSparkle();
    onNavigate(target);
  };

  const navItems = [
    {
      id: 'home' as const,
      label: 'Home',
      icon: Home,
      isActive: !isGardenOpen && (currentView === 'home' || currentView === 'welcome' || !currentView),
      hasUnread: false,
    },
    {
      id: 'archive' as const,
      label: 'Moments',
      icon: Camera,
      isActive: isGardenOpen ? currentView === 'archive' : currentView === 'memories',
      hasUnread: false,
    },
    {
      id: 'garden' as const,
      label: 'Our Garden',
      icon: Sparkles,
      isActive: isGardenOpen && (currentView === 'garden' || currentView === 'overview'),
      hasUnread: unreadCount > 0,
    },
    {
      id: 'music' as const,
      label: 'Music',
      icon: Music2,
      isActive: isGardenOpen && currentView === 'sound',
      hasUnread: false,
    },
    {
      id: 'more' as const,
      label: 'More',
      icon: Heart,
      isActive:
        isGardenOpen &&
        (currentView === 'more' ||
          ['letters', 'petals', 'shelf', 'capsule', 'world', 'time', 'questions', 'moods', 'security'].includes(currentView)),
      hasUnread: false,
    },
  ];

  return (
    <nav
      data-chapter-theme={accentTheme}
      className="mobile-bottom-nav sm:hidden"
      style={{ zIndex: 3000 }}
      aria-label="Mobile Bottom Navigation"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = item.isActive;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNavClick(item.id)}
            className={`mobile-bottom-nav-item ${isActive ? 'active' : ''}`}
            aria-current={isActive ? 'page' : undefined}
          >
            <div className="mobile-bottom-nav-icon-wrap">
              <Icon
                className="mobile-bottom-nav-icon"
                strokeWidth={isActive ? 2.2 : 1.85}
              />
              {item.hasUnread && (
                <span
                  aria-label={`${unreadCount} unread updates`}
                  className="mobile-bottom-nav-badge"
                />
              )}
            </div>
            <span className="mobile-bottom-nav-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
