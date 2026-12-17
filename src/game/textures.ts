import * as THREE from 'three';

/**
 * Procedural Pixel-Art Sprite-Stacking Texture Generator for KNAFOUF
 * Produces crisp NearestFilter CanvasTextures with dark outlines (#15141c)
 * matching the attached pixel-art Giantess reference.
 */

function makePixelCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function finalizePixelTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

function drawOutlinedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline = '#15141c',
): void {
  px(ctx, x - 1, y - 1, w + 2, h + 2, outline);
  px(ctx, x, y, w, h, fill);
}

/**
 * Generates 8 vertical sprite-stacking slices (24x24 each) for a top-down Zemming:
 * - Heavy black leather military boots + ankle shackle chain (slices 0-1)
 * - Black & white striped convict uniform + convict arms (slices 2-4)
 * - Cartoon convict head seen from above with PROMINENT BIG EARS & striped cap (slices 5-7)
 */
export interface ZemmingStackTextures {
  slicesA: THREE.CanvasTexture[]; // Left boot forward stride
  slicesB: THREE.CanvasTexture[]; // Right boot forward stride
  goldSlices: THREE.CanvasTexture[]; // VIP Gold Zemming slices
}

export function createZemmingSpriteStack(): ZemmingStackTextures {
  const buildSlices = (strideSign: 1 | -1, isGold: boolean): THREE.CanvasTexture[] => {
    const out: THREE.CanvasTexture[] = [];
    const dark = '#15141c';
    const stripeLight = isGold ? '#ffe478' : '#f1f3f8';
    const stripeDark = isGold ? '#c97a16' : '#262938';
    const skin = isGold ? '#ffd6a5' : '#f4ba96';
    const skinLight = isGold ? '#ffebcc' : '#ffdcc5';
    const skinShade = isGold ? '#d98f46' : '#cf835d';
    const hair = isGold ? '#d97706' : '#3a2e2a';
    const bootLeather = '#1e1b24';
    const bootShine = '#524c63';
    const metal = '#94a3b8';

    for (let s = 0; s < 8; s++) {
      const [c, ctx] = makePixelCanvas(32);
      const lOff = strideSign > 0 ? -2 : 2;
      const rOff = strideSign > 0 ? 2 : -2;

      if (s === 0) {
        // Slice 0: Heavy black leather military boots + iron ball & chain
        drawOutlinedRect(ctx, 8, 12 + lOff, 5, 8, bootLeather, dark);
        px(ctx, 9, 13 + lOff, 3, 2, bootShine);
        drawOutlinedRect(ctx, 19, 12 + rOff, 5, 8, bootLeather, dark);
        px(ctx, 20, 13 + rOff, 3, 2, bootShine);
        // Iron shackle chain trailing behind
        px(ctx, 15, 22, 2, 2, metal);
        px(ctx, 17, 24, 2, 2, '#64748b');
        drawOutlinedRect(ctx, 19, 25, 4, 4, '#334155', dark);
        px(ctx, 20, 26, 1, 1, '#cbd5e1');
      } else if (s === 1) {
        // Slice 1: Upper boot cuffs & buckles
        drawOutlinedRect(ctx, 9, 13 + Math.round(lOff * 0.6), 4, 6, '#2b2633', dark);
        drawOutlinedRect(ctx, 19, 13 + Math.round(rOff * 0.6), 4, 6, '#2b2633', dark);
        px(ctx, 9, 14 + Math.round(lOff * 0.6), 4, 1, '#94a3b8');
        px(ctx, 19, 14 + Math.round(rOff * 0.6), 4, 1, '#94a3b8');
      } else if (s === 2) {
        // Slice 2: Striped prison trousers
        drawOutlinedRect(ctx, 8, 12, 16, 9, stripeLight, dark);
        px(ctx, 8, 14, 16, 2, stripeDark);
        px(ctx, 8, 18, 16, 2, stripeDark);
      } else if (s === 3) {
        // Slice 3: Striped convict torso + swinging hands
        drawOutlinedRect(ctx, 7, 11, 18, 10, stripeLight, dark);
        px(ctx, 7, 13, 18, 2, stripeDark);
        px(ctx, 7, 17, 18, 2, stripeDark);
        // Swinging convict fists
        drawOutlinedRect(ctx, 4, 12 + rOff, 3, 5, skin, dark);
        drawOutlinedRect(ctx, 25, 12 + lOff, 3, 5, skin, dark);
      } else if (s === 4) {
        // Slice 4: Broad striped shoulders + inmate ID tag
        drawOutlinedRect(ctx, 6, 11, 20, 9, stripeLight, dark);
        px(ctx, 6, 13, 20, 2, stripeDark);
        px(ctx, 6, 17, 20, 2, stripeDark);
        px(ctx, 12, 11, 8, 2, isGold ? '#fff7c2' : '#f97316');
      } else if (s === 5) {
        // Slice 5: Lower head + HUGE PROTRUDING EARS + BIG PROMINENT NOSE!
        // GIANT Left Ear sticking WAY out
        drawOutlinedRect(ctx, 1, 12, 7, 7, skin, dark);
        px(ctx, 2, 13, 4, 5, skinShade);
        px(ctx, 3, 14, 2, 3, '#b56745');
        // GIANT Right Ear sticking WAY out
        drawOutlinedRect(ctx, 24, 12, 7, 7, skin, dark);
        px(ctx, 26, 13, 4, 5, skinShade);
        px(ctx, 27, 14, 2, 3, '#b56745');
        // Main head oval
        drawOutlinedRect(ctx, 9, 9, 14, 12, skin, dark);
        // BIG PROMINENT NOSE jutting WAY forward toward the top!
        drawOutlinedRect(ctx, 13, 2, 6, 8, skin, dark);
        px(ctx, 14, 3, 4, 6, skinLight);
        px(ctx, 14, 2, 4, 2, skinShade); // Nose tip shading
        // Stern furrowed brows/eyes flanking the big nose
        px(ctx, 10, 9, 3, 2, dark);
        px(ctx, 19, 9, 3, 2, dark);
      } else if (s === 6) {
        // Slice 6: Upper head + BIG EARS still clearly flaring + BIG NOSE BRIDGE!
        // Left big ear flare
        drawOutlinedRect(ctx, 2, 13, 6, 6, skin, dark);
        px(ctx, 3, 14, 3, 4, skinShade);
        // Right big ear flare
        drawOutlinedRect(ctx, 24, 13, 6, 6, skin, dark);
        px(ctx, 26, 14, 3, 4, skinShade);
        // Head skull + balding forehead + side/back hair fringe
        drawOutlinedRect(ctx, 9, 9, 14, 12, skin, dark);
        // Prominent nose bridge jutting out in front
        drawOutlinedRect(ctx, 14, 3, 4, 7, skinLight, dark);
        px(ctx, 15, 4, 2, 5, '#fff0e5');
        // Balding shiny forehead & dark hair horseshoe around sides/back
        px(ctx, 11, 10, 10, 6, skinLight);
        px(ctx, 9, 16, 14, 5, hair);
        px(ctx, 9, 11, 2, 7, hair);
        px(ctx, 21, 11, 2, 7, hair);
      } else {
        // Slice 7: Top crown (receding hairline / VIP crown, leaving nose & huge ears 100% visible!)
        if (isGold) {
          drawOutlinedRect(ctx, 10, 10, 12, 9, '#ffd166', dark);
          px(ctx, 11, 11, 10, 7, '#fff3b0');
          px(ctx, 14, 12, 4, 4, '#ef4444');
        } else {
          // Top balding scalp + dark fringe + cheeky striped convict badge at back of head
          drawOutlinedRect(ctx, 10, 10, 12, 10, skinLight, dark);
          px(ctx, 12, 11, 8, 5, '#ffefe3'); // Shiny forehead crown
          px(ctx, 10, 16, 12, 4, hair); // Back hair
          px(ctx, 10, 12, 2, 5, hair);
          px(ctx, 20, 12, 2, 5, hair);
          // Nose tip highlight still peeking cleanly at the front
          drawOutlinedRect(ctx, 14, 5, 4, 5, skin, dark);
          px(ctx, 15, 6, 2, 3, skinLight);
        }
      }

      out.push(finalizePixelTexture(c));
    }
    return out;
  };

  return {
    slicesA: buildSlices(1, false),
    slicesB: buildSlices(-1, false),
    goldSlices: buildSlices(1, true),
  };
}

