import React, { useState, useEffect } from 'react';
import {
  Mail,
  Heart,
  Sparkles,
  Download,
  ArrowUp,
  Check,
  PenLine,
  RotateCcw,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { giftContent } from '../data/giftContent';
import { soundEngine } from '../utils/audio';
import {
  subscribePwaState,
  getPwaStateSnapshot,
  promptNativeInstall,
  type PwaStateSnapshot,
} from '../utils/pwaSetup';
import styles from './FinalLetterSection.module.css';

interface FinalLetterSectionProps {
  onScrollToTop: () => void;
  onWriteBack?: () => void;
}

const EnvelopeFoldSvg: React.FC = () => (
  <svg
    viewBox="0 0 400 300"
    preserveAspectRatio="none"
    className={styles.envelopeFoldBorder}
    aria-hidden="true"
  >
    <path
      d="M0 0 L200 162 L400 0"
      fill="none"
      stroke="rgba(251,191,36,0.45)"
      strokeWidth="1.2"
    />
    <path
      d="M0 300 L165 135 M400 300 L235 135"
      fill="none"
      stroke="rgba(244,114,182,0.32)"
      strokeWidth="1"
    />
  </svg>
);

const RoseSprigSvg: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 52C14 34 26 20 50 14"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
    <path
      d="M22 38C18 32 19 26 26 25C28 31 27 36 22 38Z"
      fill="currentColor"
      opacity="0.35"
    />
    <path
      d="M34 27C37 21 44 19 49 23C45 28 39 30 34 27Z"
      fill="currentColor"
      opacity="0.35"
    />
    <circle cx="51" cy="14" r="2.5" fill="currentColor" opacity="0.85" />
  </svg>
);

const BotanicalHeaderCrest: React.FC = () => (
  <div className="inline-flex items-center justify-center gap-2.5 text-rose-800/80" aria-hidden="true">
    <span
      style={{
        display: 'inline-block',
        width: '2.2rem',
        height: '1px',
        background: 'linear-gradient(90deg, transparent, rgba(159, 18, 57, 0.45))',
      }}
    />
    <Heart className="w-3.5 h-3.5 fill-rose-600/85 text-rose-700" />
    <span
      style={{
        display: 'inline-block',
        width: '2.2rem',
        height: '1px',
        background: 'linear-gradient(90deg, rgba(159, 18, 57, 0.45), transparent)',
      }}
    />
  </div>
);

