import React, { Suspense } from 'react';
import type { GardenChapter } from '../../data/chapters';
import { lazyNamedWithRetry } from '../../utils/lazyRecovery';
import { ParticleBackdrop } from '../ParticleBackdrop';
import { MoonlitShorelineBackdrop } from '../MoonlitShorelineBackdrop';

const LazyMoonlitShoreline3D = lazyNamedWithRetry<any>(
  () => import('../shoreline/MoonlitShoreline3D'),
  'MoonlitShoreline3D'
);

interface DynamicChapterEnvironmentProps {
  chapter: GardenChapter;
  isDec12: boolean;
}

export const DynamicChapterEnvironment: React.FC<DynamicChapterEnvironmentProps> = ({
  chapter,
  isDec12,
}) => {
  const envType =
    chapter.environmentType ||
    (chapter.accentTheme === 'shoreline' ? 'moonlit-shoreline-3d' : 'night-garden');

  if (envType === 'moonlit-shoreline-3d') {
    // When rendered inside ShorelineChapterExperience, that component hosts the interactive
    // WebGL 3D cove stage so we keep only a subtle, single non-WebGL coastal horizon behind it.
    if (chapter.layoutMode === 'shoreline-sanctuary') {
      return <MoonlitShorelineBackdrop />;
    }
    return (
      <Suspense fallback={<MoonlitShorelineBackdrop />}>
        <LazyMoonlitShoreline3D mode="backdrop" />
      </Suspense>
    );
  }

  if (envType === 'starlit-horizon') {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 50% at 50% 15%, rgba(56, 189, 248, 0.16), transparent 65%), linear-gradient(180deg, #020617 0%, #0a142e 52%, #040814 100%)',
        }}
      />
    );
  }

  if (envType === 'autumn-canopy') {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 75% 48% at 70% 18%, rgba(245, 158, 11, 0.14), transparent 65%), linear-gradient(180deg, #160908 0%, #271216 50%, #0e060b 100%)',
        }}
      />
    );
  }

  if (envType === 'minimal-sanctuary') {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 70% 45% at 50% 20%, rgba(167, 139, 250, 0.12), transparent 68%), linear-gradient(180deg, #090612 0%, #120b22 55%, #07050e 100%)',
        }}
      />
    );
  }

  // Preserved Chapter 1 default: Night Garden with Dec 12 lantern accent notice support
  return <ParticleBackdrop isDec12={isDec12} />;
};

