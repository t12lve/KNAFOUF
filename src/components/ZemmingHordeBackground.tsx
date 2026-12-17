import React, { useEffect, useRef } from 'react';

/**
 * Fond animé de la page : une horde gigantesque de Zemmings floutés marche vers un point
 * de fuite hors écran (à droite). Deux couches :
 *  - des centaines de milliers de micro-Zemmings simulés dans un tampon basse résolution
 *    puis agrandis et lissés (la marée lointaine) ;
 *  - quelques milliers de Zemmings proches dessinés avec des sprites pré-floutés par paliers.
 * Le canvas est masqué et le rendu s'arrête quand la page est en portrait mobile (le jeu
 * occupe alors tout l'écran).
 */

const VANISHING_X = 1.14; // point de fuite hors écran, à droite de la page
const VANISHING_Y = 0.46;
const NEAR_END_RADIUS = 20;
const FAR_END_RADIUS = 2.8;
const TIER_SIZES = [10, 15, 22, 32, 46, 66, 94, 132, 184, 250];

interface SpriteSet {
  prisoner: HTMLCanvasElement[];
  officer: HTMLCanvasElement[];
}

interface NearZemming {
  r: number;
  lambda: number;
  dx: number;
  dy: number;
  sizeK: number;
  phase: number;
  walk: number;
  officer: boolean;
  alpha: number;
}

