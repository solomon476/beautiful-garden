import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, Gift, Check, Award, Flame, Heart, Send, Copy, RotateCcw, CheckCheck } from 'lucide-react';
import { giftContent, type PerkOption } from '../data/giftContent';
import { getActiveChapter, type GardenChapter } from '../data/chapters';
import { soundEngine } from '../utils/audio';
import { MoonlitPassWallet } from './moonlit/MoonlitPassWallet';
import styles from './HiddenSurpriseSection.module.css';

interface HiddenSurpriseSectionProps {
  chapter?: GardenChapter;
}

export const HiddenSurpriseSection: React.FC<HiddenSurpriseSectionProps> = ({
  chapter = getActiveChapter(),
}) => {
  const surprise = {
    ...giftContent.surprise,
    ...chapter.surpriseOverride,
    perkOptions: chapter.surpriseOverride?.perkOptions || giftContent.surprise.perkOptions,
  };
  const [isRevealed, setIsRevealed] = useState<boolean>(false);
  const [selectedPerkId, setSelectedPerkId] = useState<string>(surprise.perkOptions[0]?.id || 'food-run');
  const [customNote, setCustomNote] = useState<string>('');
  const [redeemedPerk, setRedeemedPerk] = useState<{
    perk: PerkOption;
    date: string;
    certificateId: string;
    note: string;
  } | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  if (chapter.accentTheme === 'moonlit-shoreline') {
    return <MoonlitPassWallet chapter={chapter} />;
  }

  const handleReveal = () => {
    soundEngine.playSparkle();

    // Confetti celebration
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.7 },
      colors: ['#fbbf24', '#f472b6', '#f59e0b', '#ffffff'],
    });

    setIsRevealed(true);
  };

  const handleSelectPerk = (id: string) => {
    soundEngine.playChime(587.33, 1.0, 0.1);
    setSelectedPerkId(id);
  };

  const handleRedeem = () => {
    const chosenPerk = surprise.perkOptions.find((p) => p.id === selectedPerkId) || surprise.perkOptions[0];
    
    soundEngine.playHarpStrum();

    confetti({
      particleCount: 100,
      spread: 80,
      origin: { y: 0.6 },
      colors: ['#fbbf24', '#f59e0b', '#10b981', '#ffffff', '#f472b6'],
    });

    const now = new Date();
    const formattedDate = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const certId = `VIP-${Math.floor(1000 + Math.random() * 9000)}-${chosenPerk.id.toUpperCase().slice(0, 4)}`;

    setRedeemedPerk({
      perk: chosenPerk,
      date: formattedDate,
      certificateId: certId,
      note: customNote,
    });
  };

  const handleResetRedemption = () => {
    setRedeemedPerk(null);
  };

  const generateClaimText = () => {
    if (!redeemedPerk) return '';
    return `Hey Solomon! 🌷 Just redeemed my "Noella Gets Her Way" VIP Pass!\n\n👑 Perk: ${redeemedPerk.perk.title}\n💬 Details: ${redeemedPerk.perk.description}\n${redeemedPerk.note ? `📝 Note: "${redeemedPerk.note}"\n` : ''}🎟️ Verification Code: ${surprise.couponCode} (${redeemedPerk.certificateId})\n📅 Date: ${redeemedPerk.date}\n\nTime to honor your promise! 😄✨`;
  };

  const handleCopyClaim = () => {
    const text = generateClaimText();
    navigator.clipboard.writeText(text);
    setCopied(true);
    soundEngine.playSparkle();
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShareWhatsApp = () => {
    const text = generateClaimText();
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  return (
    <section id="surprise" className={styles.section}>
      {/* Teaser state before unlocking */}
      {!isRevealed ? (
        <div className={styles.teaserCard}>
          {/* Subtle glowing ambient halo */}
          <div className={styles.teaserGlow} />

          {/* Mystery Pulsing Firefly Beacon */}
          <div className={styles.beaconWrap}>
            <button
              type="button"
              onClick={handleReveal}
              className={`${styles.beaconBtn} flower-pulse`}
              aria-label="Unlock hidden surprise"
            >
              <div className={styles.beaconInner}>
                <Gift className="w-8 h-8 text-amber-300 animate-pulse" />
              </div>
            </button>
            <span className={styles.beaconPingDot}>
              <span className={styles.beaconPingRing} />
              <span className={styles.beaconPingCore} />
            </span>
          </div>

          <h3 className={styles.teaserTitle}>
            A Secret Along the Pathway...
          </h3>
          <p className={styles.teaserSubtitle}>
            There’s something glowing between the garden leaves. Tap the golden beacon to discover what is hidden.
          </p>

          <button
            type="button"
            onClick={handleReveal}
            className={styles.teaserCtaBtn}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Open Secret Surprise</span>
          </button>
        </div>
      ) : (
        /* The Golden Perk Card Revealed */
        <div className="animate-scale-up">
          <div className={styles.goldenCard}>
            {/* Header / Seal */}
            <div className={styles.cardHeader}>
              <div className={styles.cardBadgePill}>
                <Award className="w-4 h-4 shrink-0" />
                <span>{surprise.badge}</span>
              </div>
              <span className={styles.serialBadge}>
                NO. 0001-VIP
              </span>
            </div>

            {/* Title */}
            <div className={styles.heroBlock}>
              <h3 className={styles.heroTitle}>
                {surprise.title}
              </h3>
              <p className={styles.heroSubtitle}>
                {surprise.subtitle}
              </p>
            </div>

            {!redeemedPerk ? (
              /* Step 1: Select which perk to redeem */
              <div>
                <div className={styles.pickerPanel}>
                  <div className={styles.pickerHeader}>
                    <span className={styles.pickerHeading}>
                      <Flame className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Choose Your Perk</span>
                    </span>
                    <span className={styles.pickerHint}>
                      Tap to select
                    </span>
                  </div>

                  <div className={styles.perkList}>
                    {surprise.perkOptions.map((perk) => {
                      const isSelected = selectedPerkId === perk.id;
                      return (
                        <div
                          key={perk.id}
                          onClick={() => handleSelectPerk(perk.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectPerk(perk.id);
                            }
                          }}
                          className={`${styles.perkCard} ${isSelected ? styles.perkCardSelected : ''}`}
                          role="radio"
                          aria-checked={isSelected}
                          tabIndex={0}
                        >
                          <div className={styles.perkEmojiTile} aria-hidden="true">
                            {perk.emoji}
                          </div>

                          <div className={styles.perkContent}>
                            <div className={styles.perkMetaRow}>
                              <span className={styles.perkCategoryPill}>
                                {perk.category}
                              </span>
                              <div
                                className={`${styles.perkRadio} ${
                                  isSelected ? styles.perkRadioSelected : ''
                                }`}
                              >
                                {isSelected && <Check className="w-3.5 h-3.5" />}
                              </div>
                            </div>
                            <h5 className={styles.perkTitle}>
                              {perk.title}
                            </h5>
                            <p className={styles.perkDesc}>
                              {perk.description}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Optional Custom Note */}
                  <div className={styles.noteSection}>
                    <label className={styles.noteLabel}>
                      Add a Note or Details (Optional):
                    </label>
                    <input
                      type="text"
                      value={customNote}
                      onChange={(e) => setCustomNote(e.target.value)}
                      placeholder="e.g., Boba run, tacos, or Saturday hangout!"
                      className={styles.noteInput}
                    />
                  </div>
                </div>

                {/* Voucher Footer & Redeem Button */}
                <div className={styles.voucherFooter}>
                  <div className={styles.codeBlock}>
                    <div className={styles.codeCaption}>
                      Verification Code:
                    </div>
                    <div className={styles.codeValue}>
                      {surprise.couponCode}
                    </div>
                    <div className={styles.codeValidity}>
                      {surprise.validity}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRedeem}
                    className={styles.redeemBtn}
                  >
                    <Heart className="w-4 h-4 fill-amber-300 text-amber-300" />
                    <span>Redeem Selected Perk</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Step 2: Live Redeemed Voucher & Direct Share */
              <div className="animate-scale-up">
                <div className={styles.redeemedBox}>
                  <div className={styles.redeemedIconCircle}>
                    <CheckCheck className="w-6 h-6" />
                  </div>
                  <span className={styles.redeemedKicker}>
                    Officially Redeemed & Authenticated
                  </span>
                  <h4 className={styles.redeemedTitle}>
                    {redeemedPerk.perk.emoji} {redeemedPerk.perk.title}
                  </h4>
                  <p className={styles.redeemedDesc}>
                    {redeemedPerk.perk.description}
                  </p>

                  {redeemedPerk.note && (
                    <div className={styles.redeemedNote}>
                      "{redeemedPerk.note}"
                    </div>
                  )}

                  <div className={styles.certMeta}>
                    <span>
                      <strong>Cert ID:</strong> {redeemedPerk.certificateId}
                    </span>
                    <span>•</span>
                    <span>
                      <strong>Redeemed:</strong> {redeemedPerk.date}
                    </span>
                  </div>
                </div>

                {/* Actions: WhatsApp Share + Copy + Reset */}
                <div className={styles.actionsRow}>
                  <button
                    type="button"
                    onClick={handleShareWhatsApp}
                    className={styles.whatsappBtn}
                  >
                    <Send className="w-4 h-4" />
                    <span>Claim with Solomon on WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyClaim}
                    className={styles.copyBtn}
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span>Claim Note Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy Voucher Text</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleResetRedemption}
                    className={styles.resetBtn}
                    title="Change perk or redeem another"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Choose Another</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
