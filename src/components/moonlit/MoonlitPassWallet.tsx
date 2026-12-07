import React, { useState, useEffect } from 'react';
import { CheckCircle2, Copy, Gift, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { GardenChapter } from '../../data/chapters';
import { giftContent, type PerkOption } from '../../data/giftContent';
import { chapter2ActivityService } from '../../services/chapter2ActivityService';
import type { Chapter2PassClaim } from '../../utils/chapter2Helpers';
import { authService } from '../../services/authService';
import { soundEngine } from '../../utils/audio';
import styles from './ShorelineInteractive.module.css';

interface MoonlitPassWalletProps {
  chapter: GardenChapter;
}

export const MoonlitPassWallet: React.FC<MoonlitPassWalletProps> = ({ chapter }) => {
  const surprise = {
    ...giftContent.surprise,
    ...chapter.surpriseOverride,
    perkOptions: chapter.surpriseOverride?.perkOptions || giftContent.surprise.perkOptions,
  };
  const [claims, setClaims] = useState<Record<string, Chapter2PassClaim>>(() =>
    chapter2ActivityService.getCachedPassClaims()
  );
  const [notesByPass, setNotesByPass] = useState<Record<string, string>>({});
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [authedUser, setAuthedUser] = useState(() => authService.getAuthenticatedUser());

  useEffect(() => {
    const refresh = () => setClaims(chapter2ActivityService.getCachedPassClaims());
    const unsub = chapter2ActivityService.subscribe(refresh);
    const unsubAuth = authService.subscribeUser(() =>
      setAuthedUser(authService.getAuthenticatedUser())
    );
    const stopRealtime = chapter2ActivityService.initRealtime();
    void chapter2ActivityService.syncFromCloud();
    return () => {
      unsub();
      unsubAuth();
      stopRealtime();
    };
  }, []);

  const handleClaim = async (perk: PerkOption) => {
    if (claimingId) return;
    setClaimingId(perk.id);
    try {
      await chapter2ActivityService.claimPass({
        passId: perk.id,
        perkTitle: perk.title,
        perkDescription: perk.description,
        note: notesByPass[perk.id],
      });
      soundEngine.playHarpStrum();
      confetti({
        particleCount: 85,
        spread: 80,
        origin: { y: 0.65 },
        colors: ['#fbbf24', '#7dd3fc', '#fda4af', '#ffffff'],
      });
    } finally {
      setClaimingId(null);
    }
  };

  const handleCopyFallback = (perk: PerkOption, claim?: Chapter2PassClaim) => {
    const noteLine = claim?.note || notesByPass[perk.id];
    const msg = `Hey Solomon! 🌙 Claiming my Chapter 2 "${perk.title}" Pass!\n${perk.description}${noteLine ? `\n📝 Note: "${noteLine}"` : ''}\n🎟️ Code: ${surprise.couponCode || 'CHAPTER-2-PASS'}`;
    void navigator.clipboard.writeText(msg);
    setCopiedId(perk.id);
    soundEngine.playSparkle();
    window.setTimeout(() => setCopiedId((cur) => (cur === perk.id ? null : cur)), 2200);
  };

  const isSolomonOwner = authedUser?.username === 'solomon';

  return (
    <section id="surprise" className={styles.wrap}>
      <div className={styles.sectionHeader}>
        <span className={styles.badge}>
          <Gift className="w-3.5 h-3.5" />
          <span>{surprise.badge || 'Chapter 2 Passes'}</span>
        </span>
        <h2 className={styles.heading}>{surprise.title || 'Link-Up Passes ✨'}</h2>
        <p className={styles.sub}>
          Claiming a pass here syncs straight to Supabase and pings Solomon’s bell automatically ✨
        </p>
      </div>

      <div className={styles.passGrid}>
        {surprise.perkOptions.map((perk) => {
          const claim = claims[perk.id];
          const isClaimed = Boolean(claim);
          const isFulfilled = claim?.status === 'fulfilled';

          return (
            <div
              key={perk.id}
              className={`${styles.passCard} ${isClaimed ? styles.passCardClaimed : ''}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-2xl">{perk.emoji}</span>
                  <span className="text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-900/80 border border-sky-300/30 text-sky-200">
                    {perk.category}
                  </span>
                </div>
                <h3 className="font-serif text-lg font-bold text-white">{perk.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed mt-1">{perk.description}</p>
              </div>

              {isClaimed && claim ? (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>
                      {isFulfilled
                        ? 'Fulfilled ✨'
                        : `Claimed by ${claim.claimedByName} — Pending ✓`}
                    </span>
                  </div>
                  {claim.note && (
                    <p className="text-xs italic text-slate-200 bg-white/[0.04] rounded-lg px-2.5 py-1.5">
                      “{claim.note}”
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {isSolomonOwner && !isFulfilled && (
                      <button
                        type="button"
                        onClick={() => void chapter2ActivityService.markPassFulfilled(perk.id)}
                        className={styles.primaryAmberBtn}
                      >
                        <span>Mark Fulfilled ✓</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyFallback(perk, claim)}
                      className={styles.secondarySkyBtn}
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedId === perk.id ? 'Copied ✓' : 'Copy Note'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 pt-2 border-t border-white/10">
                  <input
                    type="text"
                    value={notesByPass[perk.id] ?? ''}
                    onChange={(e) =>
                      setNotesByPass((prev) => ({ ...prev, [perk.id]: e.target.value }))
                    }
                    placeholder="Optional quick request..."
                    className={styles.inlineInput}
                    style={{ width: '100%' }}
                  />
                  <button
                    type="button"
                    disabled={claimingId === perk.id}
                    onClick={() => void handleClaim(perk)}
                    className={styles.primaryAmberBtn}
                    style={{ width: '100%' }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{claimingId === perk.id ? 'Claiming...' : 'Claim This Pass ✨'}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