/**
 * Generates sprite-stack slices for the Armored Truck hazard (top-down, facing +X).
 */
export function createTruckSpriteStack(): THREE.CanvasTexture[] {
  const slices: THREE.CanvasTexture[] = [];
  const dark = '#15141c';
  for (let s = 0; s < 6; s++) {
    const [c, ctx] = makePixelCanvas(32);
    if (s === 0) {
      // Heavy rubber tires
      drawOutlinedRect(ctx, 5, 5, 6, 4, '#1e293b', dark);
      drawOutlinedRect(ctx, 21, 5, 6, 4, '#1e293b', dark);
      drawOutlinedRect(ctx, 5, 23, 6, 4, '#1e293b', dark);
      drawOutlinedRect(ctx, 21, 23, 6, 4, '#1e293b', dark);
      // Chassis underbody
      drawOutlinedRect(ctx, 4, 8, 24, 16, '#334155', dark);
    } else if (s === 1 || s === 2) {
      // Lower armored hull + yellow/black hazard bumper + headlights
      drawOutlinedRect(ctx, 3, 7, 26, 18, '#1e3a5f', dark);
      px(ctx, 28, 9, 2, 4, '#fef08a'); // Right headlight
      px(ctx, 28, 19, 2, 4, '#fef08a');
      px(ctx, 2, 9, 2, 4, '#ef4444'); // Tail lights
      px(ctx, 2, 19, 2, 4, '#ef4444');
      // White police stripe along side
      px(ctx, 4, 8, 22, 2, '#f8fafc');
      px(ctx, 4, 22, 22, 2, '#f8fafc');
      // Windshield front cab
      px(ctx, 22, 9, 5, 14, '#38bdf8');
      px(ctx, 24, 10, 2, 12, '#bae6fd');
    } else if (s === 3 || s === 4) {
      // Upper armored roof
      drawOutlinedRect(ctx, 4, 8, 23, 16, '#2b4c7e', dark);
      px(ctx, 6, 10, 14, 12, '#3b649e');
      px(ctx, 8, 12, 10, 8, '#1e3a5f'); // Roof hatch
      // Windshield top
      px(ctx, 22, 10, 4, 12, '#7dd3fc');
    } else {
      // Slice 5: Flashing red & blue roof siren bar!
      drawOutlinedRect(ctx, 18, 9, 4, 14, '#cbd5e1', dark);
      px(ctx, 18, 9, 4, 5, '#ef4444');
      px(ctx, 18, 18, 4, 5, '#3b82f6');
      px(ctx, 19, 10, 2, 3, '#fecaca');
      px(ctx, 19, 19, 2, 3, '#bfdbfe');
    }
    slices.push(finalizePixelTexture(c));
  }
  return slices;
}

