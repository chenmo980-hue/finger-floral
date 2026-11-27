import { FinishType, PolishOverlayType } from './types';

const TEX_W = 256;
const TEX_H = 340;

interface CrackleTexturePair {
  creviceCanvas: HTMLCanvasElement;
  rimCanvas: HTMLCanvasElement;
}

interface DewdropTexturePair {
  shadowCanvas: HTMLCanvasElement;
  highlightCanvas: HTMLCanvasElement;
}

interface AuroraHoloTexturePair {
  veilCanvas: HTMLCanvasElement;
  sparkleCanvas: HTMLCanvasElement;
}

interface CachedTextureBank {
  lacquerFlow: HTMLCanvasElement;
  matteGrain: HTMLCanvasElement;
  pearlMica: HTMLCanvasElement;
  cateyeGrain: HTMLCanvasElement;
  crackle: CrackleTexturePair;
  dewdrop: DewdropTexturePair;
  overlayCrackle: CrackleTexturePair;
  overlayQuicksand: HTMLCanvasElement;
  overlayAuroraHolo: AuroraHoloTexturePair;
}

let textureBankCache: CachedTextureBank | null = null;

function createOffscreen(w = TEX_W, h = TEX_H): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Deterministic PRNG (Mulberry32) so procedural Canvas textures are 100% stable across frames & sessions */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 1. Universal Micro-Lacquer Self-Leveling Enamel Texture
 * Subtle vertical polish leveling micro-streaks & organic resin sheen micro-variation.
 */
