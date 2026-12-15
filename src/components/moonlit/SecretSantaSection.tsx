import React, { useState, useEffect } from 'react';
import {
  Gift,
  Heart,
  Lock,
  Music2,
  Send,
  Sparkles,
  Check,
  Plus,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { secretSantaService } from '../../services/secretSantaService';
import { authService } from '../../services/authService';
import { soundEngine } from '../../utils/audio';
import {
  SECRET_SANTA_CATEGORIES,
  isSecretSantaGiftOpenable,
  type SecretSantaCategory,
  type SecretSantaGift,
  type SecretSantaRevealMode,
  type SecretSantaWishlist,
} from '../../utils/secretSantaHelpers';
import styles from './SecretSantaSection.module.css';

const QUICK_WISH_IDEAS = [
  '2–3 songs that fit our vibe 🎶',
  'An honest note for late nights 💌',
  'A promise for our next outing 🌇',
  'Something funny from Dec 12 😂',
];

const REACTION_EMOJIS = ['❤️', '🥹', '🔥', '✨'];

function getSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

export const SecretSantaSection: React.FC = () => {
  const [gifts, setGifts] = useState<SecretSantaGift[]>(() =>
    secretSantaService.getCachedGifts()
  );
  const [wishlists, setWishlists] = useState<SecretSantaWishlist[]>(() =>
    secretSantaService.getCachedWishlists()
  );
  const [authedUser, setAuthedUser] = useState(() => authService.getAuthenticatedUser());

  // Wishlist drafting
  const [editingWish, setEditingWish] = useState(false);
  const [wishInput, setWishInput] = useState('');
  const [savingWish, setSavingWish] = useState(false);

  // Gift composer state
  const [showComposer, setShowComposer] = useState(true);
  const [category, setCategory] = useState<SecretSantaCategory>('letter');
  const [title, setTitle] = useState('');
  const [clue, setClue] = useState('');
  const [message, setMessage] = useState('');
  const [trackLink, setTrackLink] = useState('');
  const [revealMode, setRevealMode] = useState<SecretSantaRevealMode>('anytime');
  const [isSendingGift, setIsSendingGift] = useState(false);
  const [giftError, setGiftError] = useState<string | null>(null);
  const [sentToast, setSentToast] = useState(false);

  // Thank-you reactions per gift ID
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyGiftId, setBusyGiftId] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      setGifts(secretSantaService.getCachedGifts());
      setWishlists(secretSantaService.getCachedWishlists());
    };
    const unsubSanta = secretSantaService.subscribe(refresh);
    const unsubAuth = authService.subscribeUser(() =>
      setAuthedUser(authService.getAuthenticatedUser())
    );
    const stopRealtime = secretSantaService.initRealtime();
    void secretSantaService.syncFromCloud();
    return () => {
      unsubSanta();
      unsubAuth();
      stopRealtime();
    };
  }, []);

  const solomonWish = wishlists.find((w) => w.userId === 'user-solomon-uuid');
  const noellaWish = wishlists.find((w) => w.userId === 'user-noella-uuid');

  const handleOpenWishEditor = () => {
    if (!authedUser) return;
    const mine = authedUser.username === 'solomon' ? solomonWish : noellaWish;
    setWishInput((mine?.hints || []).join('\n'));
    setEditingWish((prev) => !prev);
  };

  const handleAppendQuickHint = (hint: string) => {
    soundEngine.playSparkle();
    setWishInput((prev) => {
      const existing = prev
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (existing.includes(hint) || existing.length >= 5) return prev;
      return [...existing, hint].join('\n');
    });
  };

  const handleSaveWishlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authedUser || savingWish) return;
    setSavingWish(true);
    try {
      const lines = wishInput
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      await secretSantaService.saveWishlist(lines);
      soundEngine.playChime(659.25, 0.9, 0.08);
      setEditingWish(false);
    } finally {
      setSavingWish(false);
    }
  };

  const handleSendGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authedUser || isSendingGift) return;
    setGiftError(null);
    setIsSendingGift(true);
    try {
      await secretSantaService.sendGift({
        category,
        title,
        clue,
        message,
        trackLink,
        revealMode,
      });
      soundEngine.playHarpStrum();
      confetti({
        particleCount: 70,
        spread: 75,
        origin: { y: 0.7 },
        colors: ['#e11d48', '#fbbf24', '#34d399', '#ffffff'],
      });
      setTitle('');
      setClue('');
      setMessage('');
      setTrackLink('');
      setSentToast(true);
      window.setTimeout(() => setSentToast(false), 3200);
    } catch (err: any) {
      setGiftError(err?.message || 'Could not wrap Secret Santa gift.');
    } finally {
      setIsSendingGift(false);
    }
  };

  const handleUnwrap = async (gift: SecretSantaGift) => {
    if (busyGiftId) return;
    setBusyGiftId(gift.id);
    try {
      await secretSantaService.unwrapGift(gift.id);
      soundEngine.playHarpStrum();
      confetti({
        particleCount: 110,
        spread: 90,
        origin: { y: 0.6 },
        colors: ['#e11d48', '#fbbf24', '#34d399', '#7dd3fc', '#ffffff'],
      });
    } finally {
      setBusyGiftId(null);
    }
  };

  const handleReact = async (giftId: string, emoji: string) => {
    if (busyGiftId) return;
    setBusyGiftId(giftId);
    try {
      await secretSantaService.reactToGift(giftId, emoji, replyDrafts[giftId]);
      soundEngine.playSparkle();
      setReplyDrafts((prev) => ({ ...prev, [giftId]: '' }));
    } finally {
      setBusyGiftId(null);
    }
  };

  const selectedCategoryMeta =
    SECRET_SANTA_CATEGORIES.find((c) => c.id === category) || SECRET_SANTA_CATEGORIES[0];

  const myUsername = authedUser?.username === 'solomon' ? 'solomon' : authedUser?.username === 'noella' ? 'noella' : null;
  const partnerLabel = myUsername === 'solomon' ? 'Noella' : 'Solomon';

  return (
    <section id="secret-santa" className={styles.santaWrap}>
      <div className={styles.santaShell}>
        <div className={styles.santaHeader}>
          <span className={styles.santaBadge}>
            <Gift className="w-3.5 h-3.5" />
            <span>Midnight Secret Santa • Shared In App</span>
          </span>
          <h2 className={styles.santaTitle}>Our Secret Santa Vault 🎅✨</h2>
          <p className={styles.santaSub}>
            Even when we can’t meet in person before Christmas, trade wish-list hints and wrap digital keepsakes right here for each other.
          </p>
        </div>

        {/* 1. Cozy Two-Way Wishlist Hints */}
        <div className={styles.twoCols}>
          {[
            { key: 'noella' as const, label: 'Noella ✨ Wishlist Hints', entry: noellaWish },
            { key: 'solomon' as const, label: 'Solomon 🌿 Wishlist Hints', entry: solomonWish },
          ].map((col) => {
            const isMine = myUsername === col.key;
            return (
              <div key={col.key} className={styles.wishCard}>
                <div className={styles.wishHeader}>
                  <span>{col.label}</span>
                  {isMine && (
                    <button
                      type="button"
                      onClick={handleOpenWishEditor}
                      className="text-[11px] font-semibold text-sky-200 hover:text-white underline cursor-pointer"
                    >
                      {editingWish ? 'Close' : col.entry?.hints?.length ? 'Edit Hints' : '+ Add Hints'}
                    </button>
                  )}
                </div>

                {col.entry && col.entry.hints.length > 0 ? (
                  <div className={styles.wishList}>
                    {col.entry.hints.map((hint, idx) => (
                      <div key={idx} className={styles.wishItem}>
                        🎄 {hint}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs italic text-slate-300/80">
                    {isMine
                      ? 'Drop 1–3 simple hints so your Secret Santa knows what makes you smile.'
                      : 'Waiting for wishlist hints...'}
                  </p>
                )}

                {isMine && editingWish && (
                  <form onSubmit={handleSaveWishlist} className="mt-3 space-y-2.5">
                    <div className={styles.chipPicker}>
                      {QUICK_WISH_IDEAS.map((idea) => (
                        <button
                          key={idea}
                          type="button"
                          onClick={() => handleAppendQuickHint(idea)}
                          className={styles.chipBtn}
                        >
                          <Plus className="w-3 h-3" />
                          <span>{idea}</span>
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={wishInput}
                      onChange={(e) => setWishInput(e.target.value)}
                      rows={3}
                      placeholder="One hint per line (up to 5 lines)..."
                      className={styles.field}
                    />
                    <button
                      type="submit"
                      disabled={savingWish}
                      className={styles.santaBtnSecondary}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{savingWish ? 'Saving...' : 'Save Wishlist Hints'}</span>
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>

        {/* 2. Wrapped & Unwrapped Secret Santa Gift Boxes */}
        {gifts.length > 0 && (
          <div className={styles.giftGrid}>
            {gifts.map((gift) => {
              const catMeta =
                SECRET_SANTA_CATEGORIES.find((c) => c.id === gift.category) ||
                SECRET_SANTA_CATEGORIES[0];
              const isRecipient = Boolean(myUsername && gift.recipientUsername === myUsername);
              const isCreator = Boolean(authedUser && gift.senderId === authedUser.id);
              const isUnwrapped = Boolean(gift.unwrappedAt);
              const openableNow = isSecretSantaGiftOpenable(gift);
              const canSeeContents = isUnwrapped || isCreator;
              const safeUrl = getSafeExternalUrl(gift.trackLink);

              if (!canSeeContents) {
                return (
                  <div key={gift.id} className={styles.giftBoxWrapped}>
                    <div className={styles.giftRibbon}>
                      <Gift className="w-3.5 h-3.5" />
                      <span>
                        Sealed For {gift.recipientUsername === 'noella' ? 'Noella ✨' : 'Solomon 🌿'}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-serif text-xl font-bold text-white flex items-center gap-2">
                        <span>{catMeta.emoji}</span>
                        <span>{gift.title}</span>
                      </h3>
                      <p className="text-xs text-rose-100/90 mt-1 italic">
                        Clue: “{gift.clue}”
                      </p>
                      <p className="text-[11px] text-slate-300/80 mt-2">
                        Wrapped cleanly by {gift.senderName}
                      </p>
                    </div>

                    {isRecipient ? (
                      openableNow ? (
                        <button
                          type="button"
                          disabled={busyGiftId === gift.id}
                          onClick={() => void handleUnwrap(gift)}
                          className={styles.santaBtnPrimary}
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>
                            {busyGiftId === gift.id ? 'Unwrapping...' : 'Tap to Unwrap Gift 🎁'}
                          </span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/75 border border-rose-300/35 text-xs text-rose-200">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>Held until Christmas Day (Dec 25) 🎄</span>
                        </div>
                      )
                    ) : (
                      <p className="text-xs text-amber-200/85">
                        Sign in inside Our Garden to unwrap your Secret Santa box 🔐
                      </p>
                    )}
                  </div>
                );
              }

              return (
                <div key={gift.id} className={styles.giftBoxUnwrapped}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200">
                      <span>{catMeta.emoji}</span>
                      <span>{catMeta.label}</span>
                    </span>
                    <span className="text-[11px] text-emerald-300 font-semibold">
                      {isUnwrapped ? 'Unwrapped ✨' : 'Wrapped & Ready 🎁'}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-serif text-lg font-bold text-white">{gift.title}</h3>
                    <p className="text-[11px] text-slate-300/80">
                      From {gift.senderName} → {gift.recipientUsername === 'noella' ? 'Noella ✨' : 'Solomon 🌿'}
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 text-sm text-slate-100 leading-relaxed whitespace-pre-line">
                    {gift.message}
                  </div>

                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.santaBtnSecondary}
                    >
                      <Music2 className="w-3.5 h-3.5" />
                      <span>Open Attached Song / Link 🎶</span>
                    </a>
                  )}

                  {gift.reactionEmoji && (
                    <div className="rounded-xl bg-rose-500/10 border border-rose-300/25 px-3 py-2 text-xs text-rose-100">
                      <span>Reaction: {gift.reactionEmoji}</span>
                      {gift.thankYouNote && (
                        <span className="italic"> — “{gift.thankYouNote}”</span>
                      )}
                    </div>
                  )}

                  {isRecipient && isUnwrapped && (
                    <div className="space-y-2 pt-1 border-t border-white/10">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {REACTION_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            disabled={busyGiftId === gift.id}
                            onClick={() => void handleReact(gift.id, emoji)}
                            className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-sm cursor-pointer transition-transform active:scale-95"
                            title={`React ${emoji}`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={replyDrafts[gift.id] ?? ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [gift.id]: e.target.value }))
                        }
                        placeholder="Add a quick thank-you note then tap ❤️..."
                        className={styles.field}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 3. Wrap a New Secret Santa Gift Composer */}
        <div className={styles.composerCard}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="font-serif text-lg font-bold text-white flex items-center gap-2">
                <Heart className="w-4 h-4 text-rose-400" />
                <span>
                  {authedUser
                    ? `Wrap a Secret Santa Box for ${partnerLabel} 🎁`
                    : 'Wrap a Secret Santa Surprise 🎁'}
                </span>
              </h3>
              <p className="text-xs text-slate-300/80 mt-0.5">
                Zero cost, synced straight from your laptop or phone — sealed till they unwrap it.
              </p>
            </div>
            {authedUser && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  setShowComposer((prev) => !prev);
                }}
                className={styles.santaBtnSecondary}
              >
                <span>{showComposer ? 'Minimize' : 'Wrap a Gift 🎁'}</span>
              </button>
            )}
          </div>

          {!authedUser ? (
            <p className="text-xs text-amber-200/85 mt-3">
              Sign in inside Our Garden (Solomon or Noella) to drop wishlist hints or wrap a Secret Santa box.
            </p>
          ) : (
            showComposer && (
              <form onSubmit={handleSendGift} className="mt-4 space-y-3">
                <div className={styles.chipPicker}>
                  {SECRET_SANTA_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playSparkle();
                        setCategory(cat.id);
                      }}
                      className={`${styles.chipBtn} ${
                        category === cat.id ? styles.chipBtnActive : ''
                      }`}
                    >
                      <span>{cat.emoji}</span>
                      <span>{cat.label}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={`Gift title (e.g. "${selectedCategoryMeta.label}")`}
                    className={styles.field}
                  />
                  <input
                    type="text"
                    value={clue}
                    onChange={(e) => setClue(e.target.value)}
                    placeholder="Teaser clue shown before unwrapping..."
                    className={styles.field}
                  />
                </div>

                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={4}
                  placeholder={selectedCategoryMeta.placeholder}
                  className={styles.field}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <input
                    type="url"
                    value={trackLink}
                    onChange={(e) => setTrackLink(e.target.value)}
                    placeholder="Optional Spotify / song / video link..."
                    className={styles.field}
                  />
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setRevealMode('anytime')}
                      className={`${styles.chipBtn} ${
                        revealMode === 'anytime' ? styles.chipBtnActive : ''
                      }`}
                    >
                      <span>✨ Unwrap Anytime</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRevealMode('christmas')}
                      className={`${styles.chipBtn} ${
                        revealMode === 'christmas' ? styles.chipBtnActive : ''
                      }`}
                    >
                      <span>🎄 Hold Till Dec 25</span>
                    </button>
                  </div>
                </div>

                {giftError && <p className="text-xs text-rose-300">{giftError}</p>}
                {sentToast && (
                  <p className="text-xs text-emerald-300 font-semibold">
                    Secret Santa box wrapped & synced to {partnerLabel} ✨
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSendingGift || !message.trim()}
                  className={styles.santaBtnPrimary}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingGift ? 'Wrapping...' : `Wrap & Send to ${partnerLabel} 🎁`}</span>
                </button>
              </form>
            )
          )}
        </div>
      </div>
    </section>
  );
};

