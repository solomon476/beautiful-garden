import React, { useEffect, useRef } from 'react';
import styles from './MoonlitShorelineBackdrop.module.css';

interface Star {
  xFrac: number;
  yFrac: number;
  radius: number;
  phase: number;
  speed: number;
}

interface WaterRipple {
  x: number;
  y: number;
  bornAt: number;
  maxRadius: number;
}

interface MoonlitShorelineBackdropProps {
  contained?: boolean;
}

export const MoonlitShorelineBackdrop: React.FC<MoonlitShorelineBackdropProps> = ({
  contained = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = contained && canvas.parentElement ? canvas.parentElement.clientWidth || window.innerWidth : window.innerWidth;
    let height = contained && canvas.parentElement ? canvas.parentElement.clientHeight || window.innerHeight : window.innerHeight;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = contained && canvas.parentElement ? canvas.parentElement.clientWidth || window.innerWidth : window.innerWidth;
      height = contained && canvas.parentElement ? canvas.parentElement.clientHeight || window.innerHeight : window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Deterministic star field (avoids Math.random flicker across resizes)
    const stars: Star[] = Array.from({ length: 48 }, (_, i) => {
      const seed1 = ((i * 73 + 19) % 97) / 97;
      const seed2 = ((i * 41 + 11) % 89) / 89;
      const seed3 = ((i * 29 + 7) % 53) / 53;
      return {
        xFrac: 0.03 + seed1 * 0.94,
        yFrac: 0.03 + seed2 * 0.43,
        radius: 0.7 + seed3 * 1.45,
        phase: seed1 * Math.PI * 2,
        speed: 0.6 + seed3 * 1.1,
      };
    });

    // Pre-baked moon aura stamp (zero per-frame gradient allocations)
    const buildMoonAuraStamp = () => {
      const size = 240;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const octx = off.getContext('2d');
      if (octx) {
        const half = size / 2;
        const corona = octx.createRadialGradient(half, half, 18, half, half, half);
        corona.addColorStop(0, 'rgba(241, 245, 249, 0.95)');
        corona.addColorStop(0.24, 'rgba(224, 242, 254, 0.72)');
        corona.addColorStop(0.45, 'rgba(125, 211, 252, 0.24)');
        corona.addColorStop(0.75, 'rgba(56, 189, 248, 0.08)');
        corona.addColorStop(1, 'rgba(14, 165, 233, 0)');
        octx.fillStyle = corona;
        octx.fillRect(0, 0, size, size);

        // Disc core with gentle lunar shading
        const discRadius = 30;
        const discGrad = octx.createRadialGradient(
          half - 8,
          half - 8,
          4,
          half,
          half,
          discRadius
        );
        discGrad.addColorStop(0, '#ffffff');
        discGrad.addColorStop(0.7, '#e2e8f0');
        discGrad.addColorStop(1, '#bae6fd');
        octx.fillStyle = discGrad;
        octx.beginPath();
        octx.arc(half, half, discRadius, 0, Math.PI * 2);
        octx.fill();

        // Soft maria patches for natural depth
        octx.fillStyle = 'rgba(148, 163, 184, 0.18)';
        octx.beginPath();
        octx.arc(half - 7, half - 4, 8, 0, Math.PI * 2);
        octx.arc(half + 9, half + 6, 6.5, 0, Math.PI * 2);
        octx.arc(half - 2, half + 11, 5, 0, Math.PI * 2);
        octx.fill();
      }
      return off;
    };

    const moonStamp = buildMoonAuraStamp();
    const ripples: WaterRipple[] = [];
    let pointerOffsetX = 0;
    let pointerOffsetY = 0;
    let targetOffsetX = 0;
    let targetOffsetY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      if (prefersReducedMotion || width <= 0 || height <= 0) return;
      targetOffsetX = (e.clientX / width - 0.5) * 14;
      targetOffsetY = (e.clientY / height - 0.5) * 8;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      const horizonY = height * 0.52;
      if (e.clientY > horizonY && e.clientY < height * 0.88) {
        ripples.push({
          x: e.clientX,
          y: e.clientY,
          bornAt: performance.now(),
          maxRadius: Math.min(72, Math.max(38, width * 0.08)),
        });
        if (ripples.length > 6) {
          ripples.shift();
        }
      }
    };

    const drawFramingTrees = (t: number, horizonY: number, parallaxX: number) => {
      ctx.save();
      const treeInk = '#030814';
      const ridgeInk = '#051126';

      // Distant soft coves / headlands flanking horizon
      ctx.fillStyle = ridgeInk;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 3);
      ctx.quadraticCurveTo(width * 0.14 + parallaxX * 0.3, horizonY - 22, width * 0.34, horizonY + 2);
      ctx.lineTo(0, horizonY + 2);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(width, horizonY + 3);
      ctx.quadraticCurveTo(width * 0.86 + parallaxX * 0.3, horizonY - 18, width * 0.68, horizonY + 2);
      ctx.lineTo(width, horizonY + 2);
      ctx.closePath();
      ctx.fill();

      // Foreground coastal palm / pine silhouette helper
      const drawCoastalTree = (
        baseX: number,
        baseY: number,
        trunkHeight: number,
        curveX: number,
        scale: number
      ) => {
        const sway = prefersReducedMotion ? 0 : Math.sin(t * 0.6 + baseX * 0.01) * 4 * scale;
        const tipX = baseX + curveX + sway + parallaxX * 0.8;
        const tipY = baseY - trunkHeight;

        ctx.strokeStyle = treeInk;
        ctx.lineWidth = Math.max(3, 6 * scale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(baseX + parallaxX * 0.4, baseY);
        ctx.quadraticCurveTo(baseX + curveX * 0.45 + parallaxX * 0.6, baseY - trunkHeight * 0.55, tipX, tipY);
        ctx.stroke();

        // Fronds / coastal branches
        const angles = [-2.55, -1.95, -1.2, -0.45, 0.25, 0.85, 2.75];
        for (let i = 0; i < angles.length; i++) {
          const a = angles[i];
          const frondLen = (28 + (i % 3) * 10) * scale;
          const endX = tipX + Math.cos(a) * frondLen + sway * 0.45;
          const endY = tipY + Math.sin(a) * frondLen * 0.72 + Math.abs(Math.cos(a)) * 8 * scale;
          const cpX = (tipX + endX) / 2;
          const cpY = Math.min(tipY, endY) - 6 * scale;

          ctx.fillStyle = treeInk;
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.quadraticCurveTo(cpX, cpY, endX, endY);
          ctx.quadraticCurveTo(cpX, cpY + 6 * scale, tipX, tipY + 2);
          ctx.fill();
        }
      };

      const isCompact = width < 640;
      const shoreAnchorY = height * 0.87;
      drawCoastalTree(
        isCompact ? -8 : width * 0.04,
        shoreAnchorY + 24,
        isCompact ? height * 0.46 : height * 0.56,
        isCompact ? 34 : 58,
        isCompact ? 0.9 : 1.2
      );
      drawCoastalTree(
        isCompact ? width + 8 : width * 0.96,
        shoreAnchorY + 26,
        isCompact ? height * 0.42 : height * 0.52,
        isCompact ? -30 : -52,
        isCompact ? 0.85 : 1.15
      );

      // Soft shoreline bushes along bottom edges
      ctx.fillStyle = treeInk;
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, shoreAnchorY + 12);
      ctx.quadraticCurveTo(width * 0.09, shoreAnchorY - 20, width * 0.22, shoreAnchorY + 34);
      ctx.lineTo(0, height);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(width, height);
      ctx.lineTo(width, shoreAnchorY + 16);
      ctx.quadraticCurveTo(width * 0.9, shoreAnchorY - 18, width * 0.78, shoreAnchorY + 36);
      ctx.lineTo(width, height);
      ctx.fill();

      ctx.restore();
    };

    const drawFrame = (nowMs: number) => {
      const t = prefersReducedMotion ? 0 : nowMs * 0.001;
      const scrollRatio =
        typeof window !== 'undefined' ? Math.min(1, window.scrollY / Math.max(400, height)) : 0;

      pointerOffsetX += (targetOffsetX - pointerOffsetX) * 0.08;
      pointerOffsetY += (targetOffsetY - pointerOffsetY) * 0.08;

      ctx.clearRect(0, 0, width, height);

      const horizonY = height * (0.52 - scrollRatio * 0.04);
      const shoreY = height * 0.84;
      const moonX = width * (width < 640 ? 0.74 : 0.68) + pointerOffsetX * 0.35;
      const moonY = height * (width < 640 ? 0.16 : 0.18) + pointerOffsetY * 0.35;

      // 1. Twinkling sky stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const sx = s.xFrac * width;
        const sy = s.yFrac * (horizonY * 0.95);
        const twinkle = prefersReducedMotion
          ? 0.65
          : 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2. Moon + lunar halo stamp
      const stampSize = width < 640 ? 184 : 230;
      ctx.drawImage(
        moonStamp,
        moonX - stampSize / 2,
        moonY - stampSize / 2,
        stampSize,
        stampSize
      );

      // Subtle horizon sea mist glow
      const horizonGlow = ctx.createLinearGradient(0, horizonY - 24, 0, horizonY + 14);
      horizonGlow.addColorStop(0, 'rgba(125, 211, 252, 0)');
      horizonGlow.addColorStop(0.5, 'rgba(125, 211, 252, 0.14)');
      horizonGlow.addColorStop(1, 'rgba(7, 22, 46, 0.25)');
      ctx.fillStyle = horizonGlow;
      ctx.fillRect(0, horizonY - 24, width, 38);

      // 3. Calm 3D-perspective ocean / river water plane
      const waterGrad = ctx.createLinearGradient(0, horizonY, 0, shoreY + 18);
      waterGrad.addColorStop(0, '#071c36');
      waterGrad.addColorStop(0.5, '#092442');
      waterGrad.addColorStop(0.85, '#0a2b4c');
      waterGrad.addColorStop(1, '#071f39');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, horizonY, width, shoreY - horizonY + 26);

      // Horizon silver hairline
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(width, horizonY);
      ctx.stroke();

      // 4. Shimmering moonlight reflections expanding across water perspective
      const waterDepth = Math.max(80, shoreY - horizonY);
      const steps = 26;
      for (let i = 0; i < steps; i++) {
        const p = i / steps; // 0 at horizon -> 1 near beach
        const perspY = horizonY + Math.pow(p, 1.38) * waterDepth * 0.96;
        const ribbonHalfWidth = 10 + p * (width < 640 ? 44 : 68);
        const waveShift = prefersReducedMotion
          ? 0
          : Math.sin(i * 1.3 - t * 1.45) * (4 + p * 12);
        const alpha = (0.48 - p * 0.18) * (0.72 + 0.28 * Math.sin(t * 2 + i * 0.9));

        ctx.fillStyle = `rgba(224, 242, 254, ${Math.max(0.08, alpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(
          moonX + waveShift,
          perspY,
          ribbonHalfWidth,
          1.1 + p * 2.2,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Subtle interactive water ripples from clicks/taps
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        const age = (nowMs - r.bornAt) / 1400;
        if (age >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        const radius = 8 + age * r.maxRadius;
        ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - age) * 0.35})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, radius, radius * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 5. Moonlit sandy shoreline & gentle surf wash
      const tideOffset = prefersReducedMotion ? 0 : Math.sin(t * 0.72) * 8;
      const sandGrad = ctx.createLinearGradient(0, shoreY - 10, 0, height);
      sandGrad.addColorStop(0, '#10243b'); // Wet sand catching moonlight
      sandGrad.addColorStop(0.28, '#16273c');
      sandGrad.addColorStop(0.7, '#0f182a');
      sandGrad.addColorStop(1, '#070b15');
      ctx.fillStyle = sandGrad;

      ctx.beginPath();
      ctx.moveTo(0, shoreY + 16);
      ctx.quadraticCurveTo(width * 0.28, shoreY - 6, width * 0.56, shoreY + 10);
      ctx.quadraticCurveTo(width * 0.82, shoreY + 24, width, shoreY - 4);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Secondary deeper lapping wave crest & soft foam line
      const waveY = shoreY - 2 + tideOffset;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, waveY + 12);
      ctx.quadraticCurveTo(width * 0.3, waveY - 8, width * 0.58, waveY + 7);
      ctx.quadraticCurveTo(width * 0.84, waveY + 20, width, waveY - 6);
      ctx.stroke();

      // Damp sand specular reflection directly under moon
      const wetReflect = ctx.createRadialGradient(
        moonX,
        shoreY + 18,
        6,
        moonX,
        shoreY + 18,
        width < 640 ? 95 : 150
      );
      wetReflect.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
      wetReflect.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = wetReflect;
      ctx.fillRect(0, shoreY - 12, width, height - shoreY + 12);

      // 6. Framing coastal silhouette trees
      drawFramingTrees(t, horizonY, pointerOffsetX);
    };

    let rafId = 0;
    let lastDrawTime = 0;
    const TARGET_FRAME_MS = 33; // ~30 fps keeps waves silky with light mobile battery draw

    const loop = (now: number) => {
      if (document.visibilityState !== 'hidden' && now - lastDrawTime >= TARGET_FRAME_MS) {
        lastDrawTime = now;
        drawFrame(now);
      }
      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const handleResizeOrShow = () => {
      resize();
      drawFrame(performance.now());
    };

    window.addEventListener('resize', handleResizeOrShow);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('visibilitychange', handleResizeOrShow);

    drawFrame(performance.now());
    if (!prefersReducedMotion) {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener('resize', handleResizeOrShow);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('visibilitychange', handleResizeOrShow);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [contained]);

  return (
    <div
      className={`${styles.shorelineContainer} ${contained ? styles.shorelineContained : ''}`}
      aria-hidden="true"
    >
      <div className={styles.atmosphereGlow} />
      <canvas
        ref={canvasRef}
        className={styles.canvasLayer}
        data-shoreline-renderer="fallback-2d"
      />
    </div>
  );
};

