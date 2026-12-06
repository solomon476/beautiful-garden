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
}

interface ParticleBackdropProps {
  isDec12?: boolean;
}

export const ParticleBackdrop: React.FC<ParticleBackdropProps> = ({ isDec12 = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    // Generate floating firefly and star particles (pre-bake radial glow stamps once for zero per-frame allocations)
    const particleCount = Math.min(34, Math.floor((width * height) / 26000));
    const particles: Particle[] = [];

    const createStamp = (hue: number) => {
      const size = 28;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const octx = off.getContext('2d');
      if (octx) {
        const half = size / 2;
        const glow = octx.createRadialGradient(half, half, 0, half, half, half);
        glow.addColorStop(0, `hsla(${hue}, 95%, 78%, 1)`);
        glow.addColorStop(0.35, `hsla(${hue}, 90%, 66%, 0.42)`);
        glow.addColorStop(1, `hsla(${hue}, 90%, 60%, 0)`);
        octx.fillStyle = glow;
        octx.fillRect(0, 0, size, size);
      }
      return off;
    };

    const goldStamp = createStamp(48);
    const roseStamp = createStamp(330);

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: Math.random() * 2.5 + 1.2,
        speedX: (Math.random() - 0.5) * 0.45,
        speedY: -Math.random() * 0.4 - 0.1,
        alpha: Math.random() * 0.7 + 0.3,
        alphaSpeed: (Math.random() * 0.015 + 0.005) * (Math.random() > 0.5 ? 1 : -1),
        hue: Math.random() > 0.35 ? 48 : 330, // Golden fireflies & soft rose sparkles
      });
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Draw and update each particle using cached offscreen radial stamps
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReducedMotion) {
          p.x += p.speedX;
          p.y += p.speedY;
          p.alpha += p.alphaSpeed;

          if (p.alpha > 0.95 || p.alpha < 0.2) {
            p.alphaSpeed = -p.alphaSpeed;
          }

          if (p.y < -10) p.y = height + 10;
          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
        }

        const stamp = p.hue === 48 ? goldStamp : roseStamp;
        const radius = p.size * 3.5;
        ctx.globalAlpha = p.alpha;
        ctx.drawImage(stamp, p.x - radius, p.y - radius, radius * 2, radius * 2);

        ctx.globalAlpha = Math.min(1, p.alpha + 0.2);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!prefersReducedMotion) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="garden-backdrop-container">
      {/* High-res backdrop image */}
      <img
        src="/assets/dreamy_night_garden.jpg"
        alt="Romantic Dreamy Night Garden"
        className="garden-backdrop-image"
        decoding="async"
        fetchPriority="high"
      />
      {/* Twilight atmospheric overlay */}
      <div className="garden-overlay-gradient" />
      {/* Subtle December 12 anticipated lunch warmth (purely atmospheric, never activates Ch.2) */}
      {isDec12 && (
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
      {/* Live fireflies and starlight canvas */}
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
              background: i % 2 === 0 ? '#fbcfe8' : '#fda4af',
              borderRadius: '50% 0 50% 50%',
              transform: 'rotate(-45deg)',
              boxShadow: '0 0 10px rgba(244, 114, 182, 0.4)',
            }}
          />
        ))}
      </div>
    </div>
  );
};