function drawZemming(ctx: CanvasRenderingContext2D, officer: boolean): void {
  // Dessine le Zemming (même design que le logo du titre) centré dans un repère 128x128.
  const s = 2.65;
  ctx.save();
  ctx.translate(64 - 11 * s, 64 - 13.5 * s);
  ctx.scale(s, s);
  const outline = '#0d0f0d';
  const skin = officer ? '#f8cc98' : '#eab08a';
  const skinLight = officer ? '#ffe1b8' : '#f7cfb2';
  const tunic = officer ? '#facc15' : '#e5e7eb';
  const stripe = officer ? '#7c2d12' : '#1f242d';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const box = (x: number, y: number, w: number, h: number, fill: string, lw = 1.9) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = lw;
    ctx.strokeStyle = outline;
    ctx.strokeRect(x, y, w, h);
  };

  // Oreilles
  box(-5, 6, 8, 10, skin);
  box(19, 6, 8, 10, skin);
  ctx.fillStyle = officer ? '#e2a273' : '#be744e';
  ctx.fillRect(-3, 8, 4, 6);
  ctx.fillRect(21, 8, 4, 6);

  // Tête
  box(2, 2, 18, 17, skin);
  ctx.fillStyle = skinLight;
  ctx.fillRect(4, 3.5, 14, 4);
  ctx.fillStyle = '#2a2421';
  ctx.fillRect(2, 4, 2.5, 6);
  ctx.fillRect(17.5, 4, 2.5, 6);

  // Sourcils sévères
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(5, 8.5);
  ctx.lineTo(9.5, 10);
  ctx.moveTo(17, 8.5);
  ctx.lineTo(12.5, 10);
  ctx.stroke();

  // Yeux
  ctx.fillStyle = outline;
  ctx.fillRect(5.5, 10.2, 3, 2.8);
  ctx.fillRect(13.5, 10.2, 3, 2.8);

  // Grand nez
  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(9, 10.5);
  ctx.lineTo(13, 10.5);
  ctx.lineTo(13.8, 18.2);
  ctx.quadraticCurveTo(11, 20.5, 8.2, 18.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = skinLight;
  ctx.fillRect(10.1, 11.3, 1.8, 5);

  // Tenue rayée de bagnard
  box(1, 19, 20, 11, tunic);
  ctx.fillStyle = stripe;
  ctx.fillRect(2, 21.5, 18, 2.2);
  ctx.fillRect(2, 25.8, 18, 2.2);

  // Casquette dorée du VIP
  if (officer) {
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(1, 4);
    ctx.lineTo(5, -3);
    ctx.lineTo(11, 0.5);
    ctx.lineTo(17, -3);
    ctx.lineTo(21, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function buildSpriteSet(): SpriteSet {
  const makeBase = (officer: boolean): HTMLCanvasElement => {
    const base = document.createElement('canvas');
    base.width = 128;
    base.height = 128;
    const bctx = base.getContext('2d');
    if (bctx) drawZemming(bctx, officer);
    return base;
  };
  const makeTiers = (base: HTMLCanvasElement): HTMLCanvasElement[] =>
    TIER_SIZES.map((size) => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const cx = c.getContext('2d');
      if (cx) {
        // Flou intégré au sprite : aucun filtre coûteux pendant l'animation.
        cx.filter = `blur(${Math.max(0.6, size * 0.042).toFixed(2)}px)`;
        cx.drawImage(base, 0, 0, size, size);
        cx.filter = 'none';
      }
      return c;
    });
  return {
    prisoner: makeTiers(makeBase(false)),
    officer: makeTiers(makeBase(true)),
  };
}

function tierForSize(size: number): number {
  for (let i = 0; i < TIER_SIZES.length; i++) {
    if (TIER_SIZES[i] >= size) return i;
  }
  return TIER_SIZES.length - 1;
}

export const ZemmingHordeBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const sprites = buildSpriteSet();
    const swarmCanvas = document.createElement('canvas');
    const swarmCtx = swarmCanvas.getContext('2d');

    let W = 0;
    let H = 0;
    let vpX = 0;
    let vpY = 0;
    let active = false;
    let vignette: CanvasGradient | null = null;

    // Couche lointaine (tampon de pixels)
    let bw = 640;
    let bh = 360;
    let swarmImage: ImageData | null = null;
    let swarmPixels: Uint32Array | null = null;
    let farCount = 0;
    let farR = new Float32Array(0);
    let farLam = new Float32Array(0);
    let farDx = new Float32Array(0);
    let farDy = new Float32Array(0);
    let farCol = new Uint32Array(0);

    // Couche proche (sprites)
    let near: NearZemming[] = [];

    let raf = 0;
    let lastTime = 0;
    let time = 0;
    let resizeTimer = 0;
    let dprScale = 1;

    const respawnFar = (i: number): void => {
      const t = Math.random();
      let sx: number;
      let sy: number;
      if (t < 0.74) {
        sx = -0.16 * bw + Math.random() * 0.155 * bw;
        sy = -0.08 * bh + Math.random() * 1.16 * bh;
      } else if (t < 0.87) {
        sx = -0.05 * bw + Math.random() * 0.95 * bw;
        sy = -0.12 * bh + Math.random() * 0.11 * bh;
      } else {
        sx = -0.05 * bw + Math.random() * 0.95 * bw;
        sy = 1.01 * bh + Math.random() * 0.11 * bh;
      }
      // Vecteur qui va du point de fuite vers le point de départ (coordonnées du tampon).
      const tx = sx - vpX * (bw / W);
      const ty = sy - vpY * (bh / H);
      const d = Math.hypot(tx, ty) || 1;
      farDx[i] = tx / d;
      farDy[i] = ty / d;
      // Pré-chauffage : la particule démarre à un âge aléatoire de sa vie (régime établi).
      farR[i] = d * Math.pow(FAR_END_RADIUS / d, Math.random());
      farLam[i] = 0.24 + Math.random() * 0.2;
      const c = Math.random();
      // Couleurs ABGR (little-endian) : peau, tenue claire, doré.
      farCol[i] =
        c < 0.62
          ? ((165 << 24) | (138 << 16) | (176 << 8) | 234) >>> 0
          : c < 0.88
            ? ((140 << 24) | (235 << 16) | (231 << 8) | 229) >>> 0
            : ((180 << 24) | (60 << 16) | (210 << 8) | 255) >>> 0;
    };

    const respawnNear = (z: NearZemming): void => {
      const t = Math.random();
      let sx: number;
      let sy: number;
      if (t < 0.74) {
        sx = -0.16 * W + Math.random() * 0.15 * W;
        sy = -0.1 * H + Math.random() * 1.2 * H;
      } else if (t < 0.87) {
        sx = -0.06 * W + Math.random() * 0.96 * W;
        sy = -0.14 * H + Math.random() * 0.13 * H;
      } else {
        sx = -0.06 * W + Math.random() * 0.96 * W;
        sy = 1.01 * H + Math.random() * 0.13 * H;
      }
      // Vecteur qui va du point de fuite vers le point de départ.
      const tx = sx - vpX;
      const ty = sy - vpY;
      const d = Math.hypot(tx, ty) || 1;
      z.dx = tx / d;
      z.dy = ty / d;
      // Pré-chauffage : la particule démarre à un âge aléatoire de sa vie (régime établi).
      z.r = d * Math.pow(NEAR_END_RADIUS / d, Math.random());
      z.lambda = 0.26 + Math.random() * 0.16;
      z.sizeK = (0.058 + Math.random() * 0.026) * (H / 1080);
      z.phase = Math.random() * Math.PI * 2;
      z.walk = 6.5 + Math.random() * 3.5;
      z.officer = Math.random() < 0.14;
      z.alpha = 0.36 + Math.random() * 0.2;
    };

    const initParticles = (): void => {
      // Couche lointaine
      const farTarget = W >= 1500 ? 220000 : W >= 1000 ? 140000 : 70000;
      farCount = farTarget;
      bw = 640;
      bh = Math.max(200, Math.min(560, Math.round((640 * H) / Math.max(1, W))));
      swarmCanvas.width = bw;
      swarmCanvas.height = bh;
      swarmImage = new ImageData(bw, bh);
      swarmPixels = new Uint32Array(swarmImage.data.buffer);
      farR = new Float32Array(farCount);
      farLam = new Float32Array(farCount);
      farDx = new Float32Array(farCount);
      farDy = new Float32Array(farCount);
      farCol = new Uint32Array(farCount);
      for (let i = 0; i < farCount; i++) respawnFar(i);

      // Couche proche
      const nearTarget = Math.max(800, Math.min(3000, Math.round((W * H) / 900)));
      near = [];
      for (let i = 0; i < nearTarget; i++) {
        const z: NearZemming = {
          r: 1,
          lambda: 0.3,
          dx: 0,
          dy: 0,
          sizeK: 0.06,
          phase: 0,
          walk: 7,
          officer: false,
          alpha: 0.45,
        };
        respawnNear(z);
        near.push(z);
      }
    };

    const drawSwarm = (dt: number): void => {
      if (!swarmPixels || !swarmImage || !swarmCtx) return;
      const pixels = swarmPixels;
      pixels.fill(0);
      const vx = vpX * (bw / W);
      const vy = vpY * (bh / H);
      for (let i = 0; i < farCount; i++) {
        const l = farLam[i];
        const ld = l * dt;
        let r = farR[i] * (1 - ld + 0.5 * ld * ld);
        if (r < FAR_END_RADIUS) {
          respawnFar(i);
          r = farR[i];
        } else {
          farR[i] = r;
        }
        const px = (vx + farDx[i] * r) | 0;
        const py = (vy + farDy[i] * r) | 0;
        if (px >= 0 && px < bw && py >= 0 && py < bh) {
          pixels[py * bw + px] = farCol[i];
        }
      }
      swarmCtx.putImageData(swarmImage, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(swarmCanvas, 0, 0, W, H);
    };

    const drawNear = (dt: number, pass: number): void => {
      for (let i = 0; i < near.length; i++) {
        const z = near[i];
        const r = z.r * Math.exp(-z.lambda * dt);
        if (r < NEAR_END_RADIUS) {
          respawnNear(z);
        } else {
          z.r = r;
        }
        const size = z.r * z.sizeK;
        if (pass === 0) {
          if (size >= 24) continue;
        } else if (pass === 1) {
          if (size < 24 || size >= 62) continue;
        } else if (size < 62) {
          continue;
        }
        const tierIdx = tierForSize(size);
        const sprite = (z.officer ? sprites.officer : sprites.prisoner)[tierIdx];
        if (!sprite) continue;
        const x = vpX + z.dx * z.r + Math.cos(time * 5.2 + z.phase) * size * 0.014;
        const y = vpY + z.dy * z.r + Math.sin(time * z.walk + z.phase) * size * 0.03;
        const alpha = Math.min(0.66, z.alpha + size / 520);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, x - size * 0.5, y - size * 0.5, size, size);
      }
      ctx.globalAlpha = 1;
    };

    const render = (now: number): void => {
      let dt = (now - lastTime) / 1000;
      lastTime = now;
      if (!(dt > 0)) dt = 1 / 60;
      if (dt > 0.05) dt = 0.05;
      time += dt;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0b0e0a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);

      drawSwarm(dt);
      drawNear(dt, 0);
      drawNear(dt, 1);
      drawNear(dt, 2);

      if (vignette) {
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, W, H);
      }
    };

    const resize = (): void => {
      W = Math.max(1, window.innerWidth);
      H = Math.max(1, window.innerHeight);
      // Le fond n'est visible que lorsque le cadre 9:16 ne remplit pas toute la largeur.
      active = W >= 640 && W / H > 0.6 && !document.hidden;
      if (!active) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        canvas.style.display = 'none';
        return;
      }
      canvas.style.display = 'block';
      dprScale = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(W * dprScale);
      canvas.height = Math.round(H * dprScale);
      vpX = W * VANISHING_X;
      vpY = H * VANISHING_Y;

      const vg = ctx.createRadialGradient(
        W / 2,
        H / 2,
        Math.min(W, H) * 0.16,
        W / 2,
        H / 2,
        Math.max(W, H) * 0.72,
      );
      vg.addColorStop(0, 'rgba(11, 14, 10, 0.10)');
      vg.addColorStop(0.55, 'rgba(9, 11, 8, 0.28)');
      vg.addColorStop(1, 'rgba(5, 7, 5, 0.68)');
      vignette = vg;

      initParticles();

      if (reducedMotion) {
        time = 3;
        render(performance.now());
      } else {
        wake();
      }
    };

    const scheduleResize = (): void => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 110);
    };

    const loop = (now: number): void => {
      raf = 0;
      if (!active || document.hidden || reducedMotion) return;
      render(now);
      raf = window.requestAnimationFrame(loop);
    };

    function wake(): void {
      if (!active || reducedMotion || document.hidden) return;
      if (!raf) {
        lastTime = performance.now();
        raf = window.requestAnimationFrame(loop);
      }
    }

    const onVisibility = (): void => {
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      } else if (active) {
        if (reducedMotion) render(performance.now());
        else wake();
      }
    };

    window.addEventListener('resize', scheduleResize);
    window.addEventListener('orientationchange', scheduleResize);
    document.addEventListener('visibilitychange', onVisibility);

    resize();

    return () => {
      window.clearTimeout(resizeTimer);
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', scheduleResize);
      window.removeEventListener('orientationchange', scheduleResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="zemming-horde-background"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
};