function buildLacquerFlowTexture(): HTMLCanvasElement {
  const canvas = createOffscreen();
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(10139);

  // Neutral mid-gray base for clean 'soft-light' / 'overlay' compositing
  ctx.fillStyle = 'rgb(128, 128, 128)';
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  // Subtle longitudinal gel-leveling bands
  for (let i = 0; i < 64; i++) {
    const x = rand() * TEX_W;
    const width = 1.2 + rand() * 4.5;
    const isLight = rand() > 0.48;
    const alpha = 0.04 + rand() * 0.08;
    const grad = ctx.createLinearGradient(x, 0, x, TEX_H);
    grad.addColorStop(0, isLight ? `rgba(255,255,255,0)` : `rgba(30,20,24,0)`);
    grad.addColorStop(0.25, isLight ? `rgba(255,255,255,${alpha.toFixed(3)})` : `rgba(30,20,24,${alpha.toFixed(3)})`);
    grad.addColorStop(0.75, isLight ? `rgba(255,255,255,${(alpha * 0.85).toFixed(3)})` : `rgba(30,20,24,${(alpha * 0.85).toFixed(3)})`);
    grad.addColorStop(1, isLight ? `rgba(255,255,255,0)` : `rgba(30,20,24,0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, width, TEX_H);
  }

  // Ultra-fine enamel micro-speckle
  const img = ctx.getImageData(0, 0, TEX_W, TEX_H);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * 14;
    data[i] = Math.max(0, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * 2. Frosted Velvet Matte Silica Micro-Grain Texture ("磨砂")
 * Dual-octave procedural silica powder roughness + soft satin micro-diffusion.
 */
function buildMatteGrainTexture(): HTMLCanvasElement {
  const canvas = createOffscreen();
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(28411);

  const img = ctx.createImageData(TEX_W, TEX_H);
  const data = img.data;

  // Pre-build a coarse 32x44 velvet blotch field for organic micro-clouding
  const cw = 32;
  const ch = 44;
  const coarse = new Float32Array(cw * ch);
  for (let i = 0; i < coarse.length; i++) {
    coarse[i] = (rand() - 0.5) * 28;
  }

  for (let y = 0; y < TEX_H; y++) {
    const gy = (y / TEX_H) * (ch - 1);
    const y0 = Math.floor(gy);
    const y1 = Math.min(ch - 1, y0 + 1);
    const fy = gy - y0;
    for (let x = 0; x < TEX_W; x++) {
      const gx = (x / TEX_W) * (cw - 1);
      const x0 = Math.floor(gx);
      const x1 = Math.min(cw - 1, x0 + 1);
      const fx = gx - x0;

      const c00 = coarse[y0 * cw + x0];
      const c10 = coarse[y0 * cw + x1];
      const c01 = coarse[y1 * cw + x0];
      const c11 = coarse[y1 * cw + x1];
      const lowFreq = (c00 * (1 - fx) + c10 * fx) * (1 - fy) + (c01 * (1 - fx) + c11 * fx) * fy;

      // Fine silica powder micro-grain (warm-balanced high-frequency stipple)
      const fine = (rand() + rand() - 1) * 56;
      const microCrystal = rand() > 0.965 ? 36 : rand() < 0.03 ? -32 : 0;

      const val = Math.max(0, Math.min(255, Math.round(128 + lowFreq * 0.72 + fine + microCrystal)));
      const idx = (y * TEX_W + x) * 4;
      data[idx] = Math.min(255, val + 2);
      data[idx + 1] = val;
      data[idx + 2] = Math.max(0, val - 1);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * 3. Iridescent Pearl Micro-Mica Shimmer Texture ("细腻珠光")
 */
function buildPearlMicaTexture(): HTMLCanvasElement {
  const canvas = createOffscreen();
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(41777);

  ctx.clearRect(0, 0, TEX_W, TEX_H);

  // Soft opalescent silk ribbons
  for (let i = 0; i < 16; i++) {
    const x = rand() * TEX_W;
    const y = rand() * TEX_H;
    const rx = 26 + rand() * 58;
    const ry = 42 + rand() * 88;
    const g = ctx.createRadialGradient(x, y, 2, x, y, Math.max(rx, ry));
    const tint = i % 3 === 0 ? '255, 226, 245' : i % 3 === 1 ? '218, 244, 255' : '255, 248, 232';
    g.addColorStop(0, `rgba(${tint}, 0.24)`);
    g.addColorStop(1, `rgba(${tint}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dense fine mother-of-pearl mica platelets
  for (let i = 0; i < 420; i++) {
    const x = rand() * TEX_W;
    const y = rand() * TEX_H;
    const r = 0.65 + rand() * 1.65;
    const tint = i % 4 === 0 ? '#FFE2F4' : i % 4 === 1 ? '#DDF3FF' : i % 4 === 2 ? '#FFF6E3' : '#FFFFFF';
    ctx.fillStyle = tint;
    ctx.globalAlpha = 0.22 + rand() * 0.56;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.2, r * 0.85, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return canvas;
}

/**
 * 4. Cat-Eye Magnetic Crystalline Powder Texture ("梦幻猫眼")
 */
function buildCateyeGrainTexture(): HTMLCanvasElement {
  const canvas = createOffscreen();
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(55219);

  ctx.clearRect(0, 0, TEX_W, TEX_H);

  // Fine magnetically aligned metallic micro-filaments & diamond sparks
  for (let i = 0; i < 520; i++) {
    const x = rand() * TEX_W;
    const y = rand() * TEX_H;
    const len = 2.2 + rand() * 6.5;
    const alpha = 0.16 + rand() * 0.54;
    ctx.strokeStyle = i % 3 === 0 ? `rgba(255,255,255,${alpha.toFixed(3)})` : `rgba(225,214,255,${alpha.toFixed(3)})`;
    ctx.lineWidth = 0.7 + rand() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x - len * 0.5, y + len * 0.22);
    ctx.lineTo(x + len * 0.5, y - len * 0.22);
    ctx.stroke();
  }
  return canvas;
}

/**
 * 5. Organic Crackle Glaze / Ice-Crack Polish Texture Pair ("裂纹")
 * Generates Voronoi-inspired natural fracture fissures + branching hairline cracks:
 * - creviceCanvas (composited via 'multiply'): deep recessed glaze valleys + subtle facet tone shifts
 * - rimCanvas (composited via 'screen'): raised curled lacquer edges catching studio rim light
 */
function buildCrackleTexturePair(): CrackleTexturePair {
  const creviceCanvas = createOffscreen();
  const rimCanvas = createOffscreen();
  const cCtx = creviceCanvas.getContext('2d')!;
  const rCtx = rimCanvas.getContext('2d')!;
  const rand = mulberry32(73917);

  // White base for 'multiply' crevice map (white = transparent in multiply)
  cCtx.fillStyle = '#FFFFFF';
  cCtx.fillRect(0, 0, TEX_W, TEX_H);
  rCtx.clearRect(0, 0, TEX_W, TEX_H);

  // Generate jittered Voronoi seed sites across the nail UV canvas
  const cols = 5;
  const rows = 7;
  const cellW = TEX_W / cols;
  const cellH = TEX_H / rows;
  const sites: { x: number; y: number; shade: number }[] = [];

  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      sites.push({
        x: (c + 0.18 + rand() * 0.64) * cellW,
        y: (r + 0.18 + rand() * 0.64) * cellH,
        shade: 0.94 + rand() * 0.06,
      });
    }
  }

  // Compute organic distance-to-Voronoi-edge field with domain warping so cracks look like real dried enamel
  const creviceImg = cCtx.getImageData(0, 0, TEX_W, TEX_H);
  const rimImg = rCtx.createImageData(TEX_W, TEX_H);
  const cData = creviceImg.data;
  const rData = rimImg.data;

  // Store normalized edge distance field so we can derive directional bevel highlight
  const crackMask = new Float32Array(TEX_W * TEX_H);

  for (let y = 0; y < TEX_H; y++) {
    for (let x = 0; x < TEX_W; x++) {
      // Smooth organic domain warp for realistic jagged crackle edges
      const warpX =
        x +
        Math.sin(y * 0.075 + x * 0.025) * 4.2 +
        Math.sin(y * 0.19 - x * 0.11) * 1.7;
      const warpY =
        y +
        Math.cos(x * 0.082 - y * 0.03) * 4.4 +
        Math.cos(x * 0.21 + y * 0.13) * 1.6;

      let d1 = 1e9;
      let d2 = 1e9;
      let nearestShade = 1;
      for (let i = 0; i < sites.length; i++) {
        const s = sites[i];
        const dx = warpX - s.x;
        const dy = warpY - s.y;
        const dist = Math.hypot(dx, dy);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
          nearestShade = s.shade;
        } else if (dist < d2) {
          d2 = dist;
        }
      }

      const edgeDist = d2 - d1;
      // Primary fracture width varies gently along the nail plate (wider near center/tip, finer near edges)
      const widthMod = 2.6 + Math.sin(x * 0.055 + y * 0.04) * 1.1;
      let crack = 0;
      if (edgeDist < widthMod) {
        const t = 1 - edgeDist / widthMod;
        crack = t * t * (3 - 2 * t); // smoothstep
      }
      crackMask[y * TEX_W + x] = crack;

      // Darken crevice valleys + subtle porcelain facet shade variation
      const shadeVal = nearestShade * (1 - crack * 0.78);
      const rCol = Math.round(Math.max(36, Math.min(255, shadeVal * 255)));
      const gCol = Math.round(Math.max(26, Math.min(255, shadeVal * 248)));
      const bCol = Math.round(Math.max(30, Math.min(255, shadeVal * 252)));
      const idx = (y * TEX_W + x) * 4;
      cData[idx] = rCol;
      cData[idx + 1] = gCol;
      cData[idx + 2] = bCol;
      cData[idx + 3] = 255;
    }
  }

  // Derive raised curled-lacquer specular rim along lower-right sides of every fracture (top-left lighting)
  for (let y = 2; y < TEX_H - 2; y++) {
    for (let x = 2; x < TEX_W - 2; x++) {
      const cur = crackMask[y * TEX_W + x];
      const upLeft = crackMask[(y - 2) * TEX_W + (x - 2)];
      const upLeftNear = crackMask[(y - 1) * TEX_W + (x - 1)];
      const rim = Math.max(0, (upLeft * 0.65 + upLeftNear * 0.55) - cur * 1.15);
      if (rim > 0.06) {
        const alpha = Math.min(235, Math.round(rim * 260));
        const idx = (y * TEX_W + x) * 4;
        rData[idx] = 255;
        rData[idx + 1] = 249;
        rData[idx + 2] = 246;
        rData[idx + 3] = alpha;
      }
    }
  }

  cCtx.putImageData(creviceImg, 0, 0);
  rCtx.putImageData(rimImg, 0, 0);

  // Add fine secondary ice-crack hairline branches for delicate ceramic glaze realism
  cCtx.save();
  rCtx.save();
  cCtx.lineCap = 'round';
  rCtx.lineCap = 'round';
  for (let b = 0; b < 22; b++) {
    let px = 22 + rand() * (TEX_W - 44);
    let py = 24 + rand() * (TEX_H - 48);
    let angle = rand() * Math.PI * 2;
    const segs = 3 + Math.floor(rand() * 4);
    const pts: { x: number; y: number }[] = [{ x: px, y: py }];
    for (let s = 0; s < segs; s++) {
      angle += (rand() - 0.5) * 0.95;
      const step = 8 + rand() * 14;
      px += Math.cos(angle) * step;
      py += Math.sin(angle) * step;
      pts.push({ x: px, y: py });
    }

    cCtx.strokeStyle = 'rgba(58, 40, 44, 0.42)';
    cCtx.lineWidth = 0.85 + rand() * 0.65;
    cCtx.beginPath();
    pts.forEach((pt, idx) => (idx === 0 ? cCtx.moveTo(pt.x, pt.y) : cCtx.lineTo(pt.x, pt.y)));
    cCtx.stroke();

    rCtx.strokeStyle = 'rgba(255, 252, 250, 0.44)';
    rCtx.lineWidth = 0.75;
    rCtx.beginPath();
    pts.forEach((pt, idx) =>
      idx === 0 ? rCtx.moveTo(pt.x + 1.1, pt.y + 1.1) : rCtx.lineTo(pt.x + 1.1, pt.y + 1.1)
    );
    rCtx.stroke();
  }
  cCtx.restore();
  rCtx.restore();

  return { creviceCanvas, rimCanvas };
}