/**
 * Generates sprite-stack slices for the Alien UFO Saucer hazard.
 */
export function createUfoSpriteStack(): THREE.CanvasTexture[] {
  const slices: THREE.CanvasTexture[] = [];
  const dark = '#15141c';
  for (let s = 0; s < 5; s++) {
    const [c, ctx] = makePixelCanvas(28);
    const cx = 14;
    const cy = 14;
    const drawDisc = (r: number, color: string, ringColor?: string) => {
      for (let y = 0; y < 28; y++) {
        for (let x = 0; x < 28; x++) {
          const d = Math.hypot(x - cx + 0.5, y - cy + 0.5);
          if (d <= r + 1.1 && d > r) {
            px(ctx, x, y, 1, 1, dark);
          } else if (d <= r) {
            px(ctx, x, y, 1, 1, ringColor && d > r - 2 ? ringColor : color);
          }
        }
      }
    };

    if (s === 0) {
      // Glowing green tractor emitter ring underneath
      drawDisc(8, '#10b981', '#065f46');
      drawDisc(4, '#a7f3d0');
    } else if (s === 1) {
      // Wide metallic saucer rim with neon purple/lime rim lights
      drawDisc(12, '#64748b', '#94a3b8');
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        const lx = Math.round(cx + Math.cos(ang) * 9.5);
        const ly = Math.round(cy + Math.sin(ang) * 9.5);
        px(ctx, lx - 1, ly - 1, 2, 2, a % 2 === 0 ? '#34d399' : '#e879f9');
      }
    } else if (s === 2) {
      // Upper hull plating
      drawDisc(10, '#94a3b8', '#cbd5e1');
      drawDisc(6, '#475569');
    } else if (s === 3) {
      // Translucent emerald glass cockpit dome + little alien silhouette
      drawDisc(6, '#22c55e', '#15803d');
      px(ctx, 11, 11, 6, 5, '#4ade80');
      px(ctx, 12, 12, 1, 2, dark); // Alien eyes
      px(ctx, 15, 12, 1, 2, dark);
    } else {
      // Dome highlight glint
      drawDisc(3, '#86efac');
      px(ctx, 12, 11, 2, 2, '#ffffff');
    }
    slices.push(finalizePixelTexture(c));
  }
  return slices;
}

