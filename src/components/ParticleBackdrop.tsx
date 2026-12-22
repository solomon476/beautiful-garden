import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  alpha: number;
  alphaSpeed: number;
  hue: number;
  depth: number; // 0.35 (far) .. 1.15 (near)
}

interface Star {
  xFrac: number;
  yFrac: number;
  radius: number;
  phase: number;
  speed: number;
}

interface TapRipple {
  x: number;
  y: number;
  bornAt: number;
  maxRadius: number;
  sparks: Array<{
    angle: number;
    distance: number;
    size: number;
  }>;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  bornAt: number;
  lifeMs: number;
}

interface ParticleBackdropProps {
  theme?: 'rose' | 'velvet-date' | 'moonlit-shoreline' | 'first-light';
  isDec12?: boolean;
}

export const ParticleBackdrop: React.FC<ParticleBackdropProps> = ({
  theme = 'rose',
  isDec12 = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animationFrameId = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      if (!canvas) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Deterministic upper-sky twinkling constellation stars (Moonlit backdrop aesthetic)
    const stars: Star[] = Array.from({ length: 42 }, (_, i) => {
      const seed1 = ((i * 73 + 19) % 97) / 97;
      const seed2 = ((i * 41 + 11) % 89) / 89;
      const seed3 = ((i * 29 + 7) % 53) / 53;
      return {
        xFrac: 0.03 + seed1 * 0.94,
        yFrac: 0.03 + seed2 * 0.52,
        radius: 0.65 + seed3 * 1.25,
        phase: seed1 * Math.PI * 2,
        speed: 0.55 + seed3 * 1.15,
      };
    });

    const createStamp = (hue: number, sat = 95, light = 78) => {
      const size = 28;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const octx = off.getContext('2d');
      if (octx) {
        const half = size / 2;
        const glow = octx.createRadialGradient(half, half, 0, half, half, half);
        glow.addColorStop(0, `hsla(${hue}, ${sat}%, ${light}%, 1)`);
        glow.addColorStop(0.35, `hsla(${hue}, 90%, 64%, 0.42)`);
        glow.addColorStop(1, `hsla(${hue}, 90%, 58%, 0)`);
        octx.fillStyle = glow;
        octx.fillRect(0, 0, size, size);
      }
      return off;
    };

    const goldStamp = createStamp(46, 96, 78);
    const roseStamp = createStamp(332, 92, 74);
    const crimsonStamp = createStamp(348, 90, 68);
    const azureStamp = createStamp(208, 92, 78);

    const particleCount = Math.min(38, Math.max(18, Math.floor((width * height) / 24000)));
    const particles: Particle[] = [];
    for (let i = 0; i < particleCount; i++) {
      const depth = 0.4 + Math.random() * 0.8;
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: (Math.random() * 2.2 + 1.1) * (0.7 + depth * 0.35),
        speedX: (Math.random() - 0.5) * 0.38 * depth,
        speedY: (-Math.random() * 0.34 - 0.08) * depth,
        alpha: Math.random() * 0.65 + 0.25,
        alphaSpeed: (Math.random() * 0.012 + 0.004) * (Math.random() > 0.5 ? 1 : -1),
        hue: Math.random() > 0.38 ? 46 : 332,
        depth,
      });
    }

    const ripples: TapRipple[] = [];
    const shootingStars: ShootingStar[] = [];
    let nextShootingAt = performance.now() + 2600;
    let pointerNormX = 0;
    let pointerNormY = 0;
    let smoothOffsetX = 0;
    let smoothOffsetY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      if (prefersReducedMotion || e.pointerType === 'touch') return;
      pointerNormX = (e.clientX / Math.max(1, width) - 0.5) * 2;
      pointerNormY = (e.clientY / Math.max(1, height) - 0.5) * 2;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      const sparks = Array.from({ length: 5 }, (_, idx) => ({
        angle: (Math.PI * 2 * idx) / 5 + (Math.random() - 0.5) * 0.5,
        distance: 28 + Math.random() * 34,
        size: 1.4 + Math.random() * 1.4,
      }));
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        bornAt: performance.now(),
        maxRadius: 92 + Math.random() * 28,
        sparks,
      });
      if (ripples.length > 8) ripples.shift();
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });

    const render = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      const tSec = now * 0.001;
      const isVelvet = themeRef.current === 'velvet-date';
      const isShoreline = themeRef.current === 'moonlit-shoreline';
      const isFirstLight = themeRef.current === 'first-light';

      if (!prefersReducedMotion) {
        smoothOffsetX += (pointerNormX * 16 - smoothOffsetX) * 0.06;
        smoothOffsetY += (pointerNormY * 12 - smoothOffsetY) * 0.06;
      }

      // 1. Twinkling constellation stars (far depth plane)
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const twinkle = prefersReducedMotion
          ? 0.55
          : 0.25 + 0.7 * (0.5 + 0.5 * Math.sin(tSec * s.speed + s.phase));
        const sx = s.xFrac * width - smoothOffsetX * 0.32;
        const sy = s.yFrac * height - smoothOffsetY * 0.32;
        ctx.globalAlpha = twinkle * (isVelvet || isShoreline || isFirstLight ? 0.9 : 0.72);
        ctx.fillStyle = isFirstLight
          ? '#fef3c7'
          : isShoreline
          ? '#e0f2fe'
          : isVelvet
          ? '#fde68a'
          : '#fef9c3';
        ctx.beginPath();
        ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Depth-layered drifting fireflies / candlelight embers / shoreline lanterns
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReducedMotion) {
          p.x += p.speedX;
          p.y += p.speedY;
          p.alpha += p.alphaSpeed;

          if (p.alpha > 0.92 || p.alpha < 0.2) {
            p.alphaSpeed = -p.alphaSpeed;
          }
          if (p.y < -12) p.y = height + 12;
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
        }

        const px = p.x - smoothOffsetX * p.depth;
        const py = p.y - smoothOffsetY * p.depth;
        const stamp = isFirstLight
          ? goldStamp
          : p.hue === 46
          ? goldStamp
          : isShoreline
          ? azureStamp
          : isVelvet
          ? crimsonStamp
          : roseStamp;
        const radius = p.size * 3.5;

        ctx.globalAlpha = p.alpha;
        ctx.drawImage(stamp, px - radius, py - radius, radius * 2, radius * 2);

        ctx.globalAlpha = Math.min(1, p.alpha + 0.2);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, p.size * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2.5 Delicate diagonal shooting stars exclusively for First Light (2027)
      if (isFirstLight && !prefersReducedMotion) {
        if (now >= nextShootingAt) {
          shootingStars.push({
            x: width * (0.18 + Math.random() * 0.72),
            y: height * (0.04 + Math.random() * 0.28),
            vx: -(240 + Math.random() * 140),
            vy: 110 + Math.random() * 75,
            length: 75 + Math.random() * 55,
            bornAt: now,
            lifeMs: 950 + Math.random() * 450,
          });
          nextShootingAt = now + 3800 + Math.random() * 4200;
        }
        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const st = shootingStars[i];
          const progress = (now - st.bornAt) / st.lifeMs;
          if (progress >= 1) {
            shootingStars.splice(i, 1);
            continue;
          }
          const tSecAge = (now - st.bornAt) * 0.001;
          const headX = st.x + st.vx * tSecAge;
          const headY = st.y + st.vy * tSecAge;
          const speedLen = Math.hypot(st.vx, st.vy) || 1;
          const tailX = headX - (st.vx / speedLen) * st.length;
          const tailY = headY - (st.vy / speedLen) * st.length;
          const alpha = Math.sin(progress * Math.PI) * 0.85;
          const grad = ctx.createLinearGradient(headX, headY, tailX, tailY);
          grad.addColorStop(0, `rgba(255, 251, 235, ${alpha})`);
          grad.addColorStop(0.35, `rgba(253, 230, 138, ${alpha * 0.65})`);
          grad.addColorStop(1, 'rgba(253, 230, 138, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.65;
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.moveTo(headX, headY);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.fillStyle = '#fffbeb';
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(headX, headY, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Interactive tap/click golden stardust & tide ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const progress = (now - rp.bornAt) / 1350;
        if (progress >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        const ease = 1 - Math.pow(1 - progress, 3);
        const radius = 8 + rp.maxRadius * ease;
        const alpha = (1 - progress) * 0.55;

        ctx.strokeStyle = isFirstLight
          ? `rgba(253, 230, 138, ${alpha})`
          : isShoreline
          ? `rgba(125, 211, 252, ${alpha})`
          : isVelvet
          ? `rgba(251, 191, 36, ${alpha})`
          : `rgba(249, 168, 212, ${alpha})`;
        ctx.lineWidth = 1.25;
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        if (radius > 24) {
          ctx.strokeStyle = `rgba(254, 243, 199, ${alpha * 0.55})`;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, radius * 0.62, 0, Math.PI * 2);
          ctx.stroke();
        }

        for (let j = 0; j < rp.sparks.length; j++) {
          const sp = rp.sparks[j];
          const sx = rp.x + Math.cos(sp.angle) * sp.distance * ease;
          const sy = rp.y + Math.sin(sp.angle) * sp.distance * ease - progress * 10;
          ctx.globalAlpha = (1 - progress) * 0.85;
          ctx.fillStyle = j % 2 === 0 ? '#fde68a' : isShoreline ? '#bae6fd' : '#fbcfe8';
          ctx.beginPath();
          ctx.arc(sx, sy, sp.size * (1 - progress * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      if (!prefersReducedMotion) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, []);

  const isVelvet = theme === 'velvet-date';
  const isShoreline = theme === 'moonlit-shoreline';
  const isFirstLight = theme === 'first-light';

  return (
    <div className="garden-backdrop-container">
      {/* High-res Chapter 1 Night Garden backdrop */}
      <img
        src="/assets/dreamy_night_garden.jpg"
        alt="Romantic Dreamy Night Garden"
        className="garden-backdrop-image"
        decoding="async"
        fetchPriority="high"
      />

      {/* Seamless painted Moonlit Shoreline backdrop cross-fade when Chapter 2 is active */}
      <img
        src="/assets/shoreline/moonlit_bay_backdrop.jpg"
        alt="Moonlit Shoreline"
        className="garden-backdrop-image"
        style={{
          opacity: isShoreline ? 1 : 0,
          transition: 'opacity 900ms ease',
          filter: 'brightness(0.84) contrast(1.06)',
        }}
        decoding="async"
      />

      {/* Seamless painted First Light (2027) backdrop cross-fade when Chapter 3 is active */}
      <img
        src="/assets/firstlight/dawn_horizon_backdrop.jpg"
        alt="First Light Dawn Horizon"
        className="garden-backdrop-image"
        style={{
          opacity: isFirstLight ? 1 : 0,
          transition: 'opacity 900ms ease',
          filter: 'brightness(0.82) contrast(1.05)',
        }}
        decoding="async"
      />

      {/* Twilight / Shoreline atmospheric overlay */}
      <div className="garden-overlay-gradient" />

      {/* Chapter 2 Velvet Burgundy & Candlelight Gold atmospheric tint */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          opacity: isVelvet ? 1 : 0,
          transition: 'opacity 850ms ease',
          background:
            'radial-gradient(circle at 50% 24%, rgba(225, 29, 72, 0.24) 0%, rgba(127, 29, 29, 0.14) 38%, rgba(245, 158, 11, 0.08) 64%, transparent 88%)',
          pointerEvents: 'none',
        }}
      />

      {/* Moonlit Shoreline ambient azure + amber lantern vignette */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          opacity: isShoreline ? 1 : 0,
          transition: 'opacity 900ms ease',
          background:
            'linear-gradient(180deg, rgba(6, 12, 30, 0.24) 0%, rgba(8, 15, 36, 0.34) 55%, rgba(5, 10, 24, 0.72) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* First Light (2027) ambient midnight indigo + champagne dawn vignette */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          opacity: isFirstLight ? 1 : 0,
          transition: 'opacity 900ms ease',
          background:
            'radial-gradient(circle at 50% 24%, rgba(251, 191, 36, 0.14) 0%, rgba(15, 23, 42, 0.36) 56%, rgba(6, 9, 22, 0.78) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Subtle December 12 anticipated lunch warmth (purely atmospheric on Chapter 1) */}
      {isDec12 && !isVelvet && !isShoreline && !isFirstLight && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(circle at 50% 18%, rgba(251, 191, 36, 0.14) 0%, rgba(245, 158, 11, 0.06) 36%, transparent 68%)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Live constellation stars, depth fireflies & touch ripples */}
      <canvas ref={canvasRef} className="particle-canvas" />

      {/* Floating flower petals simulation */}
      <div className="floating-petals-container" aria-hidden="true">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="floating-petal"
            style={{
              left: `${15 + i * 16}%`,
              animationDuration: `${14 + i * 3}s`,
              animationDelay: `${i * 2.5}s`,
              width: `${12 + (i % 3) * 4}px`,
              height: `${16 + (i % 3) * 5}px`,
              background: isFirstLight
                ? i % 2 === 0
                  ? '#fde68a'
                  : '#fef3c7'
                : isShoreline
                ? i % 2 === 0
                  ? '#bae6fd'
                  : '#fde68a'
                : isVelvet
                ? i % 2 === 0
                  ? '#fda4af'
                  : '#fde68a'
                : i % 2 === 0
                ? '#fbcfe8'
                : '#fda4af',
              borderRadius: '50% 0 50% 50%',
              transform: 'rotate(-45deg)',
              boxShadow: isFirstLight
                ? '0 0 12px rgba(251, 191, 36, 0.42)'
                : isShoreline
                ? '0 0 12px rgba(125, 211, 252, 0.38)'
                : isVelvet
                ? '0 0 12px rgba(251, 191, 36, 0.35)'
                : '0 0 10px rgba(244, 114, 182, 0.4)',
            }}
          />
        ))}
      </div>
    </div>
  );
};