/**
 * 6. 3D Optical Water-Droplet / Dewdrop Texture Pair ("水滴")
 * Renders an organic multi-scale cluster of translucent convex water droplets with:
 * - shadowCanvas ('multiply'): soft directional cast shadows + upper-left meniscus refraction shading
 * - highlightCanvas ('source-over'/'screen'): bright lower-right focused caustic light pools + sharp top-left specular catchlights
 */
function buildDewdropTexturePair(): DewdropTexturePair {
  const shadowCanvas = createOffscreen();
  const highlightCanvas = createOffscreen();
  const sCtx = shadowCanvas.getContext('2d')!;
  const hCtx = highlightCanvas.getContext('2d')!;

  // White base for clean 'multiply' shadow/refraction compositing
  sCtx.fillStyle = '#FFFFFF';
  sCtx.fillRect(0, 0, TEX_W, TEX_H);
  hCtx.clearRect(0, 0, TEX_W, TEX_H);

  interface DropSpec {
    nx: number; // 0..1 across TEX_W
    ny: number; // 0..1 across TEX_H
    rx: number;
    ry: number;
    rot: number;
  }

  // Hand-curated natural morning-dew cluster inset cleanly within all 5 nail shapes
  const drops: DropSpec[] = [
    // 2 hero plump translucent teardrops
    { nx: 0.44, ny: 0.44, rx: 18, ry: 22.5, rot: -0.06 },
    { nx: 0.62, ny: 0.64, rx: 14.5, ry: 17.5, rot: 0.08 },
    // 5 medium organic round droplets
    { nx: 0.34, ny: 0.67, rx: 11, ry: 12.2, rot: -0.1 },
    { nx: 0.63, ny: 0.34, rx: 10, ry: 11.4, rot: 0.05 },
    { nx: 0.48, ny: 0.77, rx: 9.2, ry: 10.4, rot: 0.02 },
    { nx: 0.33, ny: 0.36, rx: 8.4, ry: 9.2, rot: -0.08 },
    { nx: 0.56, ny: 0.51, rx: 7.4, ry: 8.1, rot: 0.12 },
    // 9 delicate micro-mist beads for photorealistic scale hierarchy
    { nx: 0.51, ny: 0.27, rx: 5.8, ry: 6.3, rot: 0 },
    { nx: 0.39, ny: 0.56, rx: 5.2, ry: 5.5, rot: 0.1 },
    { nx: 0.68, ny: 0.5, rx: 5.4, ry: 5.9, rot: -0.04 },
    { nx: 0.28, ny: 0.52, rx: 4.8, ry: 5.2, rot: 0 },
    { nx: 0.58, ny: 0.79, rx: 4.5, ry: 4.8, rot: 0.08 },
    { nx: 0.42, ny: 0.3, rx: 4.4, ry: 4.7, rot: -0.12 },
    { nx: 0.7, ny: 0.73, rx: 4.2, ry: 4.5, rot: 0.05 },
    { nx: 0.29, ny: 0.78, rx: 3.9, ry: 4.2, rot: -0.06 },
    { nx: 0.48, ny: 0.63, rx: 3.6, ry: 3.9, rot: 0.02 },
  ];

  for (const d of drops) {
    const cx = d.nx * TEX_W;
    const cy = d.ny * TEX_H;
    const rx = d.rx;
    const ry = d.ry;

    // A. Shadow & Meniscus Refraction Pass (multiply canvas)
    sCtx.save();
    sCtx.translate(cx, cy);
    sCtx.rotate(d.rot);

    // 1) Directional cast shadow offset to lower-right (top-left studio key light)
    const shGrad = sCtx.createRadialGradient(rx * 0.32, ry * 0.34, rx * 0.1, rx * 0.32, ry * 0.34, Math.max(rx, ry) * 1.18);
    shGrad.addColorStop(0, 'rgba(64, 44, 52, 0.52)');
    shGrad.addColorStop(0.58, 'rgba(72, 50, 58, 0.32)');
    shGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    sCtx.fillStyle = shGrad;
    sCtx.beginPath();
    sCtx.ellipse(rx * 0.3, ry * 0.32, rx * 1.08, ry * 1.06, 0, 0, Math.PI * 2);
    sCtx.fill();

    // 2) Internal top-left meniscus dark refraction crescent inside the droplet dome
    sCtx.save();
    sCtx.beginPath();
    sCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    sCtx.clip();

    const innerDark = sCtx.createRadialGradient(-rx * 0.36, -ry * 0.34, rx * 0.08, -rx * 0.18, -ry * 0.16, Math.max(rx, ry) * 1.08);
    innerDark.addColorStop(0, 'rgba(68, 48, 58, 0.44)');
    innerDark.addColorStop(0.52, 'rgba(92, 68, 78, 0.16)');
    innerDark.addColorStop(1, 'rgba(255, 255, 255, 0)');
    sCtx.fillStyle = innerDark;
    sCtx.fillRect(-rx * 1.2, -ry * 1.2, rx * 2.4, ry * 2.4);

    // Subtle crisp dark edge contact ring
    sCtx.strokeStyle = 'rgba(76, 52, 62, 0.38)';
    sCtx.lineWidth = Math.max(0.85, rx * 0.085);
    sCtx.beginPath();
    sCtx.ellipse(0, 0, rx - 0.5, ry - 0.5, 0, 0, Math.PI * 2);
    sCtx.stroke();
    sCtx.restore();
    sCtx.restore();

    // B. Caustic Focus & Specular Catchlight Pass (highlight canvas)
    hCtx.save();
    hCtx.translate(cx, cy);
    hCtx.rotate(d.rot);

    // 1) Focused lower-right caustic light pool (the convex lens effect that makes dewdrops look 3D!)
    const caustic = hCtx.createRadialGradient(
      rx * 0.28,
      ry * 0.34,
      rx * 0.05,
      rx * 0.24,
      ry * 0.3,
      Math.max(rx, ry) * 0.86
    );
    caustic.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
    caustic.addColorStop(0.45, 'rgba(246, 251, 255, 0.38)');
    caustic.addColorStop(1, 'rgba(255, 255, 255, 0)');
    hCtx.fillStyle = caustic;
    hCtx.beginPath();
    hCtx.ellipse(0, 0, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
    hCtx.fill();

    // 2) Luminous lower-right inner crescent bounce arc
    hCtx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    hCtx.lineWidth = Math.max(0.9, rx * 0.11);
    hCtx.lineCap = 'round';
    hCtx.beginPath();
    hCtx.ellipse(0, 0, rx * 0.78, ry * 0.78, 0, 0.18, Math.PI * 0.54);
    hCtx.stroke();

    // 3) Crisp pure-white top-left specular catchlight dot + secondary pinhole sparkle
    hCtx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    hCtx.beginPath();
    hCtx.ellipse(-rx * 0.34, -ry * 0.34, Math.max(1.2, rx * 0.24), Math.max(0.9, ry * 0.16), -0.52, 0, Math.PI * 2);
    hCtx.fill();

    if (rx >= 7) {
      hCtx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      hCtx.beginPath();
      hCtx.arc(-rx * 0.14, -ry * 0.52, Math.max(0.8, rx * 0.085), 0, Math.PI * 2);
      hCtx.fill();
    }

    hCtx.restore();
  }

  return { shadowCanvas, highlightCanvas };
}

/**
 * 7. Polish Overlay Texture A: Delicate Fine-Vein Crackle Lacquer ("裂纹漆"叠色纹理)
 * Finer, subtler porcelain craquelure overlay crafted to layer over any base polish color
 * without overwhelming the hue, adding airy micro-fractures and delicate gilded-pearl rims.
 */
function buildOverlayCracklePair(): CrackleTexturePair {
  const creviceCanvas = createOffscreen();
  const rimCanvas = createOffscreen();
  const cCtx = creviceCanvas.getContext('2d')!;
  const rCtx = rimCanvas.getContext('2d')!;
  const rand = mulberry32(81937);

  cCtx.fillStyle = 'rgb(252, 249, 247)';
  cCtx.fillRect(0, 0, TEX_W, TEX_H);
  rCtx.clearRect(0, 0, TEX_W, TEX_H);

  // Build subtle organic Voronoi-like polygonal crack cells via jittered grid
  const cols = 6;
  const rows = 8;
  const pts: { x: number; y: number }[][] = [];
  for (let r = 0; r <= rows; r++) {
    const rowArr: { x: number; y: number }[] = [];
    for (let c = 0; c <= cols; c++) {
      const baseX = (c / cols) * TEX_W;
      const baseY = (r / rows) * TEX_H;
      const jx = (rand() - 0.5) * (TEX_W / cols) * 0.68;
      const jy = (rand() - 0.5) * (TEX_H / rows) * 0.68;
      rowArr.push({ x: baseX + jx, y: baseY + jy });
    }
    pts.push(rowArr);
  }

  const drawFissure = (x0: number, y0: number, x1: number, y1: number, weight: number) => {
    const mx = (x0 + x1) * 0.5 + (rand() - 0.5) * 9;
    const my = (y0 + y1) * 0.5 + (rand() - 0.5) * 9;

    // Fine dark lacquer separation line
    cCtx.save();
    cCtx.lineCap = 'round';
    cCtx.strokeStyle = `rgba(68, 44, 42, ${(0.36 + rand() * 0.24).toFixed(3)})`;
    cCtx.lineWidth = weight;
    cCtx.beginPath();
    cCtx.moveTo(x0, y0);
    cCtx.quadraticCurveTo(mx, my, x1, y1);
    cCtx.stroke();

    // Inner hairline core
    cCtx.strokeStyle = `rgba(38, 22, 24, ${(0.28 + rand() * 0.18).toFixed(3)})`;
    cCtx.lineWidth = Math.max(0.55, weight * 0.45);
    cCtx.stroke();
    cCtx.restore();

    // Subtle raised pearl-champagne bevel catchlight on one edge
    rCtx.save();
    rCtx.lineCap = 'round';
    rCtx.strokeStyle = `rgba(255, 246, 232, ${(0.42 + rand() * 0.28).toFixed(3)})`;
    rCtx.lineWidth = Math.max(0.7, weight * 0.58);
    rCtx.beginPath();
    rCtx.moveTo(x0 + 1.1, y0 + 0.9);
    rCtx.quadraticCurveTo(mx + 1.1, my + 0.9, x1 + 1.1, y1 + 0.9);
    rCtx.stroke();
    rCtx.restore();
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p00 = pts[r][c];
      const p10 = pts[r][c + 1];
      const p01 = pts[r + 1][c];
      const p11 = pts[r + 1][c + 1];
      if (rand() < 0.88) drawFissure(p00.x, p00.y, p10.x, p10.y, 1.1 + rand() * 1.1);
      if (rand() < 0.88) drawFissure(p00.x, p00.y, p01.x, p01.y, 1.1 + rand() * 1.1);
      if (rand() < 0.45) {
        drawFissure(p00.x, p00.y, p11.x, p11.y, 0.85 + rand() * 0.85);
      } else if (rand() < 0.35) {
        drawFissure(p10.x, p10.y, p01.x, p01.y, 0.85 + rand() * 0.85);
      }
    }
  }

  return { creviceCanvas, rimCanvas };
}