/**
 * Generates sprite-stack slices for a Swirling Tornado / Storm Cyclone.
 */
export function createStormSpriteStack(isPlasma = false): THREE.CanvasTexture[] {
  const slices: THREE.CanvasTexture[] = [];
  const dark = '#15141c';
  const c1 = isPlasma ? '#c026d3' : '#38bdf8';
  const c2 = isPlasma ? '#facc15' : '#e0f2fe';
  const c3 = isPlasma ? '#581c87' : '#0284c7';

  for (let s = 0; s < 6; s++) {
    const [c, ctx] = makePixelCanvas(28);
    const cx = 14;
    const cy = 14;
    const r = 4.5 + s * 1.45;
    for (let y = 0; y < 28; y++) {
      for (let x = 0; x < 28; x++) {
        const dx = x - cx + 0.5;
        const dy = y - cy + 0.5;
        const d = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        const spiral = Math.sin(angle * 3 + d * 0.7 + s * 1.1);
        if (d <= r + 1 && d >= r - 2.6 && spiral > -0.35) {
          if (d > r) {
            px(ctx, x, y, 1, 1, dark);
          } else {
            px(ctx, x, y, 1, 1, spiral > 0.45 ? c2 : spiral > 0 ? c1 : c3);
          }
        }
      }
    }
    // Center eye
    if (s < 3) {
      px(ctx, 13, 13, 2, 2, isPlasma ? '#fef08a' : '#f8fafc');
    }
    slices.push(finalizePixelTexture(c));
  }
  return slices;
}

/**
 * Generates sprite-stack slices for a Heavy Riot Barricade.
 */
export function createBarricadeSpriteStack(): THREE.CanvasTexture[] {
  const slices: THREE.CanvasTexture[] = [];
  const dark = '#15141c';
  for (let s = 0; s < 4; s++) {
    const [c, ctx] = makePixelCanvas(32);
    if (s === 0) {
      // Concrete base feet
      drawOutlinedRect(ctx, 3, 10, 26, 12, '#475569', dark);
    } else if (s === 1 || s === 2) {
      // Yellow/black diagonal hazard barricade beam
      drawOutlinedRect(ctx, 2, 11, 28, 10, '#facc15', dark);
      for (let x = 2; x < 30; x += 6) {
        px(ctx, x, 11, 3, 10, '#18181b');
      }
    } else {
      // Flashing warning beacons on left/right ends
      drawOutlinedRect(ctx, 4, 12, 4, 8, '#f97316', dark);
      drawOutlinedRect(ctx, 24, 12, 4, 8, '#f97316', dark);
      px(ctx, 5, 14, 2, 4, '#fef08a');
      px(ctx, 25, 14, 2, 4, '#fef08a');
    }
    slices.push(finalizePixelTexture(c));
  }
  return slices;
}