export const FinalLetterSection: React.FC<FinalLetterSectionProps> = ({
  onScrollToTop,
  onWriteBack,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [pwaState, setPwaState] = useState<PwaStateSnapshot>(() => getPwaStateSnapshot());
  const [showInstallHint, setShowInstallHint] = useState<boolean>(false);

  useEffect(() => {
    return subscribePwaState(setPwaState);
  }, []);

  const handleOpenLetter = () => {
    soundEngine.playHarpStrum();
    confetti({
      particleCount: 55,
      spread: 65,
      origin: { y: 0.7 },
      colors: ['#fda4af', '#f472b6', '#ffffff', '#fde047'],
    });
    setIsOpen(true);
  };

  const handleInstallApp = async () => {
    const res = await promptNativeInstall();
    if (res === 'unavailable') {
      setShowInstallHint((prev) => !prev);
    }
  };

  return (
    <section id="letter" className={styles.section}>
      {/* Section Header */}
      <div className={styles.header}>
        <div className={styles.topBadge}>
          <Mail className="w-3.5 h-3.5" />
          <span>A Dedicated Birthday Keepsake</span>
        </div>
        <h2 className={styles.title}>The Keepsake Letter</h2>
        <p className={styles.subtitle}>
          A personal note written from Solomon’s birthday journal, sealed for you.
        </p>
      </div>

      {/* Envelope / Sealed State */}
      {!isOpen ? (
        <div className={styles.envelopeStage}>
          <div className={styles.candleHalo} aria-hidden="true" />
          <div className={styles.envelopeBody}>
            <div className={styles.envelopeTopFlap} aria-hidden="true" />
            <EnvelopeFoldSvg />
            <RoseSprigSvg className={styles.botanicalCornerLeft} />
            <RoseSprigSvg className={styles.botanicalCornerRight} />

            {/* Postmark ring */}
            <div className={styles.postmarkCircle} aria-hidden="true">
              PRIVATE
              <br />
              GARDEN
            </div>

            {/* Collector Birthday Postage Stamp */}
            <div className={styles.postageStamp} aria-hidden="true">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span className={styles.stampEdition}>BIRTHDAY</span>
              <span className={styles.stampDate}>NOELLA ✨</span>
            </div>

            {/* Recipient Address */}
            <div className={styles.recipientScript}>
              For {giftContent.recipientName}
            </div>

            {/* Wax Seal Button */}
            <div className={styles.sealWrapper}>
              <span className={styles.sealHaloRing} aria-hidden="true" />
              <button
                type="button"
                onClick={handleOpenLetter}
                className={styles.waxSealButton}
                aria-label="Break wax seal and read letter"
              >
                <Heart className="w-7 h-7 fill-white/95 drop-shadow" />
                <span className={styles.waxSealLabel}>UNSEAL</span>
              </button>
            </div>

            <p className={styles.tapHint}>Tap wax seal to break &amp; read</p>
          </div>
        </div>
      ) : (
        /* Unfolded Heirloom Parchment Sheet */
        <div className="animate-scale-up">
          <div className={styles.parchmentCard}>
            {/* Decorative Stationery Header Crest */}
            <div className={styles.letterTopCrest}>
              <BotanicalHeaderCrest />
              <span className={styles.letterCrestKicker}>
                Birthday Edition • Crafted for {giftContent.recipientName}
              </span>
            </div>

            {/* Salutation */}
            <h3 className={styles.letterSalutation}>{giftContent.letter.salutation}</h3>

            {/* Letter Body Paragraphs with Editorial Drop Cap */}
            <div className={styles.letterBody}>
              {giftContent.letter.paragraphs.map((p, i) => (
                <p key={i} className={i === 0 ? styles.letterParaFirst : undefined}>
                  {p}
                </p>
              ))}
            </div>

            {/* Closing, Signature & Collector Wax Monogram */}
            <div className={styles.signatureFooter}>
              <div className={styles.signatureBlock}>
                <p className={styles.closingLine}>{giftContent.letter.closing}</p>
                <p className={styles.signatureLine}>{giftContent.letter.signature}</p>
              </div>

              <div className={styles.keepsakeSealBadge} aria-hidden="true">
                <span>SEALED</span>
                <span>WITH</span>
                <span>LOVE ♥</span>
              </div>
            </div>

            {/* Post Script */}
            {giftContent.letter.postScript && (
              <div className={styles.postScript}>{giftContent.letter.postScript}</div>
            )}
          </div>

          {/* Action Row */}
          <div className={styles.actionRow}>
            {onWriteBack && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onWriteBack();
                }}
                className={styles.primaryActionBtn}
              >
                <PenLine className="w-4 h-4" />
                <span>Write a Note Back 💌</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleInstallApp}
              className={onWriteBack ? styles.secondaryActionBtn : styles.primaryActionBtn}
            >
              {pwaState.isStandalone ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Installed on Phone</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Save Garden to Phone</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className={styles.secondaryActionBtn}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Refold Seal</span>
            </button>

            <button
              type="button"
              onClick={onScrollToTop}
              className={styles.secondaryActionBtn}
            >
              <ArrowUp className="w-4 h-4" />
              <span>Back to Top</span>
            </button>
          </div>

          {showInstallHint && !pwaState.isStandalone && (
            <div className={styles.installHintBox}>
              {pwaState.env.isIos
                ? 'On iPhone Safari: tap Share ⎋ at the bottom, then choose "Add to Home Screen".'
                : 'On Android Chrome: tap the ⋮ menu in the top right, then choose "Install app" or "Add to Home screen".'}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
