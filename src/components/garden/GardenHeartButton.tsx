import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { likesService, type LikeKind } from '../../services/likesService';
import styles from './GardenHeartButton.module.css';

interface GardenHeartButtonProps {
  kind: LikeKind;
  itemId: string;
  title: string;
  targetTab: string;
  isPrivate?: boolean;
  label?: string;
  likedLabel?: string;
  className?: string;
}

export const GardenHeartButton: React.FC<GardenHeartButtonProps> = ({
  kind,
  itemId,
  title,
  targetTab,
  isPrivate = false,
  label = 'Like',
  likedLabel = 'Liked',
  className,
}) => {
  const [isLiked, setIsLiked] = useState<boolean>(() => likesService.isLiked(kind, itemId));

  useEffect(() => {
    setIsLiked(likesService.isLiked(kind, itemId));
    return likesService.subscribe(() => {
      setIsLiked(likesService.isLiked(kind, itemId));
    });
  }, [kind, itemId]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = likesService.toggleLike({
      kind,
      id: itemId,
      title,
      targetTab,
      isPrivate,
    });
    setIsLiked(next);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isLiked}
      className={`${styles.heartBtn} ${isLiked ? styles.heartBtnActive : ''} ${className || ''}`}
      title={isLiked ? `Liked ${title} — tap to unlike` : `Love ${title}`}
    >
      <Heart className={styles.heartIcon} />
      <span>{isLiked ? likedLabel : label}</span>
    </button>
  );
};