/**
 * Soft radial contact-shadow disc texture for figure-ground separation.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makePixelCanvas(32);
  const grad = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
  grad.addColorStop(0, 'rgba(10, 8, 20, 0.72)');
  grad.addColorStop(0.65, 'rgba(10, 8, 20, 0.34)');
  grad.addColorStop(1, 'rgba(10, 8, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface GiantessArticulatedTextures {
  bodyTex: THREE.CanvasTexture;
  leftArmTex: THREE.CanvasTexture;
  rightArmTex: THREE.CanvasTexture;
  fullTex: THREE.CanvasTexture;
  isLoadedImage: boolean;
}

/**
 * Flood-fills pure white exterior pixels to transparent while preserving interior
 * white details (blouse collar, shirt cuffs, armband white circle).
 * Optionally also clears specific enclosed interior seed points (e.g. elbow-waist gaps).
 */
function stripWhiteBackground(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  threshold = 236,
  extraSeeds: Array<[number, number]> = [],
  defringeHalo = false,
): void {
  const visited = new Uint8Array(w * h);
  const stack: number[] = [];

  const isNearWhite = (idx: number) => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    return a > 0 && r > threshold && g > threshold && b > threshold;
  };

  const pushIfWhite = (x: number, y: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    if (isNearWhite(p * 4)) {
      visited[p] = 1;
      stack.push(p);
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfWhite(x, 0);
    pushIfWhite(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfWhite(0, y);
    pushIfWhite(w - 1, y);
  }
  for (const [sx, sy] of extraSeeds) {
    pushIfWhite(Math.round(sx), Math.round(sy));
  }

  while (stack.length > 0) {
    const p = stack.pop()!;
    const idx = p * 4;
    data[idx + 3] = 0;
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) pushIfWhite(x - 1, y);
    if (x < w - 1) pushIfWhite(x + 1, y);
    if (y > 0) pushIfWhite(x, y - 1);
    if (y < h - 1) pushIfWhite(x, y + 1);
  }

  // Optional 1px JPEG halo defringe for generated JPG sprites on white backgrounds
  if (defringeHalo) {
    const toClear: number[] = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        const idx = p * 4;
        if (data[idx + 3] === 0) continue;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const isBrightNeutral = r > 185 && g > 185 && b > 185 && Math.abs(r - b) < 28;
        if (!isBrightNeutral) continue;
        const touchesTransparent =
          data[(p - 1) * 4 + 3] === 0 ||
          data[(p + 1) * 4 + 3] === 0 ||
          data[(p - w) * 4 + 3] === 0 ||
          data[(p + w) * 4 + 3] === 0;
        if (touchesTransparent) {
          toClear.push(idx);
        }
      }
    }
    for (const idx of toClear) {
      data[idx + 3] = 0;
    }
  }
}

/**
 * Procedural fallback seamless Giantess matching the exact pixel-art palette while PNG loads.
 */
export function createFallbackGiantessTextures(): GiantessArticulatedTextures {
  const dark = '#15141c';

  const [bodyC, bodyCtx] = makePixelCanvas(128);
  drawOutlinedRect(bodyCtx, 22, 74, 18, 44, '#5a4a42', dark);
  drawOutlinedRect(bodyCtx, 88, 74, 18, 44, '#5a4a42', dark);
  drawOutlinedRect(bodyCtx, 36, 32, 56, 54, '#242d40', dark);
  px(bodyCtx, 54, 40, 20, 14, '#e5e7eb');
  drawOutlinedRect(bodyCtx, 42, 14, 44, 34, '#4a2d1f', dark);
  px(bodyCtx, 48, 18, 32, 24, '#6d452e');

  const [lArmC, lCtx] = makePixelCanvas(64);
  drawOutlinedRect(lCtx, 25, 16, 14, 16, '#f2b895', dark);

  const [rArmC, rCtx] = makePixelCanvas(64);
  drawOutlinedRect(rCtx, 25, 16, 14, 16, '#f2b895', dark);

  const bodyTex = finalizePixelTexture(bodyC);
  return {
    bodyTex,
    leftArmTex: finalizePixelTexture(lArmC),
    rightArmTex: finalizePixelTexture(rArmC),
    fullTex: bodyTex,
    isLoadedImage: false,
  };
}

