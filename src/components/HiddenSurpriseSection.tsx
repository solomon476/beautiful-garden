import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, Gift, Check, Award, Flame, Heart, Send, Copy, RotateCcw, CheckCheck } from 'lucide-react';
import { giftContent } from '../data/giftContent';
import { getActiveChapter, type GardenChapter } from '../data/chapters';
import { chapterStateService } from '../services/chapterStateService';
import { soundEngine } from '../utils/audio';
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
  const isShoreline = chapter.accentTheme === 'shoreline';
  const [uiState, setUiState] = useState(() => chapterStateService.getState());
  const [customNoteByChapter, setCustomNoteByChapter] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    return chapterStateService.subscribe(() => {
      setUiState(chapterStateService.getState());
    });
  }, []);

  const isRevealed = Boolean(uiState.revealedSurpriseByChapter[chapter.id]);
  const selectedPerkId =
    uiState.selectedPerkByChapter[chapter.id] || surprise.perkOptions[0]?.id || 'food-run';
  const customNote = customNoteByChapter[chapter.id] || '';
  const redeemedRecord = uiState.redeemedPerkByChapter[chapter.id] || null;
  const redeemedPerk = redeemedRecord
    ? {
        perk:
          surprise.perkOptions.find((p) => p.id === redeemedRecord.perkId) || {
            id: redeemedRecord.perkId,
            title: redeemedRecord.title,
            description: redeemedRecord.description,
            emoji: redeemedRecord.emoji,
            category: redeemedRecord.category,
          },
        date: redeemedRecord.date,
        certificateId: redeemedRecord.certificateId,
        note: redeemedRecord.note,
      }
    : null;

  const setCustomNote = (value: string) => {
    setCustomNoteByChapter((prev) => ({ ...prev, [chapter.id]: value }));
  };

  const handleReveal = () => {
    soundEngine.playSparkle();

    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.7 },
      colors: isShoreline
        ? ['#7dd3fc', '#bae6fd', '#fde68a', '#ffffff']
        : ['#fbbf24', '#f472b6', '#f59e0b', '#ffffff'],
    });

    chapterStateService.setSurpriseRevealed(chapter.id, true);
  };

  const handleSelectPerk = (id: string) => {
    soundEngine.playChime(587.33, 1.0, 0.1);
    chapterStateService.setSelectedPerk(chapter.id, id);
  };

  const handleRedeem = () => {
    const chosenPerk = surprise.perkOptions.find((p) => p.id === selectedPerkId) || surprise.perkOptions[0];
    if (!chosenPerk) return;

    soundEngine.playHarpStrum();

    confetti({
      particleCount: 100,
      spread: 80,
      origin: { y: 0.6 },
      colors: isShoreline
        ? ['#38bdf8', '#7dd3fc', '#fde68a', '#ffffff']
        : ['#fbbf24', '#f59e0b', '#10b981', '#ffffff', '#f472b6'],
    });

    const now = new Date();
    const formattedDate = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const certId = `CH${chapter.chapterNumber}-${Math.floor(1000 + Math.random() * 9000)}-${chosenPerk.id.toUpperCase().slice(0, 4)}`;

    chapterStateService.setRedeemedPerk(chapter.id, {
      perkId: chosenPerk.id,
      title: chosenPerk.title,
      description: chosenPerk.description,
      emoji: chosenPerk.emoji,
      category: chosenPerk.category,
      date: formattedDate,
      certificateId: certId,
      note: customNote,
    });
  };

  const handleResetRedemption = () => {
    chapterStateService.setRedeemedPerk(chapter.id, null);
  };

  const generateClaimText = () => {
    if (!redeemedPerk) return '';
    const intro = surprise.claimIntro || `Hey ${giftContent.senderName}! Just redeemed a pass from ${chapter.shortLabel}:`;
    const outro = surprise.claimOutro || 'Saved in our Garden.';
    return `${intro}\n\n👑 Perk: ${redeemedPerk.perk.title}\n💬 Details: ${redeemedPerk.perk.description}\n${redeemedPerk.note ? `📝 Note: "${redeemedPerk.note}"\n` : ''}🎟️ Code: ${surprise.couponCode} (${redeemedPerk.certificateId})\n📅 Date: ${redeemedPerk.date}\n\n${outro}`;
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
    <section
      id="surprise"
      className={`${styles.section} ${isShoreline ? styles.shorelineTheme : ''}`}
    >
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
                <Gift
                  className={`w-8 h-8 ${isShoreline ? 'text-sky-300' : 'text-amber-300'} animate-pulse`}
                />
              </div>
            </button>
            <span className={styles.beaconPingDot}>
              <span className={styles.beaconPingRing} />
              <span className={styles.beaconPingCore} />
            </span>
          </div>

          <h3 className={styles.teaserTitle}>
            {isShoreline ? 'A Lantern by the Shoreline...' : 'A Secret Along the Pathway...'}
          </h3>
          <p className={styles.teaserSubtitle}>
            {isShoreline
              ? 'There is a quiet Shoreline Pass resting by the tide. Tap the glowing lantern to open it whenever you feel like it.'
              : 'There’s something glowing between the garden leaves. Tap the golden beacon to discover what is hidden.'}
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
                {surprise.serialBadge || `CH0${chapter.chapterNumber}-PASS`}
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
                      placeholder={
                        surprise.pickerNotePlaceholder || 'Add a short note or time idea (optional)'
                      }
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
                    <span>{surprise.shareCtaLabel || `Share with ${giftContent.senderName}`}</span>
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