/**
 * 8. Polish Overlay Texture B: Flowing Quicksand Micro-Granules ("流沙颗粒"叠色纹理)
 * Delicate drifting streams of champagne-gold, ivory-quartz, and rose-mica micro-sand grains.
 */
function buildOverlayQuicksandTexture(): HTMLCanvasElement {
  const canvas = createOffscreen();
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(92741);

  ctx.clearRect(0, 0, TEX_W, TEX_H);

  // Soft curved drifting sand-dune shimmer ribbons
  for (let s = 0; s < 14; s++) {
    const startY = (s / 14) * TEX_H + (rand() - 0.5) * 26;
    const amp = 14 + rand() * 22;
    const phase = rand() * Math.PI * 2;
    ctx.save();
    ctx.strokeStyle =
      s % 2 === 0 ? 'rgba(255, 240, 206, 0.16)' : 'rgba(244, 212, 162, 0.14)';
    ctx.lineWidth = 5 + rand() * 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = -10; x <= TEX_W + 10; x += 16) {
      const y = startY + Math.sin(x * 0.022 + phase) * amp;
      if (x === -10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Dense fine-grained mineral quartz & gold-sand specks flowing along diagonal currents
  const palette = [
    'rgba(255, 250, 236, 0.92)',
    'rgba(248, 224, 174, 0.88)',
    'rgba(232, 192, 126, 0.84)',
    'rgba(255, 236, 214, 0.86)',
    'rgba(206, 162, 108, 0.68)',
  ];

  for (let i = 0; i < 1500; i++) {
    const x = rand() * TEX_W;
    // Slight organic flow clustering along gentle S-waves
    const waveBias = Math.sin(x * 0.028 + (i % 5) * 1.1) * 18;
    const y = ((rand() * TEX_H + waveBias) % TEX_H + TEX_H) % TEX_H;
    const r = 0.55 + Math.pow(rand(), 2.2) * 1.95;
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.globalAlpha = 0.32 + rand() * 0.62;
    ctx.beginPath();
    ctx.ellipse(x, y, r * (0.85 + rand() * 0.5), r * (0.7 + rand() * 0.45), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp bright champagne star-glints embedded in the fine sand
  for (let k = 0; k < 42; k++) {
    const gx = rand() * TEX_W;
    const gy = rand() * TEX_H;
    const sr = 2.0 + rand() * 2.8;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.fillStyle = k % 3 === 0 ? '#FFFFFF' : '#FFF1C8';
    ctx.globalAlpha = 0.62 + rand() * 0.34;
    ctx.beginPath();
    ctx.moveTo(0, -sr);
    ctx.lineTo(sr * 0.28, -sr * 0.28);
    ctx.lineTo(sr, 0);
    ctx.lineTo(sr * 0.28, sr * 0.28);
    ctx.lineTo(0, sr);
    ctx.lineTo(-sr * 0.28, sr * 0.28);
    ctx.lineTo(-sr, 0);
    ctx.lineTo(-sr * 0.28, -sr * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  return canvas;
}

/**
 * 9. Polish Overlay Texture C: Aurora Holographic Laser Powder ("极光镭射粉"叠色纹理)
 * Sheer iridescent spectral veil + ultra-fine prismatic holographic micro-prism dust.
 */
function buildOverlayAuroraHoloPair(): AuroraHoloTexturePair {
  const veilCanvas = createOffscreen();
  const sparkleCanvas = createOffscreen();
  const vCtx = veilCanvas.getContext('2d')!;
  const sCtx = sparkleCanvas.getContext('2d')!;
  const rand = mulberry32(64823);

  // Diagonal prismatic aurora gradient wash (sheer translucent rose -> aqua -> violet -> champagne)
  const veilGrad = vCtx.createLinearGradient(0, 0, TEX_W, TEX_H);
  veilGrad.addColorStop(0, 'rgba(255, 192, 232, 0.52)');
  veilGrad.addColorStop(0.28, 'rgba(182, 244, 255, 0.56)');
  veilGrad.addColorStop(0.56, 'rgba(216, 196, 255, 0.58)');
  veilGrad.addColorStop(0.8, 'rgba(188, 255, 228, 0.5)');
  veilGrad.addColorStop(1, 'rgba(255, 220, 186, 0.52)');
  vCtx.fillStyle = veilGrad;
  vCtx.fillRect(0, 0, TEX_W, TEX_H);

  // Soft curved aurora light ribbon sweeping diagonally across the nail dome
  for (let b = 0; b < 3; b++) {
    const cx = TEX_W * (0.24 + b * 0.28);
    const cy = TEX_H * (0.28 + b * 0.22);
    const rg = vCtx.createRadialGradient(cx, cy, 4, cx, cy, TEX_W * 0.56);
    if (b === 0) {
      rg.addColorStop(0, 'rgba(176, 250, 255, 0.62)');
      rg.addColorStop(1, 'rgba(176, 250, 255, 0)');
    } else if (b === 1) {
      rg.addColorStop(0, 'rgba(244, 186, 255, 0.56)');
      rg.addColorStop(1, 'rgba(244, 186, 255, 0)');
    } else {
      rg.addColorStop(0, 'rgba(255, 236, 196, 0.52)');
      rg.addColorStop(1, 'rgba(255, 236, 196, 0)');
    }
    vCtx.fillStyle = rg;
    vCtx.fillRect(0, 0, TEX_W, TEX_H);
  }

  // Fine holographic laser-powder micro-prisms & spectral pinpoint sparkles
  const holoColors = [
    '#FFFFFF',
    '#B8F8FF',
    '#FFC2EC',
    '#D9C8FF',
    '#C4FFE6',
    '#FFF1BA',
  ];
  for (let i = 0; i < 920; i++) {
    const x = rand() * TEX_W;
    const y = rand() * TEX_H;
    const r = 0.5 + Math.pow(rand(), 2.4) * 1.7;
    sCtx.fillStyle = holoColors[Math.floor(rand() * holoColors.length)];
    sCtx.globalAlpha = 0.3 + rand() * 0.65;
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
  }

  // Prismatic 4-point laser star glints
  for (let k = 0; k < 46; k++) {
    const x = rand() * TEX_W;
    const y = rand() * TEX_H;
    const r = 2.4 + rand() * 3.8;
    const col = holoColors[Math.floor(rand() * holoColors.length)];
    sCtx.save();
    sCtx.translate(x, y);
    sCtx.rotate((rand() - 0.5) * 0.45);
    sCtx.globalAlpha = 0.68 + rand() * 0.3;
    sCtx.fillStyle = col;
    sCtx.beginPath();
    sCtx.moveTo(0, -r);
    sCtx.lineTo(r * 0.22, -r * 0.22);
    sCtx.lineTo(r, 0);
    sCtx.lineTo(r * 0.22, r * 0.22);
    sCtx.lineTo(0, r);
    sCtx.lineTo(-r * 0.22, r * 0.22);
    sCtx.lineTo(-r, 0);
    sCtx.lineTo(-r * 0.22, -r * 0.22);
    sCtx.closePath();
    sCtx.fill();
    sCtx.restore();
  }
  sCtx.globalAlpha = 1;

  return { veilCanvas, sparkleCanvas };
}

function getTextureBank(): CachedTextureBank | null {
  if (typeof document === 'undefined') return null;
  if (!textureBankCache) {
    textureBankCache = {
      lacquerFlow: buildLacquerFlowTexture(),
      matteGrain: buildMatteGrainTexture(),
      pearlMica: buildPearlMicaTexture(),
      cateyeGrain: buildCateyeGrainTexture(),
      crackle: buildCrackleTexturePair(),
      dewdrop: buildDewdropTexturePair(),
      overlayCrackle: buildOverlayCracklePair(),
      overlayQuicksand: buildOverlayQuicksandTexture(),
      overlayAuroraHolo: buildOverlayAuroraHoloPair(),
    };
  }
  return textureBankCache;
}

/**
 * Composites a cached procedural Canvas-texture overlay filter directly onto the clipped nail painting layer
 * to simulate realistic polish materiality (self-leveling gel sheen, frosted velvet matte grain,
 * ice-crackle lacquer network, 3D optical dewdrops, mother-of-pearl mica, and magnetic cat-eye crystal grain).
 */
export function drawNailTextureOverlayFilter(
  ctx: CanvasRenderingContext2D,
  uvX: number,
  uvY: number,
  uvW: number,
  uvH: number,
  finish: FinishType,
  cured: boolean,
  textureIntensity: number,
  macroDetail: number,
  coverage: number
): void {
  const bank = getTextureBank();
  if (!bank) return;

  const inten = Math.max(0.15, Math.min(1.0, textureIntensity));
  const hasPaint = coverage >= 4;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Universal subtle micro-lacquer surface texture on painted nails (organic gel-enamel realism)
  if (hasPaint && finish !== 'matte') {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = Math.min(0.28, (0.1 + macroDetail * 0.12) * (0.6 + inten * 0.4));
    ctx.drawImage(bank.lacquerFlow, uvX, uvY, uvW, uvH);
    ctx.restore();
  }

  if (finish === 'matte') {
    // Pass 1: Dual-octave silica micro-grain blended into underlying polish via 'overlay'
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = Math.min(0.76, (0.34 + inten * 0.36 + macroDetail * 0.14) * (cured ? 1.06 : 0.94));
    ctx.drawImage(bank.matteGrain, uvX, uvY, uvW, uvH);
    ctx.restore();

    // Pass 2: Soft frosted powder diffusion veil so deep pigments read as silky velvet rather than glossy plastic
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = Math.min(0.52, 0.22 + inten * 0.28);
    ctx.drawImage(bank.matteGrain, uvX, uvY, uvW, uvH);
    ctx.restore();
  } else if (finish === 'crackle') {
    // Pass 1: Recessed porcelain-lacquer fracture valleys + facet tone shifts ('multiply')
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = Math.min(0.92, (0.42 + inten * 0.5) * (cured ? 1.05 : 0.96));
    ctx.drawImage(bank.crackle.creviceCanvas, uvX, uvY, uvW, uvH);
    ctx.restore();

    // Pass 2: Raised curled-enamel bright specular bevel rim along fracture edges ('screen')
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.84, (0.36 + inten * 0.44 + macroDetail * 0.1) * (cured ? 1.08 : 0.92));
    ctx.drawImage(bank.crackle.rimCanvas, uvX, uvY, uvW, uvH);
    ctx.restore();
  } else if (finish === 'dewdrop') {
    // Pass 1: 3D droplet directional cast shadows & upper-left meniscus refraction ('multiply')
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = Math.min(0.9, 0.46 + inten * 0.44);
    ctx.drawImage(bank.dewdrop.shadowCanvas, uvX, uvY, uvW, uvH);
    ctx.restore();

    // Pass 2: Bright internal caustic lens glow + pinpoint specular catchlights ('source-over' + 'screen')
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.96, (0.52 + inten * 0.44) * (cured ? 1.06 : 0.95));
    ctx.drawImage(bank.dewdrop.highlightCanvas, uvX, uvY, uvW, uvH);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.min(0.68, 0.28 + inten * 0.36);
    ctx.drawImage(bank.dewdrop.highlightCanvas, uvX, uvY, uvW, uvH);
    ctx.restore();
  } else if (finish === 'pearl') {
    // Fine mother-of-pearl mica platelets layered cleanly over base pigment
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.62, (0.24 + inten * 0.34) * (hasPaint ? 1 : 0.72));
    ctx.drawImage(bank.pearlMica, uvX, uvY, uvW, uvH);
    ctx.restore();
  } else if (finish === 'cateye') {
    // Directional magnetic crystalline micro-filaments
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.58, (0.22 + inten * 0.32) * (hasPaint ? 1 : 0.72));
    ctx.drawImage(bank.cateyeGrain, uvX, uvY, uvW, uvH);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Composites a fine brush-applied Polish Overlay Texture ("叠色纹理") onto painted base polish:
 * - 'crackle': subtle porcelain crackle lacquer veins + champagne bevel rim
 * - 'quicksand': flowing champagne-gold & quartz micro-sand granules
 * - 'aurora-holo': sheer prismatic holographic aurora powder veil + laser micro-sparkle
 */
export function drawPolishOverlayTexture(
  ctx: CanvasRenderingContext2D,
  uvX: number,
  uvY: number,
  uvW: number,
  uvH: number,
  overlayType: PolishOverlayType,
  overlayStrength: number,
  textureIntensity: number,
  macroDetail: number,
  coverage: number,
  lightPhase = 0
): void {
  if (overlayType === 'none' || overlayStrength <= 0.02 || coverage < 4) return;
  const bank = getTextureBank();
  if (!bank) return;

  const strength = Math.max(0, Math.min(1, overlayStrength));
  const inten = Math.max(0.25, Math.min(1.0, textureIntensity));
  const weight = strength * (0.62 + inten * 0.38);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (overlayType === 'crackle') {
    // Pass 1: Delicate dark-glaze craquelure network ('multiply' preserves underlying polish color)
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = Math.min(0.84, (0.52 + macroDetail * 0.14) * weight);
    ctx.drawImage(bank.overlayCrackle.creviceCanvas, uvX, uvY, uvW, uvH);
    ctx.restore();

    // Pass 2: Fine warm pearl-champagne crack edge highlight ('screen')
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.72, (0.42 + macroDetail * 0.16) * weight);
    ctx.drawImage(bank.overlayCrackle.rimCanvas, uvX, uvY, uvW, uvH);
    ctx.restore();
  } else if (overlayType === 'quicksand') {
    // Pass 1: Subtle warm mineral sand shimmer ('screen')
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.88, (0.64 + macroDetail * 0.16) * weight);
    ctx.drawImage(bank.overlayQuicksand, uvX, uvY, uvW, uvH);
    ctx.restore();

    // Pass 2: Crisp fine-sand contrast depth ('overlay') so light colors also show rich sand texture
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = Math.min(0.56, (0.36 + macroDetail * 0.12) * weight);
    ctx.drawImage(bank.overlayQuicksand, uvX, uvY, uvW, uvH);
    ctx.restore();
  } else if (overlayType === 'aurora-holo') {
    // Subtle phase-coupled iridescent drift across the nail curve
    const shiftX = Math.sin(lightPhase * 1.4) * uvW * 0.04;
    const shiftY = Math.cos(lightPhase * 1.1) * uvH * 0.03;

    // Pass 1: Iridescent aurora spectral veil ('screen')
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.68, (0.48 + macroDetail * 0.1) * weight);
    ctx.drawImage(bank.overlayAuroraHolo.veilCanvas, uvX + shiftX, uvY + shiftY, uvW, uvH);
    ctx.restore();

    // Pass 2: Soft color-shift tint harmony ('soft-light') so pale & deep polishes both glow with aurora hues
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = Math.min(0.58, 0.42 * weight);
    ctx.drawImage(bank.overlayAuroraHolo.veilCanvas, uvX - shiftX * 0.5, uvY, uvW, uvH);
    ctx.restore();

    // Pass 3: Pinpoint holographic laser micro-prism sparkles ('screen')
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.92, (0.68 + macroDetail * 0.18) * weight);
    ctx.drawImage(bank.overlayAuroraHolo.sparkleCanvas, uvX, uvY, uvW, uvH);
    ctx.restore();
  }

  ctx.restore();
}
