import React, { useEffect, useState } from 'react';
import { Lock, Clock } from 'lucide-react';
import { getKeepsakeLockStatus, type KeepsakeLockStatus } from '../../utils/keepsakeLock';

interface KeepsakeLockBadgeProps {
  id: string;
  createdAt?: string | null;
  isShared?: boolean;
  isAuthor?: boolean;
  compact?: boolean;
  onStatusChange?: (status: KeepsakeLockStatus) => void;
}

/**
 * Displays a live "Editable · XXm left" indicator during the 30-minute grace period
 * (for the author) or a subtle "Keepsake Established 🔒" pill once permanently set.
 */
export const KeepsakeLockBadge: React.FC<KeepsakeLockBadgeProps> = ({
  id,
  createdAt,
  isShared = true,
  isAuthor = false,
  compact = false,
  onStatusChange,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const status = getKeepsakeLockStatus({ id, createdAt, isShared }, nowMs);

  useEffect(() => {
    onStatusChange?.(status);
    if (status.isPrivateDraft || status.isLocked) return;

    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(timer);
  }, [id, createdAt, isShared, status.isLocked, status.isPrivateDraft]);

  if (status.isPrivateDraft) {
    return null;
  }

  if (status.isLocked) {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: compact ? '3px 9px' : '5px 11px',
          borderRadius: '9999px',
          background: 'rgba(244, 114, 182, 0.12)',
          border: '1px solid rgba(244, 114, 182, 0.28)',
          color: '#fbcfe8',
          fontSize: compact ? '10px' : '11px',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontWeight: 600,
          letterSpacing: '0.03em',
          whiteSpace: 'nowrap',
        }}
        title="Established permanently in Our Garden (30-minute edit window ended)"
      >
        <Lock className="w-3 h-3 shrink-0" />
        <span>Keepsake Established 🔒</span>
      </span>
    );
  }

  if (!isAuthor) {
    return null;
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: compact ? '3px 9px' : '5px 11px',
        borderRadius: '9999px',
        background: 'rgba(251, 191, 36, 0.14)',
        border: '1px solid rgba(251, 191, 36, 0.34)',
        color: '#fde68a',
        fontSize: compact ? '10px' : '11px',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontWeight: 600,
        letterSpacing: '0.02em',
        whiteSpace: 'nowrap',
      }}
      title="Within the 30-minute window where you can still edit or remove this shared entry"
    >
      <Clock className="w-3 h-3 shrink-0" />
      <span>Editable · {status.countdownLabel}</span>
    </span>
  );
};