/**
 * Loads the attached Giantess sprite (`/assets/aistudio/Gemini_Generated_Image_f7ceb327.png`)
 * and builds a 100% SEAM-FREE rig:
 * 1. `bodyTex`: ONE unbroken seamless sprite (legs + thighs + skirt + blazer + armband + hair)
 *    with ZERO torso/leg cut line. Only the exact hand skin+cuff silhouette pixels are removed
 *    and seamlessly filled with matching authentic skirt shading from the adjacent center skirt.
 * 2. `leftArmTex` & `rightArmTex`: Pixel-exact connected-component extraction of ONLY the
 *    hands, white cuffs, and their immediate 1px dark outline (ZERO navy blazer squares,
 *    ZERO brown tights pixels, ZERO hard rectangular borders!).
 */
export function loadArticulatedGiantessTextures(
  url: string,
  onReady: (textures: GiantessArticulatedTextures) => void,
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const size = 256;
    const [srcC, srcCtx] = makePixelCanvas(size);
    srcCtx.drawImage(img, 0, 0, size, size);
    const srcImgData = srcCtx.getImageData(0, 0, size, size);
    stripWhiteBackground(srcImgData.data, size, size, 236);
    srcCtx.putImageData(srcImgData, 0, 0);

    const srcPx = srcImgData.data;

    // Pixel-exact connected-component mask for each hand (skin + white cuff + 1px dark outline)
    const buildExactHandMask = (
      xMin: number,
      xMax: number,
      yMin: number,
      yMax: number,
      seedX: number,
      seedY: number,
    ): Uint8Array => {
      const core = new Uint8Array(size * size);
      const isHandCorePixel = (x: number, y: number): boolean => {
        if (x < xMin || x > xMax || y < yMin || y > yMax) return false;
        const i = (y * size + x) * 4;
        if (srcPx[i + 3] === 0) return false;
        const r = srcPx[i];
        const g = srcPx[i + 1];
        const b = srcPx[i + 2];
        // Warm peach/tan/shadow skin of fingers & back of hand
        const isSkin =
          (r > 135 && r > g + 10 && g > b + 4 && r - b > 24) ||
          (r > 105 && r < 165 && g > 50 && g < 115 && b > 35 && b < 85 && r - b > 34);
        // Crisp white/light-grey shirt cuff strictly at wrist band
        const isCuff = y <= 159 && r > 165 && g > 168 && b > 172 && Math.abs(r - b) < 35;
        return isSkin || isCuff;
      };

      const stack: number[] = [];
      // Seed across a small 9x9 patch around hand center so we never miss a pixel
      for (let sy = seedY - 6; sy <= seedY + 6; sy++) {
        for (let sx = seedX - 6; sx <= seedX + 6; sx++) {
          if (isHandCorePixel(sx, sy)) {
            const p = sy * size + sx;
            if (!core[p]) {
              core[p] = 1;
              stack.push(p);
            }
          }
        }
      }

      while (stack.length > 0) {
        const p = stack.pop()!;
        const cx = p % size;
        const cy = (p - cx) / size;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx < xMin || nx > xMax || ny < yMin || ny > yMax) continue;
            const np = ny * size + nx;
            if (!core[np] && isHandCorePixel(nx, ny)) {
              core[np] = 1;
              stack.push(np);
            }
          }
        }
      }

      // Dilate by 2px ONLY into dark pixel-art outline pixels so fingers keep crisp borders
      // without ever capturing navy blazer or brown tights!
      const finalMask = new Uint8Array(core);
      for (let pass = 0; pass < 2; pass++) {
        const prev = new Uint8Array(finalMask);
        for (let y = yMin; y <= yMax; y++) {
          for (let x = xMin; x <= xMax; x++) {
            const p = y * size + x;
            if (prev[p]) continue;
            const i = p * 4;
            if (srcPx[i + 3] === 0) continue;
            const r = srcPx[i];
            const g = srcPx[i + 1];
            const b = srcPx[i + 2];
            const isOutlineOrFingerShadow = (r < 85 && g < 72 && b < 78) || (r > 95 && r < 145 && r - b > 32 && g < 85);
            if (!isOutlineOrFingerShadow) continue;
            const adj =
              prev[p - 1] ||
              prev[p + 1] ||
              prev[p - size] ||
              prev[p + size];
            if (adj) {
              finalMask[p] = 1;
            }
          }
        }
      }

      return finalMask;
    };

    const leftMask = buildExactHandMask(88, 120, 146, 185, 104, 163);
    const rightMask = buildExactHandMask(136, 168, 146, 185, 152, 163);

    // 1. UNBROKEN SEAMLESS BODY TEXTURE (legs + skirt + blazer + hair in ONE image!)
    const [bodyC, bodyCtx] = makePixelCanvas(size);
    const bodyImg = bodyCtx.createImageData(size, size);
    bodyImg.data.set(srcPx);

    // Seamlessly remove ONLY the masked hands & clone authentic navy skirt shading directly behind them
    for (let y = 146; y <= 185; y++) {
      for (let x = 88; x <= 168; x++) {
        const p = y * size + x;
        if (!leftMask[p] && !rightMask[p]) continue;
        const i = p * 4;
        if (y <= 171) {
          // Sample matching navy skirt pixel from the clean center skirt band (x: 121..135)
          const sampleX = 122 + ((x * 7 + y * 3) % 12);
          const si = (y * size + sampleX) * 4;
          if (srcPx[si + 3] > 0) {
            bodyImg.data[i] = srcPx[si];
            bodyImg.data[i + 1] = srcPx[si + 1];
            bodyImg.data[i + 2] = srcPx[si + 2];
            bodyImg.data[i + 3] = 255;
          } else {
            bodyImg.data[i] = 35;
            bodyImg.data[i + 1] = 44;
            bodyImg.data[i + 2] = 64;
            bodyImg.data[i + 3] = 255;
          }
        } else {
          // Below skirt hem: transparent so hands float cleanly above the dark gap
          bodyImg.data[i + 3] = 0;
        }
      }
    }
    bodyCtx.putImageData(bodyImg, 0, 0);

    // 2. RAZOR-SHARP SILHOUETTED HAND SPRITES (64x64 centered at wrist pivot!)
    const buildHandTexture = (mask: Uint8Array, pivotX: number, pivotY: number): THREE.CanvasTexture => {
      const [c, ctx] = makePixelCanvas(64);
      const out = ctx.createImageData(64, 64);
      // Place wrist pivot at (dstX = 32, dstY = 12) inside 64x64 texture
      for (let dy = 0; dy < 64; dy++) {
        for (let dx = 0; dx < 64; dx++) {
          const sx = pivotX + (dx - 32);
          const sy = pivotY + (dy - 12);
          if (sx < 0 || sx >= size || sy < 0 || sy >= size) continue;
          const sp = sy * size + sx;
          if (!mask[sp]) continue;
          const si = sp * 4;
          const di = (dy * 64 + dx) * 4;
          out.data[di] = srcPx[si];
          out.data[di + 1] = srcPx[si + 1];
          out.data[di + 2] = srcPx[si + 2];
          out.data[di + 3] = srcPx[si + 3];
        }
      }
      ctx.putImageData(out, 0, 0);
      return finalizePixelTexture(c);
    };

    const leftArmTex = buildHandTexture(leftMask, 104, 151);
    const rightArmTex = buildHandTexture(rightMask, 152, 151);

    onReady({
      bodyTex: finalizePixelTexture(bodyC),
      leftArmTex,
      rightArmTex,
      fullTex: finalizePixelTexture(srcC),
      isLoadedImage: true,
    });
  };
  img.src = url;
}

/**
 * Loads the dedicated extreme low-angle colossal Title Screen Giantess sprite,
 * stripping both exterior white AND the two enclosed elbow-waist white pockets
 * while keeping her white blouse, cuffs, and red armband white circle intact.
 */
export function loadTitleGiantessTexture(
  url: string,
  onReady: (texture: THREE.CanvasTexture) => void,
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const w = 384;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    // Targeted seeds inside the two triangular white gaps between elbows and waist
    const elbowSeeds: Array<[number, number]> = [
      [w * 0.34, h * 0.235],
      [w * 0.36, h * 0.245],
      [w * 0.635, h * 0.24],
      [w * 0.655, h * 0.245],
    ];
    stripWhiteBackground(imgData.data, w, h, 224, elbowSeeds, true);
    ctx.putImageData(imgData, 0, 0);
    onReady(finalizePixelTexture(canvas));
  };
  img.src = url;
}


