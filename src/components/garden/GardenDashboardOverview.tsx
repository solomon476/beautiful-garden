import React, { useState } from 'react';
import {
  ArrowRight,
  Sparkles,
  Music2,
  PenLine,
  Camera,
  Layers,
  CalendarDays,
  HelpCircle,
  Hourglass,
  Globe,
  Plus,
  ChevronRight,
} from 'lucide-react';
import { soundEngine } from '../../utils/audio';
import { moodGardenService } from '../../services/gardenService';
import type { UserProfile } from '../../types/garden';
import { UserSwitcher } from './UserSwitcher';
import type { QuickAddType } from './QuickAddStudioModal';
import { LoveMilestoneWidget } from './LoveMilestoneWidget';
import type { ChapterAccentTheme } from '../../data/chapters';
import styles from './GardenDashboardOverview.module.css';

interface GardenDashboardOverviewProps {
  onSelectTab: (tab: any) => void;
  currentUser: UserProfile;
  onOpenAddStudio?: (type: QuickAddType) => void;
  accentTheme?: ChapterAccentTheme;
}

export const GardenDashboardOverview: React.FC<GardenDashboardOverviewProps> = ({
  onSelectTab,
  currentUser,
  onOpenAddStudio,
  accentTheme = 'rose',
}) => {
  const isMoonlit = accentTheme === 'moonlit-shoreline';
  const isFirstLight = accentTheme === 'first-light';
  const [selectedMoodMessage, setSelectedMoodMessage] = useState<string | null>(null);

  const handleQuickMood = async (moodKey: string, emoji: string, label: string) => {
    soundEngine.playChime(659.25, 1.0, 0.09);
    await moodGardenService.setMood(moodKey, `Feeling ${label.toLowerCase()} right now ✨`, true);
    setSelectedMoodMessage(`Mood set to ${emoji} ${label} in Our Shared Garden!`);
    setTimeout(() => setSelectedMoodMessage(null), 3500);
  };

  const featureCards = [
    {
      id: 'archive',
      badge: '📷 Photos & Moments',
      title: 'Our Photos',
      description: 'Save favorite snapshots, videos, and little moments together.',
      buttonText: 'Open Photos',
      addType: 'photo' as QuickAddType,
      addLabel: '+ Photo',
      icon: Camera,
      image: '/assets/garden/card_archive.jpg',
      badgeColor: 'border-rose-400/40 text-rose-200 bg-rose-500/20',
      gradient: 'from-rose-500 to-purple-600',
    },
    {
      id: 'time',
      badge: '📅 Dates & Special Days',
      title: 'Our Time',
      description: 'Plan date nights, countdowns, and special days together.',
      buttonText: 'See Plans',
      addType: 'date' as QuickAddType,
      addLabel: '+ Date',
      icon: CalendarDays,
      image: '/assets/garden/card_time.jpg',
      badgeColor: 'border-teal-400/40 text-teal-200 bg-teal-500/20',
      gradient: 'from-teal-500 to-emerald-600',
    },
    {
      id: 'sound',
      badge: '🎵 Music & Voice',
      title: 'Our Music',
      description: 'Songs that remind us of each other and sweet voice notes.',
      buttonText: 'Listen Together',
      addType: 'song' as QuickAddType,
      addLabel: '+ Song',
      icon: Music2,
      image: '/assets/garden/card_sound.jpg',
      badgeColor: 'border-purple-400/40 text-purple-200 bg-purple-500/20',
      gradient: 'from-purple-500 to-indigo-600',
    },
    {
      id: 'shelf',
      badge: '📚 Books, Films & Spots',
      title: 'Exchange Shelf',
      description: 'Books, movies, cafés, and places we want to enjoy together.',
      buttonText: 'Open Shelf',
      addType: 'book' as QuickAddType,
      addLabel: '+ Share',
      icon: Layers,
      image: '/assets/garden/card_shelf.jpg',
      badgeColor: 'border-amber-400/40 text-amber-200 bg-amber-500/20',
      gradient: 'from-amber-500 to-orange-500',
    },
    {
      id: 'letters',
      badge: '✉️ Love Notes',
      title: 'Letters',
      description: 'Write what is in your heart — private or shared between us.',
      buttonText: 'Read Letters',
      addType: 'letter' as QuickAddType,
      addLabel: '+ Letter',
      icon: PenLine,
      image: '/assets/garden/card_letters.jpg',
      badgeColor: 'border-pink-400/40 text-pink-200 bg-pink-500/20',
      gradient: 'from-pink-500 to-rose-500',
    },
    {
      id: 'petals',
      badge: '🌸 Quick Whispers',
      title: 'Petal Notes',
      description: 'Sweet thoughts and little appreciations to brighten the day.',
      buttonText: 'Open Petals',
      icon: Sparkles,
      image: '/assets/garden/card_petals.jpg',
      badgeColor: 'border-pink-400/40 text-pink-200 bg-pink-500/20',
      gradient: 'from-pink-500 to-rose-400',
    },
    {
      id: 'questions',
      badge: '💫 Deep & Playful',
      title: 'Questions',
      description: 'Gentle questions to spark late-night talks and laughter.',
      buttonText: 'See Questions',
      icon: HelpCircle,
      image: '/assets/garden/card_questions.jpg',
      badgeColor: 'border-sky-400/40 text-sky-200 bg-sky-500/20',
      gradient: 'from-sky-500 to-indigo-600',
    },
    {
      id: 'capsule',
      badge: '⏳ Future Us',
      title: 'Time Capsule',
      description: 'Messages tucked away to open on a future day together.',
      buttonText: 'Open Capsules',
      icon: Hourglass,
      image: '/assets/garden/card_capsule.jpg',
      badgeColor: 'border-amber-400/40 text-amber-200 bg-amber-500/20',
      gradient: 'from-amber-500 to-yellow-600',
    },
  ];

  const worldPills = [
    { label: "🎗 Men's Mental Health", category: 'Mental Wellbeing' },
    { label: '⚖ Gender Equality', category: 'Equality & Dignity' },
    { label: '🌍 Human Rights', category: 'Human Rights' },
    { label: '💖 Kindness', category: 'Kindness & Society' },
    { label: '🪷 Mental Wellness', category: 'Mental Wellbeing' },
    { label: '👥 Social Justice', category: 'Equality & Dignity' },
  ];

  const moodsList = [
    { key: 'happy', emoji: '😄', label: 'Happy' },
    { key: 'calm', emoji: '😌', label: 'Calm' },
    { key: 'thoughtful', emoji: '🤔', label: 'Thoughtful' },
    { key: 'tired', emoji: '😴', label: 'Tired' },
    { key: 'music', emoji: '🎧', label: 'Listening' },
  ];

  const mobilePrimarySpaces = [
    {
      tab: 'petals',
      title: 'Petal Notes',
      desc: 'Sweet whispers',
      image: '/assets/garden/card_petals.jpg',
      tone: styles.tonePink,
      emoji: '🌸',
    },
    {
      tab: 'letters',
      title: 'Letters',
      desc: 'From the heart',
      image: '/assets/garden/card_letters.jpg',
      tone: styles.toneViolet,
      icon: PenLine,
    },
    {
      tab: 'moods',
      title: 'How We Feel',
      desc: 'Mood check-ins',
      image: '/assets/garden/card_mood.jpg',
      tone: styles.toneAmber,
      emoji: '😊',
    },
    {
      tab: 'archive',
      title: 'Our Photos',
      desc: 'Our memories',
      image: '/assets/garden/card_archive.jpg',
      tone: styles.toneRose,
      icon: Camera,
    },
    {
      tab: 'sound',
      title: 'Our Music',
      desc: 'Songs for us',
      image: '/assets/garden/card_sound.jpg',
      tone: styles.toneIndigo,
      icon: Music2,
    },
    {
      tab: 'questions',
      title: 'Questions',
      desc: 'Talks & dreams',
      image: '/assets/garden/card_questions.jpg',
      tone: styles.toneSky,
      icon: HelpCircle,
    },
  ];

  const mobileTrioSpaces = [
    {
      tab: 'shelf',
      title: 'Our Shelf',
      desc: 'Shared picks',
      image: '/assets/garden/card_shelf.jpg',
      tone: styles.toneAmber,
      emoji: '📚',
    },
    {
      tab: 'capsule',
      title: 'Time Capsule',
      desc: 'Future notes',
      image: '/assets/garden/card_capsule.jpg',
      tone: styles.tonePink,
      emoji: '⏳',
    },
    {
      tab: 'world',
      title: 'Our World',
      desc: 'Kindness & care',
      image: '/assets/garden/card_world.jpg',
      tone: styles.toneTeal,
      emoji: '🌍',
    },
  ];

  return (
    <div
      data-chapter-theme={accentTheme}
      className={`space-y-5 sm:space-y-8 animate-fade-in pb-12 w-full max-w-7xl mx-auto ${
        isFirstLight ? styles.firstLightMode : isMoonlit ? styles.moonlitMode : ''
      }`}
    >
      {/* ============================================================== */}
      {/* MOBILE EXPERIENCE (Refined Dark-Glass Sanctuary)               */}
      {/* ============================================================== */}
      <div className={`block sm:hidden ${styles.mobileWrap}`}>
        {/* 1. Mobile Hero Banner (Rose / Moonlit Cove / First Light Dawn) */}
        <div
          className={`${styles.mobileHeroRose} ${
            isFirstLight
              ? styles.mobileHeroFirstLight
              : isMoonlit
              ? styles.mobileHeroMoonlit
              : ''
          }`}
        />

        {/* 2. Mobile Section Heading */}
        <div className={styles.mobileHeadingRow}>
          <h2 className={styles.mobileHeadingTitle}>
            <span>{isFirstLight ? '✨' : isMoonlit ? '🌙' : '🌸'}</span>
            <span>{isFirstLight ? 'First Light Hub' : isMoonlit ? 'Moonlit Hub' : 'Our Garden'}</span>
          </h2>
          <p className={styles.mobileHeadingSub}>
            {isFirstLight
              ? 'Everything we share across our 2027 First Light chapter.'
              : isMoonlit
              ? 'Everything we share across this moonlit shoreline chapter.'
              : 'A calm corner for everything we love and share.'}
          </p>
        </div>

        {/* 2.5 Love Milestone & Next Date Countdown Widget */}
        <LoveMilestoneWidget onSelectTab={onSelectTab} accentTheme={accentTheme} />

        {/* 3. Spacious Two-Column Botanical Feature Grid */}
        <div className={styles.mobilePrimaryGrid}>
          {mobilePrimarySpaces.map((space) => {
            const IconComponent = space.icon;
            return (
              <button
                key={space.tab}
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onSelectTab(space.tab);
                }}
                className={styles.mobileArtCard}
              >
                <img
                  src={space.image}
                  alt=""
                  aria-hidden="true"
                  className={styles.mobileCardBg}
                  loading="lazy"
                  decoding="async"
                />
                <div className={styles.mobileCardScrim} />
                <div className={styles.mobileCardTop}>
                  <div className={`${styles.mobileIconBadge} ${space.tone}`}>
                    {IconComponent ? <IconComponent className="w-4 h-4" /> : <span>{space.emoji}</span>}
                  </div>
                  <span className={styles.mobileChevronCircle} aria-hidden="true">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className={styles.mobileCardBody}>
                  <span className={styles.mobileCardTitle}>{space.title}</span>
                  <span className={styles.mobileCardDesc}>{space.desc}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* 4. Featured Wide Card: Our Time */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playSparkle();
            onSelectTab('time');
          }}
          className={styles.mobileFeaturedBanner}
        >
          <img
            src="/assets/garden/card_time.jpg"
            alt=""
            aria-hidden="true"
            className={styles.mobileCardBg}
            loading="lazy"
            decoding="async"
          />
          <div className={styles.mobileFeaturedScrim} />
          <div className={styles.mobileFeaturedLeft}>
            <div className={styles.mobileFeaturedThumb}>
              <img
                src="/assets/garden/card_time.jpg"
                alt="Our Time"
                className={styles.mobileFeaturedThumbImg}
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className={styles.mobileFeaturedText}>
              <div className={styles.mobileFeaturedTitle}>
                <span aria-hidden="true">✨</span>
                <span>Our Time</span>
              </div>
              <div className={styles.mobileFeaturedSub}>
                Date plans &amp; special days
              </div>
            </div>
          </div>
          <span className={styles.mobileChevronCircle} aria-hidden="true">
            <ChevronRight className="w-4 h-4" />
          </span>
        </button>

        {/* 5. Keepsake Trio Cards: Shelf, Capsule, World */}
        <div className={styles.mobileTrioGrid}>
          {mobileTrioSpaces.map((trio) => (
            <button
              key={trio.tab}
              type="button"
              onClick={() => {
                soundEngine.playSparkle();
                onSelectTab(trio.tab);
              }}
              className={styles.mobileTrioCard}
            >
              <img
                src={trio.image}
                alt=""
                aria-hidden="true"
                className={styles.mobileTrioBg}
                loading="lazy"
                decoding="async"
              />
              <div className={styles.mobileTrioScrim} />
              <div className={`${styles.mobileTrioIcon} ${trio.tone}`}>
                <span>{trio.emoji}</span>
              </div>
              <span className={styles.mobileTrioTitle}>{trio.title}</span>
              <span className={styles.mobileTrioSub}>{trio.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ============================================================== */}
      {/* DESKTOP / TABLET EXPERIENCE (Balanced Grid & Hero Bench)       */}
      {/* ============================================================== */}
      <div className="hidden sm:block space-y-6 sm:space-y-8">
        {/* Dual User Switcher: Active Partner Picture */}
        <div className="flex justify-end">
          <UserSwitcher currentUser={currentUser} />
        </div>

        {/* ============================================================== */}
        {/* 1. HERO GARDEN SHOWCASE                                        */}
        {/* ============================================================== */}
        <section
          className={`${styles.heroBanner} ${
            isFirstLight
              ? styles.heroBannerFirstLight
              : isMoonlit
              ? styles.heroBannerMoonlit
              : ''
          }`}
        >
          <div className={styles.heroAmbientGlow} />

          {/* Left Column: Title & Subtitle */}
          <div className={styles.heroLeft}>
            <div className={styles.heroTag}>
              <Sparkles className={styles.heroTagIcon} />
              <span>
                {isFirstLight
                  ? 'Chapter 3 • First Light 2027'
                  : isMoonlit
                  ? 'Chapter 2 • Moonlit Shoreline'
                  : 'A Private Garden for Us ♡'}
              </span>
            </div>

            <h1 className={styles.heroTitle}>
              <span>{isFirstLight ? 'First Light Hub' : isMoonlit ? 'Moonlit Hub' : 'Our Garden'}</span>
              <span className={styles.heroTitleHeart}>{isFirstLight ? '✨' : isMoonlit ? '🌙' : '♡'}</span>
            </h1>

            <p className={styles.heroSubtitle}>
              {isFirstLight
                ? 'Shared 2027 plans, voice notes, photos & letters in one warm dawn corner.'
                : isMoonlit
                ? 'Bottle notes, both sides of our day, shared tracks & snapshots in one calm corner.'
                : 'A little corner for our thoughts, dreams and everything that matters... ♡'}
            </p>
          </div>

          {/* Right Column: Balanced Symmetrical Keepsake Quote Box */}
          <div className={styles.heroQuoteCard}>
            <span className={styles.quoteMark}>“</span>
            <p className={styles.quoteText}>
              {isFirstLight
                ? 'Less looking back, more building what comes next together.'
                : isMoonlit
                ? 'Some moments are forever... like this moonlit shoreline.'
                : 'A beautiful moment... shared forever.'}
            </p>
            <div className={styles.quoteFooter}>
              <span className={styles.quoteHeart}>{isFirstLight ? '✨' : isMoonlit ? '🌙' : '♡'}</span>
              <span>Perfect Time</span>
              <span className={styles.quoteHeart}>{isFirstLight ? '✨' : isMoonlit ? '🌙' : '♡'}</span>
            </div>
          </div>
        </section>

        {/* 1.5 Love Milestone & Next Date Countdown Widget */}
        <LoveMilestoneWidget onSelectTab={onSelectTab} accentTheme={accentTheme} />

      {/* ============================================================== */}
      {/* 2. EIGHT MAIN KEEPSAKE FEATURE CARDS (4x2 Balanced Grid)       */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {featureCards.map((card) => {
          return (
            <div
              key={card.id}
              onClick={() => {
                soundEngine.playSparkle();
                onSelectTab(card.id);
              }}
              className="group relative p-4 sm:p-5 rounded-3xl sm:rounded-[2rem] bg-[#140b2b]/85 hover:bg-[#1a0f38]/95 border border-purple-400/20 hover:border-pink-400/50 shadow-xl hover:shadow-2xl hover:shadow-pink-500/15 backdrop-blur-xl cursor-pointer transition-all duration-300 flex flex-col justify-between overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-pink-500/10 rounded-full blur-2xl group-hover:bg-pink-500/20 transition-all pointer-events-none" />

              <div className="space-y-3 sm:space-y-4">
                {/* Category Pill */}
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10px] sm:text-[11px] font-mono px-3 py-1 rounded-full border tracking-wide whitespace-nowrap backdrop-blur-sm ${card.badgeColor}`}
                  >
                    {card.badge}
                  </span>
                </div>

                {/* Card Artwork Thumbnail */}
                <div className="relative w-full aspect-16/10 sm:aspect-square rounded-2xl overflow-hidden border border-white/10 group-hover:border-white/25 shadow-md">
                  <img
                    src={card.image}
                    alt={card.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-108"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0e0720]/80 via-transparent to-transparent opacity-60 group-hover:opacity-30 transition-opacity" />
                </div>

                {/* Title & Description */}
                <div>
                  <h3 className="font-serif text-lg sm:text-xl font-bold text-white group-hover:text-pink-200 transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-300/85 font-light mt-1 sm:mt-1.5 leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </div>

              {/* Action Buttons: Direct Add + View */}
              <div className="pt-3 sm:pt-4 mt-3 sm:mt-4 border-t border-white/10 flex items-center gap-2">
                {card.addType && onOpenAddStudio ? (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundEngine.playSparkle();
                        onOpenAddStudio(card.addType as QuickAddType);
                      }}
                      className="flex-1 py-2 px-2.5 rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 text-white text-xs font-semibold tracking-wide shadow-md shadow-pink-500/25 active:scale-95 transition-all flex items-center justify-center gap-1 border border-white/20"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span className="truncate">{card.addLabel}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundEngine.playSparkle();
                        onSelectTab(card.id);
                      }}
                      className="py-2 px-3 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-slate-200 text-xs font-medium active:scale-95 transition-all flex items-center justify-center gap-1 border border-white/10 shrink-0"
                      title="View Section"
                    >
                      <span>View</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playSparkle();
                      onSelectTab(card.id);
                    }}
                    className="w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-purple-600 text-white text-xs font-semibold tracking-wide shadow-md shadow-pink-500/25 group-hover:shadow-pink-500/40 group-hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 border border-white/20"
                  >
                    <span>{card.buttonText}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ============================================================== */}
      {/* 4. BOTTOM ROW: The World Around Us + Our Mood Garden           */}
      {/* ============================================================== */}
      <div className={styles.bottomRow}>
        {/* Left: The World Around Us Banner */}
        <div
          onClick={() => {
            soundEngine.playSparkle();
            onSelectTab('world');
          }}
          className={styles.worldCard}
        >
          <div className={styles.worldArtwork}>
            <img
              src="/assets/garden/card_world.jpg"
              alt="The World Around Us"
              className={styles.worldArtworkImg}
              loading="lazy"
              decoding="async"
            />
          </div>

          <div className={styles.worldContent}>
            <div className={styles.worldTag}>
              <Globe className="w-3 h-3 text-cyan-300" />
              <span>A World Worth Caring About</span>
            </div>

            <h3 className={styles.worldTitle}>
              <span>The World Around Us</span>
              <span>🌍</span>
            </h3>

            <p className={styles.worldSubtitle}>
              Thoughts, causes and conversations that matter to our shared future.
            </p>

            {/* Clickable Cause Tags */}
            <div className={styles.worldPills}>
              {worldPills.map((pill, i) => (
                <span key={i} className={styles.worldPillItem}>
                  {pill.label}
                </span>
              ))}
            </div>

            <button type="button" className={styles.worldBtn}>
              <span>Explore Topics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Our Mood Garden Centerpiece */}
        <div className={styles.moodCard}>
          {/* Header */}
          <div className={styles.moodHeader}>
            <h3 className={styles.moodTitle}>
              <span>Mood Garden</span>
              <span className={styles.moodTitleHeart}>♡</span>
            </h3>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                soundEngine.playSparkle();
                onSelectTab('moods');
              }}
              className={styles.moodHistoryBtn}
              title="View past mood history"
            >
              <span>History</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <p className={styles.moodSubtitle}>
            How do you feel today? ♡
          </p>

          {/* Centerpiece Mood Face */}
          <div
            className={styles.moodAvatar}
            onClick={() => {
              soundEngine.playSparkle();
              onSelectTab('moods');
            }}
            title="Click to open full mood journal"
          >
            <span>😊</span>
            <span className={styles.moodAvatarBadge}>🌸</span>
          </div>

          {/* 1-Tap Quick Mood Selector Pills */}
          <div className={styles.moodPills}>
            {moodsList.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleQuickMood(m.key, m.emoji, m.label);
                }}
                className={styles.moodPillBtn}
                title={`I'm feeling ${m.label}`}
              >
                <span>{m.emoji}</span>
                <span>{m.label}</span>
              </button>
            ))}
          </div>

          {/* Feedback or Choose Mood CTA Button */}
          <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
            {selectedMoodMessage ? (
              <div style={{
                padding: '8px 18px',
                borderRadius: '999px',
                background: 'rgba(240, 68, 181, 0.25)',
                border: '1px solid rgba(240, 68, 181, 0.5)',
                color: '#fff',
                fontSize: '12px',
                fontWeight: 600,
              }}>
                {selectedMoodMessage}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSparkle();
                  onSelectTab('moods');
                }}
                className={styles.moodBtn}
              >
                <span>Choose Mood</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
      </div>

      {/* ============================================================== */}
      {/* 5. BOTTOM KEEPSAKE QUOTE                                       */}
      {/* ============================================================== */}
      <div className={styles.footerQuoteWrap}>
        <span className={styles.footerQuoteLineLeft} aria-hidden="true" />
        <p className={styles.footerQuoteText}>
          Words written from the heart never fade{' '}
          <span className="font-sans text-pink-300">♡</span> 🌸
        </p>
        <span className={styles.footerQuoteLineRight} aria-hidden="true" />
      </div>
    </div>
  );
};
