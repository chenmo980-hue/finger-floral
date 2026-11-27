import {
  BraceletId,
  CharmType,
  FinishType,
  HandAccessories,
  HandCareState,
  HandPose,
  NailShape,
  PlacedCharm,
  PolishOverlayType,
  RingStyleId,
  SkinTone,
} from './types';
import {
  drawNailTextureOverlayFilter,
  drawPolishOverlayTexture,
} from './nailTextureFilters';
import type { NailWeatherOptics } from './weatherSystem';

export const WORLD_WIDTH = 1200;
export const WORLD_HEIGHT = 760;

export const NAIL_TEX_W = 360;
export const NAIL_TEX_H = 480;

/**
 * Canonical 1:1 Nail Texture UV Mapping Bounds in normalized nail-local space (nx = lx/w, ny = ly/h).
 * Shared identically across drawNailPlate rendering, SalonCanvas painting, and evaluator coverage scoring
 * so coatings align 1:1 with the fingertip and both lateral sidewalls with zero uncovered edge gaps.
 */
export const NAIL_UV_BOUNDS = {
  minX: -0.52,
  maxX: 0.52,
  width: 1.04,
  minY: -0.71,
  maxY: 0.55,
  height: 1.26,
} as const;

export function nailLocalToUV(nx: number, ny: number): { tx: number; ty: number } {
  return {
    tx: ((nx - NAIL_UV_BOUNDS.minX) / NAIL_UV_BOUNDS.width) * NAIL_TEX_W,
    ty: ((ny - NAIL_UV_BOUNDS.minY) / NAIL_UV_BOUNDS.height) * NAIL_TEX_H,
  };
}

export function uvToNailLocal(tx: number, ty: number): { nx: number; ny: number } {
  return {
    nx: (tx / NAIL_TEX_W) * NAIL_UV_BOUNDS.width + NAIL_UV_BOUNDS.minX,
    ny: (ty / NAIL_TEX_H) * NAIL_UV_BOUNDS.height + NAIL_UV_BOUNDS.minY,
  };
}

export interface FingerSpec {
  index: number;
  name: string;
  baseX: number;
  baseY: number;
  tipX: number;
  tipY: number;
  angleRad: number; // angle of nail pointing from cuticle -> tip (0 = straight up)
  fingerWidth: number;
  nailWidth: number;
  nailHeight: number;
  nailCenterX: number;
  nailCenterY: number;
  nailScaleX?: number;
  nailScaleY?: number;
  /** Optional calibrated ring placement anchor on the real photographic finger */
  ringX?: number;
  ringY?: number;
  ringHalfW?: number;
  ringAngle?: number;
  /** Draw order layer (higher draws on top for overlapping poses like finger-heart) */
  zOrder: number;
}

export interface NailRenderData {
  shape: NailShape;
  finish: FinishType;
  overlayTexture?: PolishOverlayType;
  overlayStrength?: number;
  cured: boolean;
  coverage?: number;
  polishCanvas: HTMLCanvasElement;
  artCanvas: HTMLCanvasElement;
  glitterCanvas: HTMLCanvasElement;
  charms: PlacedCharm[];
}

export interface WristCurveSpec {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
}

export interface CareZoneSpec {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

// Pixel-calibrated wrist bracelet curves matching exact 1200x760 skin contours of the hand artworks
export const POSE_WRIST_CURVES: Record<HandPose, WristCurveSpec> = {
  open: { x0: 530, y0: 642, cx: 603, cy: 656, x1: 676, y1: 640 },
  fist: { x0: 510, y0: 650, cx: 608, cy: 668, x1: 706, y1: 650 },
  heart: { x0: 510, y0: 650, cx: 608, cy: 668, x1: 706, y1: 650 },
  lotus: { x0: 530, y0: 642, cx: 603, cy: 656, x1: 676, y1: 640 },
  swan: { x0: 510, y0: 650, cx: 608, cy: 668, x1: 706, y1: 650 },
};

// Pixel-calibrated hand-care cream massage zones matching the master-illustrated AAA hand artworks
export const POSE_CARE_ZONES: Record<HandPose, CareZoneSpec> = {
  open: { cx: 600, cy: 485, rx: 120, ry: 175 },
  fist: { cx: 590, cy: 520, rx: 145, ry: 175 },
  heart: { cx: 590, cy: 520, rx: 145, ry: 175 },
  lotus: { cx: 600, cy: 485, rx: 120, ry: 175 },
  swan: { cx: 590, cy: 520, rx: 145, ry: 175 },
};

// 1. 摊开 (Open · 玉竹舒展 — pixel-verified 100% flush fit on art_hand_open)
const OPEN_FINGERS: FingerSpec[] = [
  {
    index: 0,
    name: '大拇指',
    baseX: 488,
    baseY: 465,
    tipX: 435,
    tipY: 312,
    angleRad: -0.21,
    fingerWidth: 38,
    nailWidth: 19,
    nailHeight: 48,
    nailCenterX: 439,
    nailCenterY: 335,
    nailScaleX: 0.88,
    nailScaleY: 1,
    zOrder: 0,
  },
  {
    index: 1,
    name: '食指',
    baseX: 542,
    baseY: 372,
    tipX: 531,
    tipY: 132,
    angleRad: -0.04,
    fingerWidth: 38,
    nailWidth: 26,
    nailHeight: 45,
    nailCenterX: 532,
    nailCenterY: 155,
    nailScaleX: 1,
    nailScaleY: 1,
    ringX: 539,
    ringY: 318,
    ringHalfW: 21.5,
    ringAngle: -0.07,
    zOrder: 1,
  },
  {
    index: 2,
    name: '中指',
    baseX: 603,
    baseY: 362,
    tipX: 610,
    tipY: 96,
    angleRad: 0.01,
    fingerWidth: 39,
    nailWidth: 28,
    nailHeight: 47,
    nailCenterX: 610,
    nailCenterY: 119,
    nailScaleX: 1,
    nailScaleY: 1,
    ringX: 604,
    ringY: 306,
    ringHalfW: 21.8,
    ringAngle: 0.01,
    zOrder: 2,
  },
  {
    index: 3,
    name: '无名指',
    baseX: 662,
    baseY: 375,
    tipX: 690,
    tipY: 134,
    angleRad: 0.08,
    fingerWidth: 37,
    nailWidth: 27,
    nailHeight: 46,
    nailCenterX: 688,
    nailCenterY: 157,
    nailScaleX: 1,
    nailScaleY: 1,
    ringX: 666,
    ringY: 320,
    ringHalfW: 20.8,
    ringAngle: 0.13,
    zOrder: 3,
  },
  {
    index: 4,
    name: '小拇指',
    baseX: 704,
    baseY: 412,
    tipX: 762,
    tipY: 230,
    angleRad: 0.22,
    fingerWidth: 32,
    nailWidth: 22,
    nailHeight: 41,
    nailCenterX: 758,
    nailCenterY: 249,
    nailScaleX: 1,
    nailScaleY: 1,
    ringX: 721,
    ringY: 356,
    ringHalfW: 18.2,
    ringAngle: 0.29,
    zOrder: 4,
  },
];

// 2. 握拳 (Fist · 珠玉轻握 — pixel-verified 100% flush fit on art_hand_fist)
const FIST_FINGERS: FingerSpec[] = [
  {
    index: 0,
    name: '大拇指',
    baseX: 462,
    baseY: 390,
    tipX: 456,
    tipY: 200,
    angleRad: 0.1,
    fingerWidth: 46,
    nailWidth: 16,
    nailHeight: 62,
    nailCenterX: 454,
    nailCenterY: 234,
    nailScaleX: 0.86,
    nailScaleY: 1,
    zOrder: 5,
  },
  {
    index: 1,
    name: '食指',
    baseX: 540,
    baseY: 185,
    tipX: 541,
    tipY: 330,
    angleRad: Math.PI + 0.01,
    fingerWidth: 56,
    nailWidth: 33,
    nailHeight: 52,
    nailCenterX: 541,
    nailCenterY: 299,
    nailScaleX: 1,
    nailScaleY: 1,
    ringX: 540,
    ringY: 236,
    ringHalfW: 26.5,
    ringAngle: 0.02,
    zOrder: 1,
  },
  {
    index: 2,
    name: '中指',
    baseX: 610,
    baseY: 208,
    tipX: 584,
    tipY: 408,
    angleRad: Math.PI + 0.05,
    fingerWidth: 54,
    nailWidth: 32,
    nailHeight: 53,
    nailCenterX: 585,
    nailCenterY: 376,
    nailScaleX: 1,
    nailScaleY: 1,
    ringX: 604,
    ringY: 280,
    ringHalfW: 25.5,
    ringAngle: 0.18,
    zOrder: 2,
  },
  {
    index: 3,
    name: '无名指',
    baseX: 668,
    baseY: 248,
    tipX: 628,
    tipY: 439,
    angleRad: Math.PI + 0.1,
    fingerWidth: 50,
    nailWidth: 31,
    nailHeight: 52,
    nailCenterX: 631,
    nailCenterY: 408,
    nailScaleX: 1,
    nailScaleY: 1,
    ringX: 651,
    ringY: 318,
    ringHalfW: 22.2,
    ringAngle: 0.26,
    zOrder: 3,
  },
  {
    index: 4,
    name: '小拇指',
    baseX: 720,
    baseY: 305,
    tipX: 668,
    tipY: 434,
    angleRad: Math.PI + 0.25,
    fingerWidth: 44,
    nailWidth: 27,
    nailHeight: 42,
    nailCenterX: 674,
    nailCenterY: 409,
    nailScaleX: 1,
    nailScaleY: 1,
    ringX: 695,
    ringY: 352,
    ringHalfW: 18.2,
    ringAngle: 0.4,
    zOrder: 4,
  },
];

// 3. 比心 (Heart · 指尖比心 — pixel-verified 100% flush fit on art_hand_heart_v2)
const HEART_FINGERS: FingerSpec[] = [
  {
    index: 0,
    name: '大拇指',
    baseX: 520,
    baseY: 315,
    tipX: 636,
    tipY: 152,
    angleRad: 0.76,
    fingerWidth: 48,
    nailWidth: 26,
    nailHeight: 50,
    nailCenterX: 616,
    nailCenterY: 175,
    nailScaleX: 0.94,
    nailScaleY: 1,
    zOrder: 5,
  },
  {
    index: 1,
    name: '食指',
    baseX: 556,
    baseY: 240,
    tipX: 523,
    tipY: 154,
    angleRad: 0.14,
    fingerWidth: 46,
    nailWidth: 25,
    nailHeight: 14,
    nailCenterX: 523,
    nailCenterY: 158,
    nailScaleX: 0.96,
    nailScaleY: 0.45,
    zOrder: 1,
  },
  {
    index: 2,
    name: '中指',
    baseX: 610,
    baseY: 240,
    tipX: 584,
    tipY: 408,
    angleRad: Math.PI + 0.05,
    fingerWidth: 52,
    nailWidth: 32,
    nailHeight: 53,
    nailCenterX: 586,
    nailCenterY: 376,
    nailScaleX: 1,
    nailScaleY: 1,
    ringX: 599,
    ringY: 298,
    ringHalfW: 24.0,
    ringAngle: 0.25,
    zOrder: 2,
  },
  {
    index: 3,
    name: '无名指',
    baseX: 668,
    baseY: 252,
    tipX: 628,
    tipY: 439,
    angleRad: Math.PI + 0.1,
    fingerWidth: 50,
    nailWidth: 31,
    nailHeight: 52,
    nailCenterX: 631,
    nailCenterY: 408,
    nailScaleX: 1,
    nailScaleY: 1,
    ringX: 651,
    ringY: 318,
    ringHalfW: 21.8,
    ringAngle: 0.26,
    zOrder: 3,
  },
  {
    index: 4,
    name: '小拇指',
    baseX: 720,
    baseY: 305,
    tipX: 668,
    tipY: 434,
    angleRad: Math.PI + 0.25,
    fingerWidth: 44,
    nailWidth: 27,
    nailHeight: 42,
    nailCenterX: 674,
    nailCenterY: 409,
    nailScaleX: 1,
    nailScaleY: 1,
    ringX: 695,
    ringY: 352,
    ringHalfW: 19.0,
    ringAngle: 0.4,
    zOrder: 4,
  },
];

export const POSE_FINGERS: Record<HandPose, FingerSpec[]> = {
  open: OPEN_FINGERS,
  fist: FIST_FINGERS,
  heart: HEART_FINGERS,
  lotus: OPEN_FINGERS,
  swan: HEART_FINGERS,
};

export function getPoseFingers(pose: HandPose): FingerSpec[] {
  return POSE_FINGERS[pose] || OPEN_FINGERS;
}

// Keep legacy default export alias for compatibility
export const FINGERS = OPEN_FINGERS;

/**
 * Traces the sculpted nail plate contour centered at (0, 0)
 * where y = +h/2 is the cuticle base and y = -h/2 is the natural fingertip edge.
 * All 5 shapes share a full-width lower nail-bed footprint (cuticle -> stress point)
 * so the underlying natural bare nail is 100% covered with zero exposed edges,
 * while extended tips (almond/coffin/stiletto/squoval) grow cleanly past the fingertip.
 */
export function traceNailPath(
  ctx: CanvasRenderingContext2D,
  shape: NailShape,
  w: number,
  h: number
): void {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cuticleY = hh * 0.98;

  ctx.beginPath();
  ctx.moveTo(-hw * 0.94, hh * 0.56);

  if (shape === 'almond') {
    ctx.bezierCurveTo(-hw * 1.015, hh * 0.12, -hw * 0.985, -hh * 0.42, -hw * 0.42, -hh * 1.1);
    ctx.quadraticCurveTo(0, -hh * 1.32, hw * 0.42, -hh * 1.1);
    ctx.bezierCurveTo(hw * 0.985, -hh * 0.42, hw * 1.015, hh * 0.12, hw * 0.94, hh * 0.56);
  } else if (shape === 'coffin') {
    ctx.bezierCurveTo(-hw * 1.015, hh * 0.14, -hw * 0.985, -hh * 0.4, -hw * 0.58, -hh * 1.12);
    ctx.quadraticCurveTo(-hw * 0.52, -hh * 1.22, -hw * 0.38, -hh * 1.22);
    ctx.lineTo(hw * 0.38, -hh * 1.22);
    ctx.quadraticCurveTo(hw * 0.52, -hh * 1.22, hw * 0.58, -hh * 1.12);
    ctx.bezierCurveTo(hw * 0.985, -hh * 0.4, hw * 1.015, hh * 0.14, hw * 0.94, hh * 0.56);
  } else if (shape === 'squoval') {
    ctx.bezierCurveTo(-hw * 1.015, hh * 0.15, -hw * 1.01, -hh * 0.52, -hw * 0.93, -hh * 0.92);
    ctx.quadraticCurveTo(-hw * 0.89, -hh * 1.1, -hw * 0.5, -hh * 1.12);
    ctx.lineTo(hw * 0.5, -hh * 1.12);
    ctx.quadraticCurveTo(hw * 0.89, -hh * 1.1, hw * 0.93, -hh * 0.92);
    ctx.bezierCurveTo(hw * 1.01, -hh * 0.52, hw * 1.015, hh * 0.15, hw * 0.94, hh * 0.56);
  } else if (shape === 'stiletto') {
    ctx.bezierCurveTo(-hw * 1.015, hh * 0.12, -hw * 0.975, -hh * 0.4, -hw * 0.2, -hh * 1.18);
    ctx.quadraticCurveTo(0, -hh * 1.38, hw * 0.2, -hh * 1.18);
    ctx.bezierCurveTo(hw * 0.975, -hh * 0.4, hw * 1.015, hh * 0.12, hw * 0.94, hh * 0.56);
  } else {
    // Graceful salon short-oval / round covering 100% of the natural nail bed & lateral sidewalls
    ctx.bezierCurveTo(-hw * 1.015, hh * 0.16, -hw * 1.0, -hh * 0.4, -hw * 0.72, -hh * 0.82);
    ctx.bezierCurveTo(-hw * 0.42, -hh * 1.09, hw * 0.42, -hh * 1.09, hw * 0.72, -hh * 0.82);
    ctx.bezierCurveTo(hw * 1.0, -hh * 0.4, hw * 1.015, hh * 0.16, hw * 0.94, hh * 0.56);
  }

  ctx.bezierCurveTo(hw * 0.76, cuticleY * 1.0, hw * 0.36, cuticleY * 1.06, 0, cuticleY * 1.06);
  ctx.bezierCurveTo(-hw * 0.36, cuticleY * 1.06, -hw * 0.76, cuticleY * 1.0, -hw * 0.94, hh * 0.56);
  ctx.closePath();
}

/**
 * Converts a world point (wx, wy) to normalized nail-local coordinates
 * accounting for rotation and pose foreshortening scale.
 */
export function worldToNailLocal(
  finger: FingerSpec,
  wx: number,
  wy: number
): { lx: number; ly: number; nx: number; ny: number } {
  const dx = wx - finger.nailCenterX;
  const dy = wy - finger.nailCenterY;
  const cos = Math.cos(-finger.angleRad);
  const sin = Math.sin(-finger.angleRad);
  const sx = finger.nailScaleX ?? 1;
  const sy = finger.nailScaleY ?? 1;
  const lx = (dx * cos - dy * sin) / sx;
  const ly = (dx * sin + dy * cos) / sy;
  return {
    lx,
    ly,
    nx: lx / finger.nailWidth,
    ny: ly / finger.nailHeight,
  };
}

function getSkinPhotoFilter(skinId: SkinTone['id'], careRatio: number): string {
  const glowBoost = careRatio * 0.03;
  const satBoost = careRatio * 0.04;
  if (skinId === 'porcelain') {
    return `brightness(${(1.04 + glowBoost).toFixed(3)}) saturate(${(0.96 + satBoost).toFixed(3)}) contrast(1.01)`;
  }
  if (skinId === 'warm') {
    return `brightness(${(0.99 + glowBoost).toFixed(3)}) saturate(${(1.14 + satBoost).toFixed(3)}) sepia(0.11) hue-rotate(-2deg)`;
  }
  if (skinId === 'honey') {
    return `brightness(${(0.9 + glowBoost).toFixed(3)}) saturate(${(1.24 + satBoost).toFixed(3)}) sepia(0.22) hue-rotate(-4deg)`;
  }
  // ivory default — luminous bright cream-white
  return `brightness(${(1.02 + glowBoost).toFixed(3)}) saturate(${(1.03 + satBoost).toFixed(3)})`;
}

export interface NailCurvatureAO {
  /** Key light projected into nail-local space (-1..1) */
  localLightX: number;
  localLightY: number;
  /** Longitudinal growth arch steepness (cuticle dive -> apex -> free edge) */
  longitudinalArch: number;
  /** Transverse C-curve tightness across nail width */
  cCurveArch: number;
  /** Real-time proximal nail-root Ambient Occlusion depth */
  rootDepth: number;
  /** Tight deep-crevice AO intensity directly at the eponychium seam */
  creviceDepth: number;
  /** Light-coupled asymmetric lateral nail-groove AO depths */
  leftGrooveDepth: number;
  rightGrooveDepth: number;
  /** Free-edge-only directional tip contact shadow (zero root float) */
  tipShadowOffsetX: number;
  tipShadowOffsetY: number;
  tipShadowAlpha: number;
}

/**
 * Computes real-time Ambient Occlusion depths from each nail's physical growth curvature
 * (longitudinal arch + transverse C-curve), sculpted gel apex buildup, pose foreshortening,
 * and live studio softbox key-light direction.
 */
export function computeNailCurvatureAO(
  finger: FingerSpec,
  shape: NailShape,
  coverage: number,
  cured: boolean,
  lightDirX: number,
  lightDirY: number,
  macroDetail = 0
): NailCurvatureAO {
  const cos = Math.cos(-finger.angleRad);
  const sin = Math.sin(-finger.angleRad);
  const localLightX = Math.max(-1, Math.min(1, lightDirX * cos - lightDirY * sin));
  const localLightY = Math.max(-1, Math.min(1, lightDirX * sin + lightDirY * cos));

  const shapeArch =
    shape === 'stiletto'
      ? 1.18
      : shape === 'almond'
        ? 1.12
        : shape === 'coffin'
          ? 1.1
          : shape === 'squoval'
            ? 1.0
            : 0.9;

  const aspect = finger.nailHeight / Math.max(12, finger.nailWidth);
  const gelBuild = (Math.min(100, Math.max(0, coverage)) / 100) * 0.24 + (cured ? 0.12 : 0);
  const minScale = Math.min(finger.nailScaleX ?? 1, finger.nailScaleY ?? 1);
  const foreshortenBoost = 1 + (1 - minScale) * 0.45;

  const longitudinalArch = Math.max(
    0.72,
    Math.min(1.48, (0.78 + Math.min(0.45, Math.max(0, aspect - 1.1) * 0.28)) * shapeArch + gelBuild * 0.35)
  );
  const cCurveArch = Math.max(
    0.65,
    Math.min(1.38, (0.74 + Math.min(0.42, Math.max(0, aspect - 1.0) * 0.26)) * foreshortenBoost + gelBuild * 0.22)
  );

  // When light arrives from wrist (+Y), the raised proximal skin fold casts deeper cavity occlusion into the receding nail root
  const lightRootMod = 1.0 + Math.max(-0.65, Math.min(0.85, localLightY)) * 0.3;
  // Keep AO depth invariant across viewport zoom/pan transitions (zero shadow popping on focus switch)
  const macroPrecision = 1.0;

  const rootDepth = Math.max(
    0.16,
    Math.min(0.48, (0.19 + longitudinalArch * 0.13 + gelBuild * 0.09) * lightRootMod * macroPrecision)
  );
  const creviceDepth = Math.max(
    0.2,
    Math.min(0.56, (0.23 + longitudinalArch * 0.15 + gelBuild * 0.11) * lightRootMod * macroPrecision)
  );

  const baseGroove = (0.13 + cCurveArch * 0.12 + gelBuild * 0.07) * macroPrecision;
  const leftGrooveDepth = Math.max(
    0.1,
    Math.min(0.44, baseGroove * (1.0 + Math.max(-0.8, Math.min(0.8, localLightX)) * 0.42))
  );
  const rightGrooveDepth = Math.max(
    0.1,
    Math.min(0.44, baseGroove * (1.0 - Math.max(-0.8, Math.min(0.8, localLightX)) * 0.42))
  );

  const tipLift = shape === 'round' ? 0.5 : shape === 'squoval' ? 0.78 : 1.04;
  const tipShadowOffsetX = -localLightX * 1.9 * tipLift;
  const tipShadowOffsetY = Math.max(0.35, -localLightY * 1.55) * tipLift;
  const tipShadowAlpha = Math.max(0.04, Math.min(0.16, (0.055 + gelBuild * 0.12) * tipLift));

  return {
    localLightX,
    localLightY,
    longitudinalArch,
    cCurveArch,
    rootDepth,
    creviceDepth,
    leftGrooveDepth,
    rightGrooveDepth,
    tipShadowOffsetX,
    tipShadowOffsetY,
    tipShadowAlpha,
  };
}

/**
 * Traces the exact lower lateral nail-groove & proximal cuticle U-pocket contour
 * matching traceNailPath's cubic Bezier curve with optional outward scale expansion.
 */
function traceProximalFoldContour(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  expandX = 1,
  expandY = 1,
  cuticleOnly = false
): void {
  const hw = w * 0.5 * expandX;
  const hh = h * 0.5;
  const cuticleY = hh * 0.98 * expandY;

  ctx.beginPath();
  if (cuticleOnly) {
    ctx.moveTo(-hw * 0.94, hh * 0.56 * expandY);
  } else {
    ctx.moveTo(-hw * 0.99, -hh * 0.12);
    ctx.bezierCurveTo(-hw * 1.015, hh * 0.16, -hw * 0.99, hh * 0.42, -hw * 0.94, hh * 0.56 * expandY);
  }
  ctx.bezierCurveTo(-hw * 0.76, cuticleY, -hw * 0.36, cuticleY * 1.06, 0, cuticleY * 1.06);
  ctx.bezierCurveTo(hw * 0.36, cuticleY * 1.06, hw * 0.76, cuticleY, hw * 0.94, hh * 0.56 * expandY);
  if (!cuticleOnly) {
    ctx.bezierCurveTo(hw * 0.99, hh * 0.42, hw * 1.015, hh * 0.16, hw * 0.99, -hh * 0.12);
  }
}

interface SkinAoPalette {
  cavityRgb: string;
  creviceRgb: string;
  foldLipRgb: string;
  foldCrestRgb: string;
}

function getSkinAoPalette(skinId: SkinTone['id']): SkinAoPalette {
  if (skinId === 'porcelain') {
    return {
      cavityRgb: '204, 134, 128',
      creviceRgb: '176, 108, 104',
      foldLipRgb: '252, 224, 214',
      foldCrestRgb: '255, 248, 245',
    };
  }
  if (skinId === 'warm') {
    return {
      cavityRgb: '178, 112, 92',
      creviceRgb: '146, 84, 68',
      foldLipRgb: '234, 190, 162',
      foldCrestRgb: '252, 222, 200',
    };
  }
  if (skinId === 'honey') {
    return {
      cavityRgb: '146, 86, 66',
      creviceRgb: '112, 60, 44',
      foldLipRgb: '204, 150, 116',
      foldCrestRgb: '232, 184, 150',
    };
  }
  return {
    cavityRgb: '196, 128, 118',
    creviceRgb: '166, 98, 92',
    foldLipRgb: '248, 218, 204',
    foldCrestRgb: '255, 244, 236',
  };
}

/**
 * Dedicated Dynamic Nail-to-Skin Ambient Occlusion (AO) & Proximal Skin-Fold Integration Layer.
 * Uses ultra-soft feathered radial/shadow-blurred rosy-dermal occlusion (zero harsh outlines)
 * computed from each nail's real-time growth curvature and live studio key-light to fuse the
 * nail root seamlessly beneath the finger epidermis.
 */
export function drawNailAmbientOcclusionLayer(
  ctx: CanvasRenderingContext2D,
  pose: HandPose,
  skin: SkinTone,
  nails: NailRenderData[],
  activeFingerIndex: number | null,
  lightDirX: number,
  lightDirY: number,
  macroDetail = 0,
  handCare?: HandCareState
): void {
  const fingers = getPoseFingers(pose);
  const drawOrder = [...fingers].sort((a, b) => a.zOrder - b.zOrder);
  const palette = getSkinAoPalette(skin.id);

  for (const f of drawOrder) {
    const n = nails[f.index];
    if (!n) continue;

    const w = f.nailWidth;
    const h = f.nailHeight;
    const sx = f.nailScaleX ?? 1;
    const sy = f.nailScaleY ?? 1;
    const fingerMacro = activeFingerIndex === f.index ? macroDetail : 0;
    const ao = computeNailCurvatureAO(
      f,
      n.shape,
      n.coverage ?? 0,
      n.cured,
      lightDirX,
      lightDirY,
      fingerMacro
    );
    const isOiled = Boolean(handCare?.cuticleOiled[f.index]);

    ctx.save();
    ctx.translate(f.nailCenterX, f.nailCenterY);
    ctx.rotate(f.angleRad);
    ctx.scale(sx, sy);

    // 1. Ultra-soft feathered rosy-dermal Ambient Occlusion pocket (multiply + soft shadow blur, ZERO hard dark line!)
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const cavityShiftX = -ao.localLightX * w * 0.024;
    const cavityShiftY = Math.max(0.1, ao.localLightY * 0.7) * (h * 0.012);

    // Soft feathered outer skin-cavity glow around the proximal cuticle pocket
    ctx.save();
    ctx.translate(cavityShiftX, cavityShiftY);
    ctx.shadowColor = `rgba(${palette.cavityRgb}, ${(ao.rootDepth * 0.55).toFixed(3)})`;
    ctx.shadowBlur = Math.max(2.6, w * 0.14);
    traceProximalFoldContour(ctx, w, h, 1.015, 1.022, true);
    ctx.strokeStyle = `rgba(${palette.cavityRgb}, ${(ao.rootDepth * 0.28).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, w * (0.048 + ao.longitudinalArch * 0.016));
    ctx.stroke();
    ctx.restore();

    // Whisper-fine eponychium tuck crevice (feathered warm rose-peach, never grey/brown!)
    ctx.save();
    ctx.shadowColor = `rgba(${palette.creviceRgb}, ${(ao.creviceDepth * 0.36).toFixed(3)})`;
    ctx.shadowBlur = Math.max(1.2, w * 0.055);
    traceProximalFoldContour(ctx, w, h, 1.002, 1.005, true);
    ctx.strokeStyle = `rgba(${palette.creviceRgb}, ${(ao.creviceDepth * 0.38).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.55, w * 0.022);
    ctx.stroke();
    ctx.restore();

    // Delicate feathered asymmetric lateral nail-groove pockets driven by C-curve & key light
    const hw = w * 0.5;
    const hh = h * 0.5;
    ctx.shadowBlur = Math.max(1.4, w * 0.06);

    ctx.shadowColor = `rgba(${palette.cavityRgb}, ${(ao.leftGrooveDepth * 0.36).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(-hw * 1.005, -hh * 0.16);
    ctx.bezierCurveTo(-hw * 1.018, hh * 0.16, -hw * 0.995, hh * 0.42, -hw * 0.94, hh * 0.56);
    ctx.strokeStyle = `rgba(${palette.creviceRgb}, ${(ao.leftGrooveDepth * 0.34).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.5, w * 0.02);
    ctx.stroke();

    ctx.shadowColor = `rgba(${palette.cavityRgb}, ${(ao.rightGrooveDepth * 0.36).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(hw * 1.005, -hh * 0.16);
    ctx.bezierCurveTo(hw * 1.018, hh * 0.16, hw * 0.995, hh * 0.42, hw * 0.94, hh * 0.56);
    ctx.strokeStyle = `rgba(${palette.creviceRgb}, ${(ao.rightGrooveDepth * 0.34).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.5, w * 0.02);
    ctx.stroke();
    ctx.restore();

    // 2. Feathered translucent proximal skin-fold soft blend right along the cuticle crest
    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = `rgba(${palette.foldLipRgb}, 0.45)`;
    ctx.shadowBlur = Math.max(1.8, w * 0.08);
    traceProximalFoldContour(ctx, w, h, 1.018, 1.032, true);
    ctx.strokeStyle = `rgba(${palette.foldLipRgb}, ${(0.24 + ao.longitudinalArch * 0.08).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.0, w * 0.038);
    ctx.stroke();

    // Soft backlit dermal specular sheen along the cuticle ridge (invariant across viewport zoom)
    ctx.shadowBlur = 0;
    const crestAlpha = Math.max(0.14, Math.min(0.42, 0.24 * (1 - ao.localLightY * 0.2)));
    traceProximalFoldContour(ctx, w, h, 1.032, 1.048, true);
    ctx.strokeStyle = `rgba(${palette.foldCrestRgb}, ${crestAlpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(0.55, w * 0.018);
    ctx.stroke();
    ctx.restore();

    // 3. Botanical Cuticle Oil hydrated glassy dewy sheen (delicate translucent glow, never thick yellow!)
    if (isOiled) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(255, 240, 210, 0.55)';
      ctx.shadowBlur = Math.max(2.5, w * 0.12);
      traceProximalFoldContour(ctx, w, h, 1.03, 1.042, true);
      ctx.strokeStyle = 'rgba(255, 236, 198, 0.34)';
      ctx.lineWidth = Math.max(1.2, w * 0.048);
      ctx.stroke();

      ctx.shadowBlur = 0;
      traceProximalFoldContour(ctx, w, h, 1.028, 1.038, true);
      ctx.strokeStyle = 'rgba(255, 254, 250, 0.72)';
      ctx.lineWidth = Math.max(0.55, w * 0.02);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}

/**
 * High-craft boutique renderer for the photorealistic young woman's hand
 * ("珠圆玉润，指似玉竹") together with Hand Care dewy skin glow, jewelry, and all 5 nails.
 */
export function drawSculptedLadyHandAndNails(
  ctx: CanvasRenderingContext2D,
  pose: HandPose,
  skin: SkinTone,
  nails: NailRenderData[],
  accessories: HandAccessories,
  activeFingerIndex: number | null,
  hoverFingerIndex: number | null,
  timeSec: number,
  lightPhaseBase: number,
  macroDetail = 0,
  posePhoto: HTMLImageElement | null = null,
  handCare?: HandCareState,
  creamCanvas: HTMLCanvasElement | null = null,
  textureIntensity = 0.8,
  shadedHandCanvas: HTMLCanvasElement | null = null,
  lightDirX = -0.32,
  lightDirY = -0.38,
  lockedNailLightX?: number,
  lockedNailLightY?: number,
  brushSheen = 0,
  weatherOptics?: NailWeatherOptics
): void {
  const careRatio = handCare ? Math.min(1, handCare.creamProgress / 100) : 0;

  if ((shadedHandCanvas && shadedHandCanvas.width > 0) || (posePhoto && posePhoto.complete && posePhoto.naturalWidth > 0)) {
    // Helper: draw the studio hand layer with seamless clamped edge-bleed strips extending outward
    // so HUD-safe Full Hand framing (zoom < 1.0) shows zero border seams and continues the wrist/cuff naturally behind the dock.
    const drawImageWithSeamlessBleed = (
      src: CanvasImageSource,
      sw: number,
      sh: number,
      dx: number,
      dy: number,
      dw: number,
      dh: number
    ) => {
      const bleed = 640;
      const edgePx = Math.min(2, sw, sh);
      // 4 outer corners
      ctx.drawImage(src, 0, 0, edgePx, edgePx, dx - bleed, dy - bleed, bleed + 1, bleed + 1);
      ctx.drawImage(src, sw - edgePx, 0, edgePx, edgePx, dx + dw - 1, dy - bleed, bleed + 1, bleed + 1);
      ctx.drawImage(src, 0, sh - edgePx, edgePx, edgePx, dx - bleed, dy + dh - 1, bleed + 1, bleed + 1);
      ctx.drawImage(src, sw - edgePx, sh - edgePx, edgePx, edgePx, dx + dw - 1, dy + dh - 1, bleed + 1, bleed + 1);
      // Top, bottom, left, right seamless strips
      ctx.drawImage(src, 0, 0, sw, edgePx, dx, dy - bleed, dw, bleed + 1);
      ctx.drawImage(src, 0, sh - edgePx, sw, edgePx, dx, dy + dh - 1, dw, bleed + 1);
      ctx.drawImage(src, 0, 0, edgePx, sh, dx - bleed, dy, bleed + 1, dh);
      ctx.drawImage(src, sw - edgePx, 0, edgePx, sh, dx + dw - 1, dy, bleed + 1, dh);
      // Main high-resolution studio hand artwork
      ctx.drawImage(src, 0, 0, sw, sh, dx, dy, dw, dh);
    };

    // 1. Render GPU SSS + Bilateral Skin Shader output (or 2D photo fallback if WebGL unavailable)
    if (shadedHandCanvas && shadedHandCanvas.width > 0) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      drawImageWithSeamlessBleed(
        shadedHandCanvas,
        shadedHandCanvas.width,
        shadedHandCanvas.height,
        0,
        0,
        WORLD_WIDTH,
        WORLD_HEIGHT
      );
      ctx.restore();
    } else if (posePhoto) {
      const scale = Math.max(WORLD_WIDTH / posePhoto.naturalWidth, WORLD_HEIGHT / posePhoto.naturalHeight);
      const dw = posePhoto.naturalWidth * scale;
      const dh = posePhoto.naturalHeight * scale;
      const ox = (WORLD_WIDTH - dw) * 0.5;
      const oy = (WORLD_HEIGHT - dh) * 0.5;

      ctx.save();
      ctx.filter = getSkinPhotoFilter(skin.id, careRatio);
      drawImageWithSeamlessBleed(
        posePhoto,
        posePhoto.naturalWidth,
        posePhoto.naturalHeight,
        ox,
        oy,
        dw,
        dh
      );
      ctx.restore();
    }

    // 2. Silky "凝脂玉肌" hydration radiance overlay unlocked by Hand Cream care (anchored smoothly to live light direction, zero idle drift)
    if (careRatio > 0.02) {
      const zone = POSE_CARE_ZONES[pose];
      ctx.save();
      const dewX = zone.cx + lightDirX * 26;
      const dewY = zone.cy - 10 + lightDirY * 18;
      const glowRadius = Math.min(zone.rx, zone.ry) * 0.95;
      const silkGlow = ctx.createRadialGradient(dewX, dewY, 8, zone.cx, zone.cy, glowRadius);
      silkGlow.addColorStop(0, `rgba(255, 250, 246, ${0.18 * careRatio})`);
      silkGlow.addColorStop(0.5, `rgba(255, 238, 232, ${0.08 * careRatio})`);
      silkGlow.addColorStop(1, 'rgba(255, 242, 236, 0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = silkGlow;
      ctx.fillRect(zone.cx - glowRadius * 1.4, zone.cy - glowRadius * 1.4, glowRadius * 2.8, glowRadius * 2.8);
      ctx.restore();
    }

    // 3. Active creamy hand-lotion emulsion trail canvas (softly melts into skin)
    if (creamCanvas) {
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.drawImage(creamCanvas, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      ctx.restore();
    }

    // 4. Luxury Wrist Bracelet curving organically along the real wrist
    const wrist = POSE_WRIST_CURVES[pose];
    drawWristBracelet(ctx, accessories.bracelet, wrist.x0, wrist.y0, wrist.cx, wrist.cy, wrist.x1, wrist.y1, timeSec);

    // 5. Finger Rings calibrated onto the real fingers
    const fingers = getPoseFingers(pose);
    for (const f of fingers) {
      const ringStyle = accessories.rings[f.index];
      if (ringStyle && ringStyle !== 'none' && f.ringX !== undefined && f.ringY !== undefined) {
        ctx.save();
        ctx.translate(f.ringX, f.ringY);
        ctx.rotate(f.ringAngle ?? f.angleRad);
        drawFingerRing(ctx, ringStyle, f.ringHalfW ?? f.fingerWidth * 0.48, 0);
        ctx.restore();
      }
    }

    // 6. All 5 sculpted nail plates & charms in pose z-order
    const drawOrder = [...fingers].sort((a, b) => a.zOrder - b.zOrder);
    for (const f of drawOrder) {
      const n = nails[f.index];
      if (!n) continue;
      const isOiled = Boolean(handCare?.cuticleOiled[f.index]);
      const isExfoliated = Boolean(handCare?.exfoliatedNails?.[f.index]);
      const isBrightened = handCare ? Boolean(handCare.brightenedNails?.[f.index]) : true;
      drawNailPlate(
        ctx,
        f,
        skin,
        n.shape,
        n.finish,
        n.cured,
        n.polishCanvas,
        n.artCanvas,
        n.glitterCanvas,
        n.charms,
        lightPhaseBase,
        hoverFingerIndex === f.index,
        activeFingerIndex === f.index,
        activeFingerIndex === f.index ? macroDetail : 0,
        n.coverage ?? 0,
        isOiled,
        textureIntensity,
        lightDirX,
        lightDirY,
        lockedNailLightX,
        lockedNailLightY,
        brushSheen,
        weatherOptics,
        { exfoliated: isExfoliated, brightened: isBrightened },
        n.overlayTexture ?? 'none',
        n.overlayStrength ?? 0
      );
    }

    // 7. Delicate champagne-rose heart emblem above finger-heart pose (static, zero idle drift)
    if (pose === 'heart') {
      ctx.save();
      ctx.translate(568, 118);
      const hGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 24);
      hGrad.addColorStop(0, 'rgba(255, 226, 234, 0.9)');
      hGrad.addColorStop(0.55, 'rgba(224, 114, 146, 0.72)');
      hGrad.addColorStop(1, 'rgba(199, 73, 108, 0.36)');
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.moveTo(0, 13);
      ctx.bezierCurveTo(-20, 1, -18, -16, 0, -5);
      ctx.bezierCurveTo(18, -16, 20, 1, 0, 13);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 174, 104, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    // 8. Yoga-Unlocked Dynamic Art-Photo Pose Editorial Ambiance ("兰花轻舒" / "天鹅漫舞")
    if ((pose === 'lotus' || pose === 'swan') && activeFingerIndex === null) {
      const zone = POSE_CARE_ZONES[pose];
      ctx.save();
      // Soft rose-gold / pearlescent editorial studio rim backlight behind the hand
      ctx.globalCompositeOperation = 'screen';
      const rimBreath = 0.86 + 0.14 * Math.sin(timeSec * 1.45);
      const auraGrad = ctx.createRadialGradient(
        zone.cx + (pose === 'swan' ? -30 : 12),
        zone.cy - 135,
        24,
        zone.cx,
        zone.cy - 80,
        360
      );
      if (pose === 'lotus') {
        auraGrad.addColorStop(0, `rgba(255, 228, 238, ${(0.22 * rimBreath).toFixed(3)})`);
        auraGrad.addColorStop(0.52, `rgba(248, 214, 182, ${(0.11 * rimBreath).toFixed(3)})`);
        auraGrad.addColorStop(1, 'rgba(248, 214, 182, 0)');
      } else {
        auraGrad.addColorStop(0, `rgba(255, 244, 218, ${(0.24 * rimBreath).toFixed(3)})`);
        auraGrad.addColorStop(0.52, `rgba(232, 214, 255, ${(0.12 * rimBreath).toFixed(3)})`);
        auraGrad.addColorStop(1, 'rgba(232, 214, 255, 0)');
      }
      ctx.fillStyle = auraGrad;
      ctx.fillRect(zone.cx - 420, zone.cy - 440, 840, 720);

      // Delicate floating silk light arcs & pearlescent bokeh motes framing the fingertips
      const moteCount = 12;
      for (let m = 0; m < moteCount; m++) {
        const angle = (m / moteCount) * Math.PI * 1.45 - Math.PI * 1.22;
        const orbitR = 205 + (m % 3) * 44 + Math.sin(timeSec * 0.9 + m * 1.3) * 14;
        const mx = zone.cx + Math.cos(angle) * orbitR * 1.15;
        const my = zone.cy - 85 + Math.sin(angle) * orbitR * 0.9;
        const twinkle = 0.42 + 0.58 * Math.sin(timeSec * (1.35 + (m % 4) * 0.3) + m * 2.1);
        const r = 3.2 + (m % 4) * 2.1;
        const mg = ctx.createRadialGradient(mx, my, 0, mx, my, r * 2.8);
        const col =
          pose === 'lotus'
            ? m % 2 === 0
              ? '255, 224, 236'
              : '255, 242, 206'
            : m % 2 === 0
              ? '255, 246, 222'
              : '228, 216, 255';
        mg.addColorStop(0, `rgba(${col}, ${(0.62 * twinkle).toFixed(3)})`);
        mg.addColorStop(1, `rgba(${col}, 0)`);
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, r * 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    return;
  }

  // While studio photograph is still decoding, keep the warm studio canvas clean instead of
  // flashing misaligned procedural fallback geometry.
  ctx.save();
  const warmBg = ctx.createRadialGradient(
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.45,
    60,
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.5,
    Math.max(WORLD_WIDTH, WORLD_HEIGHT) * 0.72
  );
  warmBg.addColorStop(0, '#FAF5F0');
  warmBg.addColorStop(0.6, '#F4ECE5');
  warmBg.addColorStop(1, '#ECE1D7');
  ctx.fillStyle = warmBg;
  ctx.fillRect(-640, -640, WORLD_WIDTH + 1280, WORLD_HEIGHT + 1280);
  ctx.restore();
}

// ============================================================================
// SHARED JEWELRY & LUMINOUS SKIN HELPERS ("珠圆玉润" & "轻奢点缀")
// ============================================================================

function drawAkoyaPearl(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(85, 52, 46, 0.24)';
  ctx.shadowBlur = r * 0.8;
  ctx.shadowOffsetX = r * 0.2;
  ctx.shadowOffsetY = r * 0.35;

  const grad = ctx.createRadialGradient(x - r * 0.34, y - r * 0.34, r * 0.1, x, y, r);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.45, '#FDF7F2');
  grad.addColorStop(0.8, '#E6D6CA');
  grad.addColorStop(1, '#C5AE9F');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, y - r * 0.3, r * 0.26, r * 0.15, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function quadPoint(
  t: number,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * x1 + 2 * u * t * cx + t * t * x2,
    y: u * u * y1 + 2 * u * t * cy + t * t * y2,
  };
}

function drawCloverMotif(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(110, 66, 54, 0.22)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;

  // Gold bezel petal outline
  ctx.fillStyle = '#E5B488';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.arc(0, -r * 0.56, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Luminous mother-of-pearl inner quatrefoil
  ctx.shadowColor = 'transparent';
  const mop = ctx.createLinearGradient(-r, -r, r, r);
  mop.addColorStop(0, '#FFFFFF');
  mop.addColorStop(0.5, '#FBF1EC');
  mop.addColorStop(1, '#E7D4CC');
  ctx.fillStyle = mop;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.arc(0, -r * 0.54, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#E2AE7E';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWristBracelet(
  ctx: CanvasRenderingContext2D,
  bracelet: BraceletId,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  timeSec: number
): void {
  if (bracelet === 'none') return;
  ctx.save();

  if (bracelet === 'akoya-pearl') {
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 4);
    ctx.quadraticCurveTo(cx, cy + 5, x2, y2 + 4);
    ctx.strokeStyle = 'rgba(115, 70, 58, 0.18)';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    const goldGrad = ctx.createLinearGradient(x1, y1, x2, y2);
    goldGrad.addColorStop(0, '#B98C4E');
    goldGrad.addColorStop(0.32, '#F4DC9F');
    goldGrad.addColorStop(0.55, '#DFB468');
    goldGrad.addColorStop(0.82, '#F7E2AA');
    goldGrad.addColorStop(1, '#B38547');

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x1 + 8, y1 + 3);
    ctx.quadraticCurveTo(cx, cy + 12, x2 - 8, y2 + 3);
    ctx.strokeStyle = 'rgba(222, 180, 108, 0.65)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    const mid = quadPoint(0.5, x1, y1, cx, cy, x2, y2);
    drawAkoyaPearl(ctx, mid.x - 24, mid.y - 1, 5.2);
    drawAkoyaPearl(ctx, mid.x + 24, mid.y - 1, 5.2);
    drawAkoyaPearl(ctx, mid.x, mid.y + 4, 7.6);
  } else if (bracelet === 'jade-bangle') {
    // Translucent ice-celadon Hetian jade bangle ("羊脂冰玉镯")
    ctx.beginPath();
    ctx.moveTo(x1 - 2, y1 + 6);
    ctx.quadraticCurveTo(cx, cy + 12, x2 + 2, y2 + 6);
    ctx.strokeStyle = 'rgba(92, 62, 52, 0.22)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.stroke();

    const jadeGrad = ctx.createLinearGradient(x1, y1, x2, y2);
    jadeGrad.addColorStop(0, 'rgba(176, 212, 192, 0.88)');
    jadeGrad.addColorStop(0.26, 'rgba(232, 245, 236, 0.94)');
    jadeGrad.addColorStop(0.52, 'rgba(202, 231, 214, 0.90)');
    jadeGrad.addColorStop(0.78, 'rgba(240, 248, 242, 0.93)');
    jadeGrad.addColorStop(1, 'rgba(164, 202, 181, 0.88)');

    ctx.beginPath();
    ctx.moveTo(x1 - 2, y1);
    ctx.quadraticCurveTo(cx, cy + 6, x2 + 2, y2);
    ctx.strokeStyle = jadeGrad;
    ctx.lineWidth = 15.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Subtle emerald-celadon internal cloudiness
    ctx.beginPath();
    ctx.moveTo(x1 + 14, y1 + 3);
    ctx.quadraticCurveTo(cx - 12, cy + 10, cx + 36, cy + 6);
    ctx.strokeStyle = 'rgba(130, 186, 154, 0.34)';
    ctx.lineWidth = 7;
    ctx.stroke();

    // Crisp glass-jade upper highlight ribbon
    ctx.beginPath();
    ctx.moveTo(x1 + 4, y1 - 3.5);
    ctx.quadraticCurveTo(cx, cy + 1.5, x2 - 4, y2 - 3.5);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 3.2;
    ctx.stroke();
  } else if (bracelet === 'rose-clover') {
    // 18K rose-gold chain with mother-of-pearl quatrefoil clover stations
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 4);
    ctx.quadraticCurveTo(cx, cy + 5, x2, y2 + 4);
    ctx.strokeStyle = 'rgba(115, 70, 58, 0.16)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    const rg = ctx.createLinearGradient(x1, y1, x2, y2);
    rg.addColorStop(0, '#B98266');
    rg.addColorStop(0.5, '#F5CEB2');
    rg.addColorStop(1, '#B87F63');
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.strokeStyle = rg;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    for (const t of [0.22, 0.5, 0.78]) {
      const pt = quadPoint(t, x1, y1, cx, cy, x2, y2);
      drawCloverMotif(ctx, pt.x, pt.y + 1, t === 0.5 ? 9.2 : 7.4);
    }
  } else if (bracelet === 'diamond-tennis') {
    // Sleek platinum tennis bracelet studded with twinkling diamonds
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 4);
    ctx.quadraticCurveTo(cx, cy + 5, x2, y2 + 4);
    ctx.strokeStyle = 'rgba(92, 62, 54, 0.2)';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    const plat = ctx.createLinearGradient(x1, y1, x2, y2);
    plat.addColorStop(0, '#BCC4D0');
    plat.addColorStop(0.5, '#F6F8FC');
    plat.addColorStop(1, '#B3BCC8');
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.strokeStyle = plat;
    ctx.lineWidth = 5.4;
    ctx.stroke();

    const count = 17;
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const pt = quadPoint(t, x1, y1, cx, cy, x2, y2);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#C9D6E6';
      ctx.lineWidth = 0.6;
      ctx.stroke();

      // Subtle animated diamond sparkle glints
      const twinkle = 0.45 + ((i * 37) % 10) * 0.05;
      if (twinkle > 0.72) {
        const s = 4.5 + (twinkle - 0.72) * 14;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(pt.x - s, pt.y);
        ctx.lineTo(pt.x + s, pt.y);
        ctx.moveTo(pt.x, pt.y - s);
        ctx.lineTo(pt.x, pt.y + s);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

function drawFingerRing(
  ctx: CanvasRenderingContext2D,
  style: RingStyleId | undefined,
  bandHalfW: number,
  y: number
): void {
  if (!style || style === 'none') return;
  ctx.save();

  // Soft shadow under ring band
  ctx.beginPath();
  ctx.moveTo(-bandHalfW, y + 2.5);
  ctx.quadraticCurveTo(0, y + 8.5, bandHalfW, y + 2.5);
  ctx.strokeStyle = 'rgba(110, 62, 52, 0.22)';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  if (style === 'solitaire') {
    const bandGrad = ctx.createLinearGradient(-bandHalfW, y, bandHalfW, y);
    bandGrad.addColorStop(0, '#BC8968');
    bandGrad.addColorStop(0.32, '#FCE2CC');
    bandGrad.addColorStop(0.55, '#E4AF8B');
    bandGrad.addColorStop(0.85, '#F9DBBE');
    bandGrad.addColorStop(1, '#B6815F');

    ctx.beginPath();
    ctx.moveTo(-bandHalfW, y);
    ctx.quadraticCurveTo(0, y + 6, bandHalfW, y);
    ctx.strokeStyle = bandGrad;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.fillStyle = '#E8BE8C';
    ctx.beginPath();
    ctx.ellipse(0, y + 3, 6.2, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const gemGrad = ctx.createRadialGradient(-1.8, y + 1.4, 0.8, 0, y + 3, 4.8);
    gemGrad.addColorStop(0, '#FFFFFF');
    gemGrad.addColorStop(0.5, '#F5F7FF');
    gemGrad.addColorStop(1, '#CBD8E8');
    ctx.fillStyle = gemGrad;
    ctx.beginPath();
    ctx.ellipse(0, y + 3, 4.6, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-3.2, y + 1.2);
    ctx.lineTo(1.2, y + 1.2);
    ctx.moveTo(-1, y - 1);
    ctx.lineTo(-1, y + 3.4);
    ctx.stroke();
  } else if (style === 'pearl-crown') {
    const goldGrad = ctx.createLinearGradient(-bandHalfW, y, bandHalfW, y);
    goldGrad.addColorStop(0, '#BA8E4F');
    goldGrad.addColorStop(0.5, '#F6DDA2');
    goldGrad.addColorStop(1, '#B48849');
    ctx.beginPath();
    ctx.moveTo(-bandHalfW, y);
    ctx.quadraticCurveTo(0, y + 6, bandHalfW, y);
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 3.0;
    ctx.stroke();

    drawAkoyaPearl(ctx, -8.5, y + 2.5, 3.2);
    drawAkoyaPearl(ctx, 8.5, y + 2.5, 3.2);
    drawAkoyaPearl(ctx, 0, y + 2.8, 5.8);
  } else if (style === 'ruby-bow') {
    const rg = ctx.createLinearGradient(-bandHalfW, y, bandHalfW, y);
    rg.addColorStop(0, '#C08670');
    rg.addColorStop(0.5, '#FBDDC8');
    rg.addColorStop(1, '#BA7F68');
    ctx.beginPath();
    ctx.moveTo(-bandHalfW, y);
    ctx.quadraticCurveTo(0, y + 6, bandHalfW, y);
    ctx.strokeStyle = rg;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Sculpted gold ribbon wings
    ctx.fillStyle = '#F2C6AA';
    ctx.strokeStyle = '#C98F73';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, y + 3);
    ctx.bezierCurveTo(-11, y - 5, -13, y + 10, 0, y + 4.5);
    ctx.bezierCurveTo(13, y + 10, 11, y - 5, 0, y + 3);
    ctx.fill();
    ctx.stroke();

    // Pigeon-blood ruby center stone
    const ruby = ctx.createRadialGradient(-1.2, y + 1.8, 0.6, 0, y + 3.2, 4.4);
    ruby.addColorStop(0, '#FF9EB5');
    ruby.addColorStop(0.42, '#C8234A');
    ruby.addColorStop(1, '#750F28');
    ctx.fillStyle = ruby;
    ctx.beginPath();
    ctx.ellipse(0, y + 3.2, 4.2, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'jade-gold') {
    const yg = ctx.createLinearGradient(-bandHalfW, y, bandHalfW, y);
    yg.addColorStop(0, '#B8893D');
    yg.addColorStop(0.5, '#F9E19C');
    yg.addColorStop(1, '#AF8035');
    ctx.beginPath();
    ctx.moveTo(-bandHalfW, y);
    ctx.quadraticCurveTo(0, y + 6.5, bandHalfW, y);
    ctx.strokeStyle = yg;
    ctx.lineWidth = 3.8;
    ctx.stroke();

    // Gold halo bezel
    ctx.fillStyle = '#E8BE63';
    ctx.beginPath();
    ctx.ellipse(0, y + 3.2, 7.2, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing cabochon ice-jade center
    const jade = ctx.createRadialGradient(-2, y + 1.5, 0.8, 0, y + 3.2, 5.4);
    jade.addColorStop(0, '#F0FAF4');
    jade.addColorStop(0.45, '#9BD7B5');
    jade.addColorStop(1, '#4C9670');
    ctx.fillStyle = jade;
    ctx.beginPath();
    ctx.ellipse(0, y + 3.2, 5.4, 4.1, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'eternity') {
    const plat = ctx.createLinearGradient(-bandHalfW, y, bandHalfW, y);
    plat.addColorStop(0, '#B9C1CD');
    plat.addColorStop(0.5, '#FFFFFF');
    plat.addColorStop(1, '#AEB6C4');
    ctx.beginPath();
    ctx.moveTo(-bandHalfW, y);
    ctx.quadraticCurveTo(0, y + 6, bandHalfW, y);
    ctx.strokeStyle = plat;
    ctx.lineWidth = 4.2;
    ctx.stroke();

    // Row of tiny faceted micro-diamonds
    for (let i = -3; i <= 3; i++) {
      const t = (i + 3.5) / 7;
      const pt = quadPoint(t, -bandHalfW, y, 0, y + 6, bandHalfW, y);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#C7D3E3';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Traces a slender, subtly segmented "玉竹" (jade bamboo shoot) finger silhouette
 * in finger-local space where (0, 0) is the base knuckle and (0, -len) is the fingertip.
 */
function traceJadeBambooFinger(
  ctx: CanvasRenderingContext2D,
  len: number,
  fingerWidth: number,
  isThumb = false
): void {
  const hwBase = fingerWidth * (isThumb ? 0.62 : 0.56);
  const hwMid = fingerWidth * (isThumb ? 0.52 : 0.47);
  const hwJoint = fingerWidth * (isThumb ? 0.54 : 0.485);
  const hwTip = fingerWidth * (isThumb ? 0.43 : 0.39);

  ctx.beginPath();
  ctx.moveTo(-hwBase, 18);
  // Proximal phalanx: supple cushion tapering gracefully to subtle waist
  ctx.bezierCurveTo(
    -hwBase * 1.02,
    -len * 0.16,
    -hwMid * 1.02,
    -len * 0.34,
    -hwJoint,
    -len * 0.46
  );
  // Middle phalanx: whisper-soft bamboo node contour tapering toward distal tip
  ctx.bezierCurveTo(
    -hwJoint * 0.98,
    -len * 0.58,
    -hwTip * 1.12,
    -len * 0.78,
    -hwTip,
    -len + 16
  );
  // Smooth pearl-rounded oval fingertip
  ctx.bezierCurveTo(
    -hwTip * 0.92,
    -len - 10,
    hwTip * 0.92,
    -len - 10,
    hwTip,
    -len + 16
  );
  // Mirror right edge
  ctx.bezierCurveTo(
    hwTip * 1.12,
    -len * 0.78,
    hwJoint * 0.98,
    -len * 0.58,
    hwJoint,
    -len * 0.46
  );
  ctx.bezierCurveTo(
    hwMid * 1.02,
    -len * 0.34,
    hwBase * 1.02,
    -len * 0.16,
    hwBase,
    18
  );
  ctx.quadraticCurveTo(0, 30, -hwBase, 18);
  ctx.closePath();
}

function fillJadeFingerShading(
  ctx: CanvasRenderingContext2D,
  len: number,
  fingerWidth: number,
  skin: SkinTone,
  isHovered: boolean,
  isFocused: boolean,
  ringStyle?: RingStyleId
): void {
  const hwBase = fingerWidth * 0.58;
  const hwTip = fingerWidth * 0.4;

  // 1. Creamy pearl-jade cylindrical shading (warm daylight left-top -> velvety shadow right)
  const grad = ctx.createLinearGradient(-hwBase, 0, hwBase, 0);
  grad.addColorStop(0, skin.shadow);
  grad.addColorStop(0.22, skin.highlight);
  grad.addColorStop(0.42, skin.highlight);
  grad.addColorStop(0.68, skin.base);
  grad.addColorStop(0.9, skin.shadow);
  grad.addColorStop(1, skin.deepShadow);
  ctx.fillStyle = grad;
  ctx.fill();

  // 2. Luminous silk-jade dorsal highlight ribbon ("珠圆玉润"光泽带)
  ctx.save();
  ctx.clip();
  const sheen = ctx.createLinearGradient(-hwBase * 0.42, 0, hwBase * 0.14, 0);
  sheen.addColorStop(0, 'rgba(255, 252, 248, 0)');
  sheen.addColorStop(0.45, 'rgba(255, 252, 248, 0.34)');
  sheen.addColorStop(1, 'rgba(255, 252, 248, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-hwBase, -len, hwBase * 1.4, len + 20);

  // 3. Rosy-peach subsurface warmth at fingertip & middle joint ("指尖透粉")
  const tipBlush = ctx.createRadialGradient(0, -len + 26, 3, 0, -len + 26, fingerWidth * 0.85);
  tipBlush.addColorStop(0, 'rgba(238, 128, 130, 0.28)');
  tipBlush.addColorStop(0.6, 'rgba(238, 138, 136, 0.1)');
  tipBlush.addColorStop(1, 'rgba(238, 138, 136, 0)');
  ctx.fillStyle = tipBlush;
  ctx.fillRect(-hwBase, -len - 15, hwBase * 2, fingerWidth * 1.8);

  const jointBlush = ctx.createRadialGradient(0, -len * 0.45, 2, 0, -len * 0.45, fingerWidth * 0.65);
  jointBlush.addColorStop(0, 'rgba(232, 132, 128, 0.15)');
  jointBlush.addColorStop(1, 'rgba(232, 132, 128, 0)');
  ctx.fillStyle = jointBlush;
  ctx.fillRect(-hwBase, -len * 0.65, hwBase * 2, fingerWidth * 1.4);
  ctx.restore();

  // 4. Whisper-delicate contour line (never harsh!)
  ctx.strokeStyle =
    isHovered && !isFocused ? 'rgba(199, 73, 108, 0.62)' : 'rgba(148, 96, 82, 0.24)';
  ctx.lineWidth = isHovered && !isFocused ? 2.2 : 1.25;
  ctx.stroke();

  // 5. Ultra-soft silk knuckle creases (subtle bamboo-node refinement)
  ctx.save();
  ctx.strokeStyle = skin.crease;
  ctx.lineCap = 'round';

  const k1 = -len * 0.44;
  const k2 = -len * 0.69;

  ctx.globalAlpha = 0.26;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-hwBase * 0.34, k1);
  ctx.quadraticCurveTo(0, k1 + 3.2, hwBase * 0.34, k1);
  ctx.stroke();

  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.moveTo(-hwBase * 0.24, k1 + 4.8);
  ctx.quadraticCurveTo(0, k1 + 7, hwBase * 0.24, k1 + 4.8);
  ctx.stroke();

  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.moveTo(-hwTip * 0.38, k2);
  ctx.quadraticCurveTo(0, k2 + 2.4, hwTip * 0.38, k2);
  ctx.stroke();
  ctx.restore();

  // 6. Optional customizable finger ring
  if (ringStyle && ringStyle !== 'none') {
    drawFingerRing(ctx, ringStyle, hwBase * 0.87, -len * 0.23);
  }
}

// ============================================================================
// POSE 1: 摊开 (Open · 玉竹舒展)
// ============================================================================

function traceOpenPalm(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  // Slender supple wrist left
  ctx.moveTo(466, 776);
  ctx.bezierCurveTo(462, 706, 456, 646, 408, 586);
  // Cushioned thumb web
  ctx.bezierCurveTo(382, 554, 392, 514, 434, 504);
  // Soft rounded index shoulder
  ctx.bezierCurveTo(458, 480, 466, 454, 496, 446);
  // Graceful arched dorsum across knuckles
  ctx.bezierCurveTo(552, 424, 622, 426, 682, 446);
  ctx.bezierCurveTo(724, 460, 756, 482, 774, 522);
  // Supple outer palm tapering gracefully into slender wrist
  ctx.bezierCurveTo(784, 586, 754, 666, 722, 776);
  ctx.closePath();
}

function drawOpenJadeHand(
  ctx: CanvasRenderingContext2D,
  skin: SkinTone,
  nails: NailRenderData[],
  accessories: HandAccessories,
  activeFingerIndex: number | null,
  hoverFingerIndex: number | null,
  timeSec: number,
  lightPhaseBase: number,
  macroDetail: number
): void {
  const fingers = OPEN_FINGERS;
  ctx.save();

  // 1. Soft sunlit contact shadow on the quilted velvet cushion
  ctx.save();
  ctx.translate(15, 19);
  ctx.fillStyle = 'rgba(76, 48, 40, 0.13)';
  ctx.filter = 'blur(13px)';
  traceOpenPalm(ctx);
  ctx.fill();
  for (const f of fingers) {
    const len = Math.hypot(f.tipX - f.baseX, f.tipY - f.baseY);
    ctx.save();
    ctx.translate(f.baseX, f.baseY);
    ctx.rotate(f.angleRad);
    traceJadeBambooFinger(ctx, len, f.fingerWidth, f.index === 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 2. Sculpted supple dorsal palm ("珠圆玉润")
  ctx.save();
  traceOpenPalm(ctx);
  const palmGrad = ctx.createLinearGradient(355, 435, 805, 735);
  palmGrad.addColorStop(0, skin.highlight);
  palmGrad.addColorStop(0.36, skin.highlight);
  palmGrad.addColorStop(0.62, skin.base);
  palmGrad.addColorStop(0.88, skin.shadow);
  palmGrad.addColorStop(1, skin.deepShadow);
  ctx.fillStyle = palmGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  const pearlGlow = ctx.createRadialGradient(545, 535, 16, 555, 545, 165);
  pearlGlow.addColorStop(0, 'rgba(255, 251, 247, 0.36)');
  pearlGlow.addColorStop(0.55, 'rgba(240, 148, 146, 0.12)');
  pearlGlow.addColorStop(1, 'rgba(240, 148, 146, 0)');
  ctx.fillStyle = pearlGlow;
  ctx.fillRect(360, 410, 440, 360);

  const dimples = [
    [498, 466],
    [580, 448],
    [662, 460],
    [734, 494],
  ];
  for (const [dx, dy] of dimples) {
    const dg = ctx.createRadialGradient(dx, dy, 1, dx, dy, 13);
    dg.addColorStop(0, 'rgba(182, 118, 102, 0.16)');
    dg.addColorStop(1, 'rgba(182, 118, 102, 0)');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(dx, dy, 13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(146, 96, 82, 0.22)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  drawWristBracelet(ctx, accessories.bracelet, 468, 696, 594, 728, 722, 694, timeSec);
  ctx.restore();

  // 3. Render 5 slender jade-bamboo fingers + rings + nails
  for (const f of fingers) {
    const len = Math.hypot(f.tipX - f.baseX, f.tipY - f.baseY);
    ctx.save();
    ctx.translate(f.baseX, f.baseY);
    ctx.rotate(f.angleRad);
    traceJadeBambooFinger(ctx, len, f.fingerWidth, f.index === 0);
    fillJadeFingerShading(
      ctx,
      len,
      f.fingerWidth,
      skin,
      hoverFingerIndex === f.index,
      activeFingerIndex === f.index,
      accessories.rings[f.index]
    );
    ctx.restore();
  }

  for (let i = 0; i < 5; i++) {
    const n = nails[i];
    if (!n) continue;
    drawNailPlate(
      ctx,
      fingers[i],
      skin,
      n.shape,
      n.finish,
      n.cured,
      n.polishCanvas,
      n.artCanvas,
      n.glitterCanvas,
      n.charms,
      lightPhaseBase + i * 0.35,
      hoverFingerIndex === i,
      activeFingerIndex !== null,
      activeFingerIndex === i ? macroDetail : 0
    );
  }

  ctx.restore();
}

// ============================================================================
// POSE 2: 握拳 (Fist · 珠玉轻握 — Boutique Palm-Cupped Manicure Showcase)
// ============================================================================

function traceFistPalmBody(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  // Slender wrist rising smoothly from bottom velvet pillow
  ctx.moveTo(466, 776);
  ctx.bezierCurveTo(462, 690, 444, 622, 396, 558);
  // Cushioned rounded thenar mound (left side of cupped palm)
  ctx.bezierCurveTo(352, 496, 356, 408, 404, 342);
  // Gentle crest arching behind the 4 curled knuckles
  ctx.bezierCurveTo(432, 276, 488, 224, 576, 218);
  ctx.bezierCurveTo(668, 214, 744, 260, 778, 336);
  // Cushioned outer hypothenar palm contour sweeping down to wrist
  ctx.bezierCurveTo(808, 420, 796, 536, 752, 616);
  ctx.bezierCurveTo(732, 658, 722, 712, 718, 776);
  ctx.closePath();
}

function drawFistCurledFinger(
  ctx: CanvasRenderingContext2D,
  f: FingerSpec,
  skin: SkinTone,
  isHovered: boolean,
  isFocused: boolean,
  ringStyle?: RingStyleId
): void {
  const w = f.fingerWidth;
  const hw = w * 0.54;
  const dx = f.tipX - f.baseX;
  const dy = f.tipY - f.baseY;
  const len = Math.hypot(dx, dy);
  const segAngle = Math.atan2(dx, -dy);

  ctx.save();
  ctx.translate(f.baseX, f.baseY);
  ctx.rotate(segAngle);

  ctx.save();
  ctx.translate(4, 10);
  ctx.fillStyle = 'rgba(105, 62, 52, 0.22)';
  ctx.filter = 'blur(7px)';
  ctx.beginPath();
  ctx.ellipse(0, -len * 0.56, hw * 0.92, len * 0.54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(-hw * 0.92, 6);
  ctx.bezierCurveTo(-hw * 1.06, -len * 0.24, -hw * 1.02, -len * 0.72, -hw * 0.82, -len + 12);
  ctx.bezierCurveTo(-hw * 0.55, -len - 12, hw * 0.55, -len - 12, hw * 0.82, -len + 12);
  ctx.bezierCurveTo(hw * 1.02, -len * 0.72, hw * 1.06, -len * 0.24, hw * 0.92, 6);
  ctx.bezierCurveTo(hw * 0.52, 24, -hw * 0.52, 24, -hw * 0.92, 6);
  ctx.closePath();

  const grad = ctx.createLinearGradient(-hw, -len * 0.2, hw, -len * 0.8);
  grad.addColorStop(0, skin.shadow);
  grad.addColorStop(0.24, skin.highlight);
  grad.addColorStop(0.55, skin.base);
  grad.addColorStop(0.86, skin.shadow);
  grad.addColorStop(1, skin.deepShadow);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  const crownGlow = ctx.createRadialGradient(-hw * 0.2, -len * 0.16, 4, 0, -len * 0.16, w * 0.85);
  crownGlow.addColorStop(0, 'rgba(255, 252, 248, 0.45)');
  crownGlow.addColorStop(1, 'rgba(255, 252, 248, 0)');
  ctx.fillStyle = crownGlow;
  ctx.fillRect(-hw * 1.2, -len - 20, hw * 2.4, len + 45);

  const blush = ctx.createRadialGradient(0, -len * 0.76, 4, 0, -len * 0.76, w * 0.72);
  blush.addColorStop(0, 'rgba(236, 128, 130, 0.22)');
  blush.addColorStop(1, 'rgba(236, 128, 130, 0)');
  ctx.fillStyle = blush;
  ctx.fillRect(-hw * 1.2, -len - 20, hw * 2.4, len + 45);

  ctx.strokeStyle = skin.crease;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.44, -len * 0.35);
  ctx.quadraticCurveTo(0, -len * 0.31, hw * 0.44, -len * 0.35);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle =
    isHovered && !isFocused ? 'rgba(199, 73, 108, 0.65)' : 'rgba(146, 94, 80, 0.26)';
  ctx.lineWidth = isHovered && !isFocused ? 2.2 : 1.3;
  ctx.stroke();

  if (ringStyle && ringStyle !== 'none') {
    drawFingerRing(ctx, ringStyle, hw * 0.94, -len * 0.2);
  }

  ctx.restore();
}

function drawFistVelvetHand(
  ctx: CanvasRenderingContext2D,
  skin: SkinTone,
  nails: NailRenderData[],
  accessories: HandAccessories,
  activeFingerIndex: number | null,
  hoverFingerIndex: number | null,
  timeSec: number,
  lightPhaseBase: number,
  macroDetail: number
): void {
  const fingers = FIST_FINGERS;
  ctx.save();

  ctx.save();
  ctx.translate(16, 20);
  ctx.fillStyle = 'rgba(76, 48, 40, 0.14)';
  ctx.filter = 'blur(14px)';
  traceFistPalmBody(ctx);
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceFistPalmBody(ctx);
  const palmGrad = ctx.createLinearGradient(370, 260, 790, 720);
  palmGrad.addColorStop(0, skin.highlight);
  palmGrad.addColorStop(0.35, skin.base);
  palmGrad.addColorStop(0.75, skin.shadow);
  palmGrad.addColorStop(1, skin.deepShadow);
  ctx.fillStyle = palmGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  const cupShadow = ctx.createRadialGradient(595, 428, 22, 595, 435, 165);
  cupShadow.addColorStop(0, 'rgba(138, 82, 72, 0.30)');
  cupShadow.addColorStop(0.55, 'rgba(155, 96, 86, 0.12)');
  cupShadow.addColorStop(1, 'rgba(155, 96, 86, 0)');
  ctx.fillStyle = cupShadow;
  ctx.fillRect(350, 200, 470, 460);

  const heelGlow = ctx.createRadialGradient(540, 565, 20, 560, 575, 150);
  heelGlow.addColorStop(0, 'rgba(255, 248, 243, 0.42)');
  heelGlow.addColorStop(0.55, 'rgba(238, 146, 146, 0.16)');
  heelGlow.addColorStop(1, 'rgba(238, 146, 146, 0)');
  ctx.fillStyle = heelGlow;
  ctx.fillRect(360, 420, 440, 320);

  ctx.strokeStyle = skin.crease;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(478, 494);
  ctx.quadraticCurveTo(596, 514, 712, 462);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(474, 578);
  ctx.quadraticCurveTo(516, 512, 504, 446);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = 'rgba(146, 94, 80, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  drawWristBracelet(ctx, accessories.bracelet, 466, 686, 592, 718, 720, 684, timeSec);
  ctx.restore();

  for (const idx of [1, 2, 3, 4]) {
    const f = fingers[idx];
    drawFistCurledFinger(
      ctx,
      f,
      skin,
      hoverFingerIndex === idx,
      activeFingerIndex === idx,
      accessories.rings[idx]
    );
    const n = nails[idx];
    if (n) {
      drawNailPlate(
        ctx,
        f,
        skin,
        n.shape,
        n.finish,
        n.cured,
        n.polishCanvas,
        n.artCanvas,
        n.glitterCanvas,
        n.charms,
        lightPhaseBase + idx * 0.35,
        hoverFingerIndex === idx,
        activeFingerIndex !== null,
        activeFingerIndex === idx ? macroDetail : 0
      );
    }
  }

  const thumb = fingers[0];
  const tLen = Math.hypot(thumb.tipX - thumb.baseX, thumb.tipY - thumb.baseY);
  ctx.save();
  ctx.translate(thumb.baseX, thumb.baseY);
  ctx.rotate(thumb.angleRad);
  ctx.save();
  ctx.translate(6, 5);
  ctx.fillStyle = 'rgba(105, 62, 52, 0.18)';
  ctx.filter = 'blur(6px)';
  traceJadeBambooFinger(ctx, tLen, thumb.fingerWidth, true);
  ctx.fill();
  ctx.restore();

  traceJadeBambooFinger(ctx, tLen, thumb.fingerWidth, true);
  fillJadeFingerShading(
    ctx,
    tLen,
    thumb.fingerWidth,
    skin,
    hoverFingerIndex === 0,
    activeFingerIndex === 0,
    accessories.rings[0]
  );
  ctx.restore();

  if (nails[0]) {
    drawNailPlate(
      ctx,
      thumb,
      skin,
      nails[0].shape,
      nails[0].finish,
      nails[0].cured,
      nails[0].polishCanvas,
      nails[0].artCanvas,
      nails[0].glitterCanvas,
      nails[0].charms,
      lightPhaseBase,
      hoverFingerIndex === 0,
      activeFingerIndex !== null,
      activeFingerIndex === 0 ? macroDetail : 0
    );
  }

  ctx.restore();
}

// ============================================================================
// POSE 3: 比心 (Heart · 指尖比心 — Iconic Graceful Crossed Finger Heart)
// ============================================================================

function traceHeartPalmBody(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  // Slender graceful wrist rising slightly from lower right-center
  ctx.moveTo(506, 776);
  ctx.bezierCurveTo(502, 694, 488, 626, 444, 560);
  // Plump pearl-smooth thumb mound (thenar cushion) curving up left
  ctx.bezierCurveTo(410, 502, 424, 434, 476, 404);
  // Upper palm transition into index & curled fingers
  ctx.bezierCurveTo(526, 370, 626, 344, 712, 376);
  // Rounded right outer edge framing the curled fingers
  ctx.bezierCurveTo(784, 406, 816, 478, 792, 562);
  ctx.bezierCurveTo(772, 626, 756, 686, 750, 776);
  ctx.closePath();
}

function drawHeartGraceHand(
  ctx: CanvasRenderingContext2D,
  skin: SkinTone,
  nails: NailRenderData[],
  accessories: HandAccessories,
  activeFingerIndex: number | null,
  hoverFingerIndex: number | null,
  timeSec: number,
  lightPhaseBase: number,
  macroDetail: number
): void {
  const fingers = HEART_FINGERS;
  ctx.save();

  ctx.save();
  ctx.translate(16, 20);
  ctx.fillStyle = 'rgba(76, 48, 40, 0.13)';
  ctx.filter = 'blur(14px)';
  traceHeartPalmBody(ctx);
  ctx.fill();
  for (const idx of [1, 0]) {
    const f = fingers[idx];
    const len = Math.hypot(f.tipX - f.baseX, f.tipY - f.baseY);
    ctx.save();
    ctx.translate(f.baseX, f.baseY);
    ctx.rotate(f.angleRad);
    traceJadeBambooFinger(ctx, len, f.fingerWidth, idx === 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 2. INDEX FINGER FIRST (sits behind crossing thumb)
  const indexF = fingers[1];
  const iLen = Math.hypot(indexF.tipX - indexF.baseX, indexF.tipY - indexF.baseY);
  ctx.save();
  ctx.translate(indexF.baseX, indexF.baseY);
  ctx.rotate(indexF.angleRad);
  traceJadeBambooFinger(ctx, iLen, indexF.fingerWidth, false);
  fillJadeFingerShading(
    ctx,
    iLen,
    indexF.fingerWidth,
    skin,
    hoverFingerIndex === 1,
    activeFingerIndex === 1,
    accessories.rings[1]
  );
  ctx.restore();

  if (nails[1]) {
    drawNailPlate(
      ctx,
      indexF,
      skin,
      nails[1].shape,
      nails[1].finish,
      nails[1].cured,
      nails[1].polishCanvas,
      nails[1].artCanvas,
      nails[1].glitterCanvas,
      nails[1].charms,
      lightPhaseBase + 0.35,
      hoverFingerIndex === 1,
      activeFingerIndex !== null,
      activeFingerIndex === 1 ? macroDetail : 0
    );
  }

  // 3. Sculpted supple palm & wrist
  ctx.save();
  traceHeartPalmBody(ctx);
  const palmGrad = ctx.createLinearGradient(420, 360, 800, 730);
  palmGrad.addColorStop(0, skin.highlight);
  palmGrad.addColorStop(0.38, skin.base);
  palmGrad.addColorStop(0.76, skin.shadow);
  palmGrad.addColorStop(1, skin.deepShadow);
  ctx.fillStyle = palmGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  const cupShade = ctx.createRadialGradient(676, 488, 14, 676, 495, 130);
  cupShade.addColorStop(0, 'rgba(136, 78, 68, 0.28)');
  cupShade.addColorStop(0.65, 'rgba(155, 96, 86, 0.1)');
  cupShade.addColorStop(1, 'rgba(155, 96, 86, 0)');
  ctx.fillStyle = cupShade;
  ctx.fillRect(420, 340, 400, 380);

  const thenarGlow = ctx.createRadialGradient(512, 520, 14, 518, 528, 125);
  thenarGlow.addColorStop(0, 'rgba(255, 250, 245, 0.42)');
  thenarGlow.addColorStop(0.55, 'rgba(238, 144, 146, 0.16)');
  thenarGlow.addColorStop(1, 'rgba(238, 144, 146, 0)');
  ctx.fillStyle = thenarGlow;
  ctx.fillRect(410, 390, 260, 280);

  ctx.strokeStyle = skin.crease;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(558, 594);
  ctx.quadraticCurveTo(584, 514, 560, 444);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = 'rgba(146, 94, 80, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  drawWristBracelet(ctx, accessories.bracelet, 504, 688, 628, 720, 752, 684, timeSec);
  ctx.restore();

  // 4. Curled Middle (2), Ring (3), and Pinky (4)
  for (const idx of [2, 3, 4]) {
    const f = fingers[idx];
    drawFistCurledFinger(
      ctx,
      f,
      skin,
      hoverFingerIndex === idx,
      activeFingerIndex === idx,
      accessories.rings[idx]
    );
    const n = nails[idx];
    if (n) {
      drawNailPlate(
        ctx,
        f,
        skin,
        n.shape,
        n.finish,
        n.cured,
        n.polishCanvas,
        n.artCanvas,
        n.glitterCanvas,
        n.charms,
        lightPhaseBase + idx * 0.35,
        hoverFingerIndex === idx,
        activeFingerIndex !== null,
        activeFingerIndex === idx ? macroDetail : 0
      );
    }
  }

  // 5. THUMB CROSSING IN FRONT
  const thumb = fingers[0];
  const tLen = Math.hypot(thumb.tipX - thumb.baseX, thumb.tipY - thumb.baseY);
  ctx.save();
  ctx.translate(thumb.baseX, thumb.baseY);
  ctx.rotate(thumb.angleRad);

  ctx.save();
  ctx.translate(7, 8);
  ctx.fillStyle = 'rgba(105, 58, 50, 0.22)';
  ctx.filter = 'blur(8px)';
  traceJadeBambooFinger(ctx, tLen, thumb.fingerWidth, true);
  ctx.fill();
  ctx.restore();

  traceJadeBambooFinger(ctx, tLen, thumb.fingerWidth, true);
  fillJadeFingerShading(
    ctx,
    tLen,
    thumb.fingerWidth,
    skin,
    hoverFingerIndex === 0,
    activeFingerIndex === 0,
    accessories.rings[0]
  );
  ctx.restore();

  if (nails[0]) {
    drawNailPlate(
      ctx,
      thumb,
      skin,
      nails[0].shape,
      nails[0].finish,
      nails[0].cured,
      nails[0].polishCanvas,
      nails[0].artCanvas,
      nails[0].glitterCanvas,
      nails[0].charms,
      lightPhaseBase,
      hoverFingerIndex === 0,
      activeFingerIndex !== null,
      activeFingerIndex === 0 ? macroDetail : 0
    );
  }

  // 6. Whisper-delicate floating champagne-rose heart glint hovering above the finger-heart!
  const floatY = Math.sin(timeSec * 2.1) * 5;
  const pulse = 0.88 + Math.sin(timeSec * 2.8) * 0.12;
  ctx.save();
  ctx.translate(546, 174 + floatY);
  ctx.scale(pulse, pulse);
  const hGrad = ctx.createRadialGradient(-4, -6, 2, 0, 0, 26);
  hGrad.addColorStop(0, 'rgba(255, 224, 232, 0.88)');
  hGrad.addColorStop(0.55, 'rgba(224, 114, 146, 0.68)');
  hGrad.addColorStop(1, 'rgba(199, 73, 108, 0.35)');
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-22, 1, -20, -18, 0, -6);
  ctx.bezierCurveTo(20, -18, 22, 1, 0, 14);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(218, 174, 104, 0.72)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Tiny champagne starlight beside the heart
  ctx.fillStyle = 'rgba(232, 190, 116, 0.85)';
  ctx.beginPath();
  const sx = 24;
  const sy = -12;
  ctx.moveTo(sx, sy - 6);
  ctx.lineTo(sx + 1.8, sy - 1.8);
  ctx.lineTo(sx + 6, sy);
  ctx.lineTo(sx + 1.8, sy + 1.8);
  ctx.lineTo(sx, sy + 6);
  ctx.lineTo(sx - 1.8, sy + 1.8);
  ctx.lineTo(sx - 6, sy);
  ctx.lineTo(sx - 1.8, sy - 1.8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// NAIL PLATE, FINISH SHADERS, 3D CHARMS & TOOL CURSOR
// ============================================================================

/**
 * Renders an individual nail plate (bare nail bed + offscreen painted layers + finish lighting + 3D charms + cuticle rim).
 */
export function drawNailPlate(
  ctx: CanvasRenderingContext2D,
  finger: FingerSpec,
  skin: SkinTone,
  shape: NailShape,
  finish: FinishType,
  cured: boolean,
  polishCanvas: HTMLCanvasElement,
  artCanvas: HTMLCanvasElement,
  glitterCanvas: HTMLCanvasElement,
  charms: PlacedCharm[],
  lightAngleOffset: number,
  isHovering: boolean,
  isActiveFocusedFinger: boolean,
  macroDetail = 0,
  coverage = 0,
  _isCuticleOiled = false,
  textureIntensity = 0.8,
  lightDirX = -0.32,
  lightDirY = -0.38,
  lockedNailLightX?: number,
  lockedNailLightY?: number,
  brushSheen = 0,
  weatherOptics?: NailWeatherOptics,
  brighteningState?: { exfoliated: boolean; brightened: boolean },
  overlayTexture: PolishOverlayType = 'none',
  overlayStrength = 0
): void {
  const w = finger.nailWidth;
  const h = finger.nailHeight;
  const sx = finger.nailScaleX ?? 1;
  const sy = finger.nailScaleY ?? 1;
  const isBareNatural = coverage < 4 && charms.length === 0 && (shape === 'round' || shape === 'almond');
  const isExfoliated = brighteningState?.exfoliated ?? false;
  const isBrightened = brighteningState?.brightened ?? true;
  const ao = computeNailCurvatureAO(finger, shape, coverage, cured, lightDirX, lightDirY, macroDetail);
  const palette = getSkinAoPalette(skin.id);

  // Nail-plate-space locked specular coordinates from fixedLightSource cache + weather sky angle offset:
  const domeLightX = Math.max(
    -1,
    Math.min(
      1,
      (lockedNailLightX !== undefined ? lockedNailLightX : lightDirX * 1.55) +
        (weatherOptics?.lightOffsetX ?? 0)
    )
  );
  const domeLightY = Math.max(
    -1,
    Math.min(
      1,
      (lockedNailLightY !== undefined ? lockedNailLightY : lightDirY * 1.45) +
        (weatherOptics?.lightOffsetY ?? 0)
    )
  );

  ctx.save();
  ctx.translate(finger.nailCenterX, finger.nailCenterY);
  ctx.rotate(finger.angleRad);
  ctx.scale(sx, sy);

  // 0A. Free-Edge-Only Directional Tip Shadow (strictly clipped to overhanging tip y < -h*0.20,
  //     ZERO drop shadow at the nail root so the cuticle never looks floating or pasted-on!)
  if (!isBareNatural || shape !== 'round') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-w * 0.85, -h * 0.95, w * 1.7, h * 0.76);
    ctx.clip();
    ctx.translate(ao.tipShadowOffsetX, ao.tipShadowOffsetY);
    traceNailPath(ctx, shape, w, h);
    ctx.fillStyle = `rgba(${palette.creviceRgb}, ${ao.tipShadowAlpha.toFixed(3)})`;
    ctx.fill();
    ctx.restore();
  }

  // 0B. Pre-Nail Soft Feathered Dermal Groove AO (softly seats the nail plate into the finger flesh with zero hard edge)
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = `rgba(${palette.cavityRgb}, ${(ao.rootDepth * 0.36).toFixed(3)})`;
  ctx.shadowBlur = Math.max(2.4, w * 0.14);
  traceProximalFoldContour(ctx, w, h, 1.02, 1.025, false);
  ctx.strokeStyle = `rgba(${palette.cavityRgb}, ${(ao.rootDepth * 0.2).toFixed(3)})`;
  ctx.lineWidth = Math.max(1.4, w * 0.065);
  ctx.stroke();
  ctx.restore();

  // Clip all nail layers inside the sculpted nail contour
  ctx.save();
  traceNailPath(ctx, shape, w, h);
  ctx.clip();

  // 1. Seamless natural porcelain-rose nail bed completely covering the trimmed photo nail
  ctx.save();
  ctx.globalAlpha = isBareNatural ? 0.88 : 0.98;
  const bedGrad = ctx.createLinearGradient(0, h * 0.52, 0, -h * 0.58);
  bedGrad.addColorStop(0, '#F5D6D2');
  bedGrad.addColorStop(0.58, '#F9E0DC');
  bedGrad.addColorStop(0.82, '#FCEEEB');
  bedGrad.addColorStop(1, '#FFF9F6');
  ctx.fillStyle = bedGrad;
  ctx.fillRect(-w * 0.72, -h * 0.82, w * 1.44, h * 1.56);

  // Delicate milky-ivory lunula (natural half-moon near cuticle)
  ctx.fillStyle = 'rgba(255, 252, 250, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.48, w * 0.34, h * 0.14, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Macro Keratin Micro-Ridges (ultra-delicate longitudinal nail plate texture visible on zoom!)
  if (macroDetail > 0.08) {
    ctx.save();
    ctx.globalAlpha = 0.24 * macroDetail;
    const ridgeCount = 13;
    for (let r = 0; r < ridgeCount; r++) {
      const frac = (r / (ridgeCount - 1)) * 2 - 1;
      const rx = frac * w * 0.42;
      ctx.strokeStyle = r % 2 === 0 ? 'rgba(255, 252, 250, 0.55)' : 'rgba(176, 114, 110, 0.28)';
      ctx.lineWidth = 0.35;
      ctx.beginPath();
      ctx.moveTo(rx * 0.9, h * 0.48);
      ctx.quadraticCurveTo(rx * 1.04, 0, rx * 0.72, -h * 0.52);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Painted base polish offscreen texture mapped 1:1 via canonical NAIL_UV_BOUNDS
  const uvX = w * NAIL_UV_BOUNDS.minX;
  const uvY = h * NAIL_UV_BOUNDS.minY;
  const uvW = w * NAIL_UV_BOUNDS.width;
  const uvH = h * NAIL_UV_BOUNDS.height;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(polishCanvas, uvX, uvY, uvW, uvH);

  // 3. French tip / Blush / Fine art liner offscreen texture (1:1 UV aligned)
  ctx.drawImage(artCanvas, uvX, uvY, uvW, uvH);

  // 4. Glitter flakes offscreen texture (1:1 UV aligned)
  ctx.drawImage(glitterCanvas, uvX, uvY, uvW, uvH);

  // 4.2 Polish Overlay Texture Layer ("叠色纹理": 裂纹漆 / 流沙颗粒 / 极光镭射粉)
  //     Layered cleanly on top of painted base polish and beneath the topcoat specular dome.
  if (overlayTexture !== 'none' && overlayStrength > 0.02 && coverage >= 4) {
    drawPolishOverlayTexture(
      ctx,
      uvX,
      uvY,
      uvW,
      uvH,
      overlayTexture,
      overlayStrength,
      textureIntensity,
      macroDetail,
      coverage,
      lightAngleOffset
    );
  }

  // 4.5 Procedural Canvas-Texture Surface Overlay Filter (micro-lacquer sheen, frosted matte silica,
  //     organic porcelain crackle fissures, iridescent pearl mica, or magnetic cat-eye crystal grain)
  if (finish !== 'dewdrop') {
    drawNailTextureOverlayFilter(
      ctx,
      uvX,
      uvY,
      uvW,
      uvH,
      finish,
      cured,
      textureIntensity,
      macroDetail,
      coverage
    );
  }

  // 5A. Real-time Light-Coupled Transverse C-Curve Shading & Lateral Nail-Groove AO
  const depthScale = isBareNatural ? 0.52 : 0.88;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const curveShade = ctx.createLinearGradient(-w * 0.51, 0, w * 0.51, 0);
  curveShade.addColorStop(0, `rgba(${palette.creviceRgb}, ${(ao.leftGrooveDepth * depthScale * 0.82).toFixed(3)})`);
  curveShade.addColorStop(0.16, `rgba(${palette.cavityRgb}, ${(ao.leftGrooveDepth * depthScale * 0.24).toFixed(3)})`);
  curveShade.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  curveShade.addColorStop(0.84, `rgba(${palette.cavityRgb}, ${(ao.rightGrooveDepth * depthScale * 0.24).toFixed(3)})`);
  curveShade.addColorStop(1, `rgba(${palette.creviceRgb}, ${(ao.rightGrooveDepth * depthScale * 0.82).toFixed(3)})`);
  ctx.fillStyle = curveShade;
  ctx.fillRect(-w * 0.6, -h * 0.74, w * 1.2, h * 1.4);

  // 5B. Curved Proximal Nail-Root Ambient Occlusion (feathered rosy dermal falloff following growth dive)
  const rootCenterX = -ao.localLightX * w * 0.12;
  const rootCenterY = h * 0.56;
  const rootRadius = Math.max(w * 0.64, h * (0.34 + ao.longitudinalArch * 0.08));
  const curvedRootAO = ctx.createRadialGradient(
    rootCenterX,
    rootCenterY,
    w * 0.06,
    rootCenterX,
    rootCenterY,
    rootRadius
  );
  curvedRootAO.addColorStop(0, `rgba(${palette.creviceRgb}, ${(ao.rootDepth * 0.72 * depthScale).toFixed(3)})`);
  curvedRootAO.addColorStop(0.45, `rgba(${palette.cavityRgb}, ${(ao.rootDepth * 0.34 * depthScale).toFixed(3)})`);
  curvedRootAO.addColorStop(0.78, `rgba(${palette.cavityRgb}, ${(ao.rootDepth * 0.08 * depthScale).toFixed(3)})`);
  curvedRootAO.addColorStop(1, `rgba(${palette.cavityRgb}, 0)`);
  ctx.fillStyle = curvedRootAO;
  ctx.fillRect(-w * 0.6, h * 0.04, w * 1.2, h * 0.62);

  // Feathered inner proximal cuticle contact shading hugging the exact lower Bezier inside the nail plate
  ctx.shadowColor = `rgba(${palette.creviceRgb}, ${(ao.creviceDepth * 0.38 * depthScale).toFixed(3)})`;
  ctx.shadowBlur = Math.max(1.8, w * 0.08);
  traceProximalFoldContour(ctx, w, h, 0.992, 0.994, false);
  ctx.strokeStyle = `rgba(${palette.creviceRgb}, ${(ao.creviceDepth * 0.34 * depthScale).toFixed(3)})`;
  ctx.lineWidth = Math.max(0.85, w * (0.036 + ao.longitudinalArch * 0.012));
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // 5C. Nail-Edge Brightening Optics (dull unprepped keratin edge -> frosted exfoliating scrub -> UV translucent luminous rim)
  const edgeClarityWeight = Math.max(0.38, 1 - coverage / 138);
  if (!isBrightened) {
    // Subtle natural dull/muted yellowish-taupe keratin cast along the free-edge & lateral borders prior to brightening
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const dullTipGrad = ctx.createRadialGradient(0, -h * 0.56, w * 0.08, 0, -h * 0.34, Math.max(w, h) * 0.62);
    dullTipGrad.addColorStop(0, `rgba(176, 152, 124, ${(0.42 * edgeClarityWeight).toFixed(3)})`);
    dullTipGrad.addColorStop(0.55, `rgba(182, 160, 134, ${(0.22 * edgeClarityWeight).toFixed(3)})`);
    dullTipGrad.addColorStop(1, 'rgba(182, 160, 134, 0)');
    ctx.fillStyle = dullTipGrad;
    ctx.fillRect(-w * 0.6, -h * 0.72, w * 1.2, h * 0.78);

    // Muted inner perimeter keratin dullness around lateral & free-edge border
    ctx.shadowColor = `rgba(150, 126, 102, ${(0.36 * edgeClarityWeight).toFixed(3)})`;
    ctx.shadowBlur = Math.max(2.6, w * 0.14);
    traceNailPath(ctx, shape, w, h);
    ctx.strokeStyle = `rgba(166, 140, 114, ${(0.44 * edgeClarityWeight).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.8, w * 0.095);
    ctx.stroke();
    ctx.restore();

    // If exfoliating scrub cream has been brushed on (awaiting UV activation):
    // delicate frosted micro-scrub emulsion + crystalline mineral granules hugging the nail perimeter
    if (isExfoliated) {
      ctx.save();
      ctx.shadowColor = 'rgba(222, 245, 242, 0.72)';
      ctx.shadowBlur = Math.max(2.5, w * 0.12);
      traceNailPath(ctx, shape, w, h);
      ctx.strokeStyle = 'rgba(244, 252, 250, 0.78)';
      ctx.lineWidth = Math.max(1.7, w * 0.082);
      ctx.stroke();

      // Frosted tip veil signaling active exfoliating cream ready for UV brightening
      ctx.shadowBlur = 0;
      const scrubVeil = ctx.createRadialGradient(0, -h * 0.44, 2, 0, -h * 0.25, Math.max(w, h) * 0.56);
      scrubVeil.addColorStop(0, 'rgba(244, 253, 251, 0.52)');
      scrubVeil.addColorStop(0.65, 'rgba(232, 246, 248, 0.22)');
      scrubVeil.addColorStop(1, 'rgba(232, 246, 248, 0)');
      ctx.fillStyle = scrubVeil;
      ctx.fillRect(-w * 0.58, -h * 0.7, w * 1.16, h * 0.85);

      // Deterministic micro-scrub pearl mineral beads resting near the nail perimeter & free edge
      const beadCount = 14 + Math.round(macroDetail * 10);
      for (let b = 0; b < beadCount; b++) {
        const ang = (b / beadCount) * Math.PI * 1.65 - Math.PI * 1.32;
        const radial = 0.36 + ((b * 13.7) % 1) * 0.1;
        const bx = Math.cos(ang) * w * radial;
        const by = Math.sin(ang) * h * (radial + 0.06) - h * 0.06;
        const br = (0.75 + ((b * 7.3) % 1) * 0.85) * (1 + macroDetail * 0.25);
        ctx.fillStyle = b % 3 === 0 ? 'rgba(255, 255, 255, 0.92)' : b % 3 === 1 ? 'rgba(218, 247, 243, 0.85)' : 'rgba(229, 232, 255, 0.82)';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  } else {
    // UV-Activated Nail-Edge Brightening: crystal-clear translucent free-edge & luminous porcelain rim
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const crystalWeight = Math.max(0.42, 1 - coverage / 155);
    const brightTipGrad = ctx.createRadialGradient(
      0,
      -h * 0.5,
      w * 0.05,
      0,
      -h * 0.32,
      Math.max(w, h) * 0.58
    );
    brightTipGrad.addColorStop(0, `rgba(255, 254, 255, ${(0.54 * crystalWeight).toFixed(3)})`);
    brightTipGrad.addColorStop(0.45, `rgba(238, 247, 255, ${(0.28 * crystalWeight).toFixed(3)})`);
    brightTipGrad.addColorStop(0.8, `rgba(255, 240, 248, ${(0.1 * crystalWeight).toFixed(3)})`);
    brightTipGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = brightTipGrad;
    ctx.fillRect(-w * 0.6, -h * 0.72, w * 1.2, h * 0.84);

    // Translucent luminous inner perimeter catchlight lifting the free-edge & side walls
    ctx.shadowColor = `rgba(232, 244, 255, ${(0.62 * crystalWeight).toFixed(3)})`;
    ctx.shadowBlur = Math.max(2.4, w * 0.11);
    traceNailPath(ctx, shape, w, h);
    ctx.strokeStyle = `rgba(255, 253, 255, ${(0.62 * crystalWeight).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.25, w * 0.056);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Finish Topcoat Shaders + Weather-Coupled Natural Light Refraction & Volumetric Specular
  drawFinishOverlay(
    ctx,
    w,
    h,
    finish,
    cured,
    domeLightX,
    domeLightY,
    macroDetail,
    isBareNatural && finish === 'gloss' ? Math.min(0.42, textureIntensity) : textureIntensity,
    brushSheen,
    weatherOptics
  );

  // 6.5 Surface-Mounted 3D Optical Water-Droplet Canvas Texture Filter (sits physically atop glossy topcoat)
  if (finish === 'dewdrop') {
    drawNailTextureOverlayFilter(
      ctx,
      uvX,
      uvY,
      uvW,
      uvH,
      'dewdrop',
      cured,
      textureIntensity,
      macroDetail,
      coverage
    );
  }

  ctx.restore(); // end nail clip

  // 7. Delicate hover / free-edge contour highlight (shows on ANY non-focused finger so neighboring nails invite direct click-to-switch!)
  if (isHovering && !isActiveFocusedFinger) {
    ctx.save();
    ctx.shadowColor = 'rgba(199, 73, 108, 0.45)';
    ctx.shadowBlur = 6;
    traceNailPath(ctx, shape, w, h);
    ctx.strokeStyle = 'rgba(199, 73, 108, 0.92)';
    ctx.lineWidth = 1.85;
    ctx.stroke();
    ctx.restore();
  } else {
    // Upper free-edge contour rim: muted before brightening, crystal-translucent pearl after UV brightening
    ctx.save();
    ctx.beginPath();
    ctx.rect(-w * 0.85, -h * 0.95, w * 1.7, h * 1.08);
    ctx.clip();
    traceNailPath(ctx, shape, w, h);
    if (isBrightened) {
      ctx.shadowColor = 'rgba(226, 242, 255, 0.55)';
      ctx.shadowBlur = Math.max(2.2, w * 0.08);
      ctx.strokeStyle = isBareNatural ? 'rgba(255, 253, 255, 0.72)' : 'rgba(255, 252, 255, 0.56)';
      ctx.lineWidth = 1.05;
    } else {
      ctx.strokeStyle = isBareNatural ? 'rgba(154, 126, 106, 0.34)' : 'rgba(136, 104, 88, 0.3)';
      ctx.lineWidth = 0.85;
    }
    ctx.stroke();
    ctx.restore();
  }

  // 8. Placed 3D Nail Charms & Decals
  for (const charm of charms) {
    const cx = charm.nx * w;
    const cy = charm.ny * h;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(charm.rotation);
    const size = Math.min(w, h) * 0.28 * charm.scale;
    drawCharm(ctx, charm.type, size, charm.tint);
    ctx.restore();
  }

  ctx.restore();
}

function drawFinishOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  finish: FinishType,
  cured: boolean,
  domeLightX: number,
  domeLightY: number,
  macroDetail = 0,
  textureIntensity = 0.8,
  brushSheen = 0,
  weatherOptics?: NailWeatherOptics
): void {
  const lx = Math.max(-1, Math.min(1, domeLightX));
  const ly = Math.max(-1, Math.min(1, domeLightY));
  const inten = Math.max(0.15, Math.min(1.0, textureIntensity));
  const wetBoost = 1 + brushSheen * 0.26;
  const specRgb = weatherOptics?.specularColorRgb ?? '255, 255, 255';
  const weatherSpecMult = weatherOptics?.specularIntensity ?? 1;
  const bloomSpread = weatherOptics?.bloomSpread ?? 1;
  const catchScale = weatherOptics?.catchlightScale ?? 1;
  const rimRgb = weatherOptics?.rimBounceRgb ?? '255, 255, 255';
  const rimFactor = weatherOptics?.rimBounceAlpha ?? 0.34;

  // Environmental seasonal weather color-temperature wash across the nail dome
  if (weatherOptics && weatherOptics.ambientWashAlpha > 0) {
    ctx.save();
    ctx.globalCompositeOperation = weatherOptics.weather === 'rainy' ? 'soft-light' : 'screen';
    const envGrad = ctx.createLinearGradient(-w * 0.52, -h * 0.56, w * 0.52, h * 0.52);
    envGrad.addColorStop(
      0,
      `rgba(${weatherOptics.ambientTintRgb}, ${(weatherOptics.ambientWashAlpha * 1.15).toFixed(3)})`
    );
    envGrad.addColorStop(
      0.55,
      `rgba(${weatherOptics.ambientTintRgb}, ${(weatherOptics.ambientWashAlpha * 0.48).toFixed(3)})`
    );
    envGrad.addColorStop(1, `rgba(${weatherOptics.ambientTintRgb}, 0)`);
    ctx.fillStyle = envGrad;
    ctx.fillRect(-w * 0.6, -h * 0.65, w * 1.2, h * 1.3);
    ctx.restore();
  }

  if (finish === 'matte') {
    const matteScale = (0.45 + inten * 0.95) * (0.86 + weatherSpecMult * 0.14);
    const matteCx = lx * w * 0.26;
    const matteCy = ly * h * 0.22;
    const matteGrad = ctx.createRadialGradient(
      matteCx,
      matteCy,
      2,
      matteCx * 0.35,
      matteCy * 0.35,
      h * 0.68 * bloomSpread
    );
    matteGrad.addColorStop(
      0,
      `rgba(${specRgb}, ${Math.min(0.44, (cured ? 0.25 : 0.18) * matteScale * wetBoost)})`
    );
    matteGrad.addColorStop(0.65, `rgba(${specRgb}, ${0.07 * matteScale})`);
    matteGrad.addColorStop(
      1,
      weatherOptics?.weather === 'rainy'
        ? `rgba(28, 36, 48, ${0.14 * matteScale})`
        : `rgba(40, 28, 30, ${0.11 * matteScale})`
    );
    ctx.fillStyle = matteGrad;
    ctx.fillRect(-w * 0.6, -h * 0.65, w * 1.2, h * 1.3);

    // Subtle frosted velvet grain visible at higher matte intensity & amplified in macro
    const grainAlpha = Math.max(macroDetail * 0.28, (inten - 0.35) * 0.18);
    if (grainAlpha > 0.03) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.36, grainAlpha * (0.65 + inten * 0.65));
      const count = Math.round(22 + inten * 38);
      for (let i = 0; i < count; i++) {
        const gx = (((i * 17.31) % 1) - 0.5) * w * 0.92;
        const gy = (((i * 29.73) % 1) - 0.5) * h * 0.94;
        ctx.fillStyle = i % 2 === 0 ? `rgba(${specRgb}, 0.78)` : 'rgba(72,48,50,0.36)';
        ctx.fillRect(gx, gy, 0.6, 0.6);
      }
      ctx.restore();
    }
    return;
  }

  if (finish === 'pearl') {
    const pearlScale = 0.35 + inten * 0.95;
    const shiftX = lx * w * 0.34;
    const shiftY = ly * h * 0.16;
    const pearlGrad = ctx.createLinearGradient(
      -w * 0.52 + shiftX,
      -h * 0.42 + shiftY,
      w * 0.52 + shiftX,
      h * 0.42 + shiftY
    );
    pearlGrad.addColorStop(0, `rgba(255, 232, 248, ${0.09 * pearlScale})`);
    pearlGrad.addColorStop(0.32, `rgba(255, 255, 255, ${Math.min(0.6, 0.36 * pearlScale)})`);
    pearlGrad.addColorStop(0.52, `rgba(222, 244, 255, ${Math.min(0.46, 0.28 * pearlScale)})`);
    pearlGrad.addColorStop(0.72, `rgba(255, 230, 244, ${Math.min(0.42, 0.25 * pearlScale)})`);
    pearlGrad.addColorStop(1, `rgba(255, 255, 255, ${0.06 * pearlScale})`);
    ctx.fillStyle = pearlGrad;
    ctx.fillRect(-w * 0.6, -h * 0.65, w * 1.2, h * 1.3);

    // Angle-stable mother-of-pearl flecks (locked in nail space, zero zoom or cursor flicker)
    const fleckCount = Math.round(10 + inten * 30);
    const fleckAlphaBase = 0.34 * inten;
    const spotNx = lx * 0.36;
    const spotNy = ly * 0.38;
    ctx.save();
    for (let i = 0; i < fleckCount; i++) {
      const fx = (((i * 19.37) % 1) - 0.5) * 0.84;
      const fy = (((i * 31.19) % 1) - 0.5) * 0.88;
      const d2 = (fx - spotNx) * (fx - spotNx) + (fy - spotNy) * (fy - spotNy);
      const glint = 0.28 + 0.72 * Math.exp(-d2 * 5.2);
      ctx.fillStyle = i % 3 === 0 ? '#FFE6F5' : i % 3 === 1 ? '#E0F4FF' : '#FFFFFF';
      ctx.globalAlpha = Math.min(0.88, fleckAlphaBase * glint);
      ctx.beginPath();
      ctx.arc(fx * w, fy * h, 0.65 + inten * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (finish === 'cateye') {
    const catScale = 0.35 + inten * 0.95;
    // Magnetic cat-eye beam locked strictly in nail-plate coordinates
    const sway = (ly * 0.28 + lx * 0.18) * h;
    ctx.save();
    ctx.rotate(-0.42 + lx * 0.14);
    const catGrad = ctx.createLinearGradient(0, -h * 0.55 + sway, 0, h * 0.35 + sway);
    catGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    catGrad.addColorStop(0.32, `rgba(235, 220, 255, ${0.2 * catScale})`);
    catGrad.addColorStop(0.47, `rgba(255, 250, 255, ${Math.min(0.86, 0.66 * catScale)})`);
    catGrad.addColorStop(0.53, `rgba(255, 255, 255, ${Math.min(0.94, 0.78 * catScale)})`);
    catGrad.addColorStop(0.68, `rgba(210, 238, 255, ${0.22 * catScale})`);
    catGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = catGrad;
    ctx.fillRect(-w, -h, w * 2, h * 2);

    // Crystalline magnetic dust aligned along the locked cat-eye beam (invariant across zoom)
    const dustCount = Math.round(12 + inten * 30);
    for (let i = 0; i < dustCount; i++) {
      const mx = (((i * 23.71) % 1) - 0.5) * w * 0.95;
      const myOff = (((i * 13.17) % 1) - 0.5) * h * 0.22;
      const my = sway + myOff;
      const spark = 0.42 + 0.58 * Math.exp(-(myOff * myOff) / Math.max(1, h * h * 0.012));
      ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#E3D4FF';
      ctx.globalAlpha = Math.min(0.88, 0.46 * inten * spark);
      ctx.beginPath();
      ctx.arc(mx, my, 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const finishSpecularScale =
    finish === 'crackle' ? 0.68 : finish === 'dewdrop' ? 1.08 : 1;
  const glossMult = (0.48 + inten * 0.68) * wetBoost * finishSpecularScale * weatherSpecMult;
  const glossAlpha = (cured ? 0.66 : 0.46) * glossMult;
  const secondaryAlpha = (cured ? 0.34 : 0.22) * glossMult;

  ctx.save();

  // Layer A: Volumetric 3D nail-dome softbox bloom modulated by weather diffusion & tint
  const bloomX = lx * w * 0.30;
  const bloomY = ly * h * 0.30;
  const domeBloom = ctx.createRadialGradient(
    bloomX,
    bloomY,
    w * 0.02,
    bloomX * 0.72,
    bloomY * 0.72,
    Math.max(w * 0.56, h * 0.42) * bloomSpread
  );
  domeBloom.addColorStop(
    0,
    `rgba(${specRgb}, ${Math.min(0.62, (cured ? 0.38 : 0.28) * glossMult + brushSheen * 0.16)})`
  );
  domeBloom.addColorStop(
    0.45,
    `rgba(${specRgb}, ${Math.min(0.28, (0.11 + brushSheen * 0.08) * glossMult * bloomSpread)})`
  );
  domeBloom.addColorStop(1, `rgba(${specRgb}, 0)`);
  ctx.fillStyle = domeBloom;
  ctx.fillRect(-w * 0.6, -h * 0.65, w * 1.2, h * 1.3);

  // Layer B: Curved cylindrical C-curve liquid-gel reflection ribbon
  const ribbonX = lx * w * 0.27;
  const ribbonY = ly * h * 0.12;
  const edgeTaper = 1 - Math.abs(lx) * 0.32;
  const rw = w * 0.082 * edgeTaper * (weatherOptics?.weather === 'cloudy' ? 1.22 : 1);
  const curveBow = -lx * w * 0.095;

  const ribbonGrad = ctx.createLinearGradient(ribbonX - rw * 1.4, -h * 0.42 + ribbonY, ribbonX + rw * 1.4, h * 0.36 + ribbonY);
  ribbonGrad.addColorStop(0, `rgba(${specRgb}, ${Math.min(0.88, glossAlpha * 0.92)})`);
  ribbonGrad.addColorStop(0.55, `rgba(${specRgb}, ${Math.min(0.76, glossAlpha * 0.76)})`);
  ribbonGrad.addColorStop(1, `rgba(${specRgb}, ${Math.min(0.34, glossAlpha * 0.35)})`);
  ctx.fillStyle = ribbonGrad;
  ctx.beginPath();
  ctx.moveTo(ribbonX - rw * 0.75, -h * 0.38 + ribbonY);
  ctx.bezierCurveTo(
    ribbonX - rw * 1.25 + curveBow,
    -h * 0.1 + ribbonY,
    ribbonX - rw * 1.1 + curveBow,
    h * 0.16 + ribbonY,
    ribbonX - rw * 0.35,
    h * 0.33 + ribbonY
  );
  ctx.bezierCurveTo(
    ribbonX + rw * 0.45 + curveBow * 0.65,
    h * 0.18 + ribbonY,
    ribbonX + rw * 0.65 + curveBow * 0.65,
    -h * 0.08 + ribbonY,
    ribbonX + rw * 0.55,
    -h * 0.35 + ribbonY
  );
  ctx.closePath();
  ctx.fill();

  // Layer B2: Rainy/Overcast twin window-pane cool sky reflection band (characteristic wet-window refraction)
  if (weatherOptics && weatherOptics.windowDoubleRefraction > 0.05) {
    const winAlpha = Math.min(0.48, glossAlpha * 0.65 * weatherOptics.windowDoubleRefraction);
    const twinX = ribbonX + w * 0.18;
    const twinW = rw * 0.52;
    ctx.fillStyle = `rgba(${rimRgb}, ${winAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(twinX - twinW * 0.6, -h * 0.32 + ribbonY);
    ctx.bezierCurveTo(
      twinX - twinW + curveBow * 0.5,
      -h * 0.06 + ribbonY,
      twinX - twinW * 0.8 + curveBow * 0.5,
      h * 0.15 + ribbonY,
      twinX - twinW * 0.2,
      h * 0.28 + ribbonY
    );
    ctx.bezierCurveTo(
      twinX + twinW * 0.45 + curveBow * 0.35,
      h * 0.14 + ribbonY,
      twinX + twinW * 0.55 + curveBow * 0.35,
      -h * 0.08 + ribbonY,
      twinX + twinW * 0.4,
      -h * 0.3 + ribbonY
    );
    ctx.closePath();
    ctx.fill();
  }

  // Layer C: Focused apex specular highlight dot modulated by weather sharpness & color temperature
  const spotX = lx * w * 0.31;
  const spotY = ly * h * 0.31 - h * 0.04;
  const spotRx = w * (0.095 + brushSheen * 0.025) * (1 - Math.abs(lx) * 0.22) * catchScale;
  const spotRy = h * (0.068 + brushSheen * 0.018) * (1 - Math.abs(ly) * 0.18) * catchScale;
  const spotTilt = -lx * 0.42;

  // Soft outer wet halo around the catchlight
  const spotHalo = ctx.createRadialGradient(spotX, spotY, 0.5, spotX, spotY, Math.max(spotRx, spotRy) * 2.1 * bloomSpread);
  spotHalo.addColorStop(0, `rgba(${specRgb}, ${Math.min(0.76, (cured ? 0.56 : 0.42) * glossMult)})`);
  spotHalo.addColorStop(0.5, `rgba(${specRgb}, ${Math.min(0.3, 0.2 * glossMult)})`);
  spotHalo.addColorStop(1, `rgba(${specRgb}, 0)`);
  ctx.fillStyle = spotHalo;
  ctx.beginPath();
  ctx.arc(spotX, spotY, Math.max(spotRx, spotRy) * 2.1 * bloomSpread, 0, Math.PI * 2);
  ctx.fill();

  // Crisp pure-light inner specular bead
  ctx.fillStyle = `rgba(${specRgb}, ${Math.min(0.96, (cured ? 0.92 : 0.7) * glossMult)})`;
  ctx.beginPath();
  ctx.ellipse(spotX, spotY, spotRx * 0.72, spotRy * 0.58, spotTilt, 0, Math.PI * 2);
  ctx.fill();

  // Layer C2: Sunlit Micro-Prism Dispersion Fringe (sunny weather crystal sunlight refraction on apex)
  if (weatherOptics && weatherOptics.prismDispersionAlpha > 0.08) {
    const pAlpha = Math.min(0.46, weatherOptics.prismDispersionAlpha * (0.45 + inten * 0.55) * (cured ? 1.15 : 0.82));
    const prismGrad = ctx.createLinearGradient(spotX - spotRx * 1.4, spotY - spotRy, spotX + spotRx * 1.6, spotY + spotRy * 1.2);
    prismGrad.addColorStop(0, `rgba(255, 214, 152, ${(pAlpha * 0.85).toFixed(3)})`);
    prismGrad.addColorStop(0.48, `rgba(255, 198, 224, ${(pAlpha * 0.55).toFixed(3)})`);
    prismGrad.addColorStop(1, `rgba(196, 232, 255, ${(pAlpha * 0.65).toFixed(3)})`);
    ctx.strokeStyle = prismGrad;
    ctx.lineWidth = Math.max(0.8, w * 0.032);
    ctx.beginPath();
    ctx.ellipse(spotX + w * 0.025, spotY + h * 0.02, spotRx * 1.25, spotRy * 0.92, spotTilt, -0.4, Math.PI * 0.9);
    ctx.stroke();
  }

  // Layer D: Opposite sidewall sky-bounce rim reflection (cool blue on rainy, warm gold on sunny, misty on cloudy)
  const oppSign = lx >= 0 ? -1 : 1;
  ctx.fillStyle = `rgba(${rimRgb}, ${Math.min(0.58, Math.max(secondaryAlpha, rimFactor * (0.55 + inten * 0.5)))})`;
  ctx.beginPath();
  ctx.ellipse(
    oppSign * w * 0.34 - lx * w * 0.04,
    -h * 0.05 - ly * h * 0.06,
    w * 0.046,
    h * 0.22,
    oppSign * 0.1,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Macro apex meniscus rim arc
  if (macroDetail > 0.12) {
    ctx.strokeStyle = `rgba(${specRgb}, ${Math.min(0.68, (cured ? 0.54 : 0.32) * macroDetail * glossMult)})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(lx * w * 0.08, -h * 0.2 + ly * h * 0.06, w * 0.34, Math.PI * 1.18, Math.PI * 1.72);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws jewel-like 3D-shaded nail charms centered at (0,0) with given radius/size.
 */
export function drawCharm(
  ctx: CanvasRenderingContext2D,
  type: CharmType,
  size: number,
  tint?: string
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(48, 26, 28, 0.32)';
  ctx.shadowBlur = size * 0.32;
  ctx.shadowOffsetX = size * 0.08;
  ctx.shadowOffsetY = size * 0.14;

  if (type === 'pearl') {
    const r = size * 0.58;
    const g = ctx.createRadialGradient(-r * 0.34, -r * 0.34, r * 0.08, 0, 0, r);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.45, '#FDF7F2');
    g.addColorStop(0.82, '#E5D5CA');
    g.addColorStop(1, '#C4AE9F');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.3, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'bow') {
    const color = tint || '#FFF6F8';
    const shade = '#E3B9C4';
    ctx.fillStyle = color;
    ctx.strokeStyle = shade;
    ctx.lineWidth = Math.max(0.8, size * 0.07);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-size * 0.75, -size * 0.58, -size * 0.95, size * 0.45, 0, size * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(size * 0.75, -size * 0.58, size * 0.95, size * 0.45, 0, size * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-size * 0.08, size * 0.08);
    ctx.lineTo(-size * 0.38, size * 0.66);
    ctx.lineTo(-size * 0.14, size * 0.56);
    ctx.lineTo(0, size * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(size * 0.08, size * 0.08);
    ctx.lineTo(size * 0.38, size * 0.66);
    ctx.lineTo(size * 0.14, size * 0.56);
    ctx.lineTo(0, size * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, 0.05 * size, size * 0.18, size * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (type === 'crystal') {
    const r = size * 0.56;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.35, '#DDF0FF');
    g.addColorStop(0.68, '#F8E3FF');
    g.addColorStop(1, '#B8D4EA');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(0.7, size * 0.05);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const x = Math.cos(a) * r * 0.52;
      const y = Math.sin(a) * r * 0.52;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
  } else if (type === 'goldfoil') {
    const g = ctx.createLinearGradient(-size * 0.6, -size * 0.5, size * 0.6, size * 0.5);
    g.addColorStop(0, '#FFF2B2');
    g.addColorStop(0.45, '#DFB04F');
    g.addColorStop(1, '#A97822');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-size * 0.52, -size * 0.24);
    ctx.lineTo(-size * 0.1, -size * 0.58);
    ctx.lineTo(size * 0.48, -size * 0.2);
    ctx.lineTo(size * 0.34, size * 0.45);
    ctx.lineTo(-size * 0.22, size * 0.54);
    ctx.lineTo(-size * 0.6, size * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(255, 251, 224, 0.62)';
    ctx.beginPath();
    ctx.moveTo(-size * 0.25, -size * 0.3);
    ctx.lineTo(size * 0.15, -size * 0.18);
    ctx.lineTo(-size * 0.05, size * 0.16);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'sakura') {
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 5);
      const pg = ctx.createLinearGradient(0, 0, 0, -size * 0.72);
      pg.addColorStop(0, '#F4A2B8');
      pg.addColorStop(0.6, '#FFD7E3');
      pg.addColorStop(1, '#FFF2F6');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-size * 0.28, -size * 0.25, -size * 0.32, -size * 0.65, -size * 0.08, -size * 0.72);
      ctx.lineTo(0, -size * 0.58);
      ctx.lineTo(size * 0.08, -size * 0.72);
      ctx.bezierCurveTo(size * 0.32, -size * 0.65, size * 0.28, -size * 0.25, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#F2C14E';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'heart') {
    const s = size * 0.62;
    const g = ctx.createRadialGradient(-s * 0.25, -s * 0.25, s * 0.1, 0, 0, s * 1.2);
    g.addColorStop(0, '#FFE4EC');
    g.addColorStop(0.45, '#F27D9E');
    g.addColorStop(1, '#C74067');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.72);
    ctx.bezierCurveTo(-s * 1.15, s * 0.1, -s * 1.0, -s * 0.85, 0, -s * 0.28);
    ctx.bezierCurveTo(s * 1.0, -s * 0.85, s * 1.15, s * 0.1, 0, s * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.34, -s * 0.22, s * 0.18, s * 0.1, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'star') {
    const rOuter = size * 0.76;
    const rInner = size * 0.2;
    const g = ctx.createLinearGradient(-rOuter, -rOuter, rOuter, rOuter);
    g.addColorStop(0, '#FFF8D6');
    g.addColorStop(0.5, '#F0C765');
    g.addColorStop(1, '#C59234');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? rOuter : rInner;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (type === 'moon') {
    const r = size * 0.62;
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#FFF6CA');
    g.addColorStop(0.55, '#E9BF5C');
    g.addColorStop(1, '#B8872A');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.35 * Math.PI, 1.65 * Math.PI, false);
    ctx.arc(r * 0.34, 0, r * 0.8, 1.48 * Math.PI, 0.52 * Math.PI, true);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'daisy') {
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 7);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(0, -size * 0.42, size * 0.16, size * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#F5C443';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'sakura-petal') {
    // Twin translucent notched sakura petals with golden stamen dust
    const petals = [
      { ox: -size * 0.18, oy: -size * 0.08, rot: -0.52, sc: 1.0 },
      { ox: size * 0.22, oy: size * 0.18, rot: 0.72, sc: 0.82 },
    ];
    for (const p of petals) {
      ctx.save();
      ctx.translate(p.ox, p.oy);
      ctx.rotate(p.rot);
      ctx.scale(p.sc, p.sc);
      const pg = ctx.createLinearGradient(0, size * 0.35, 0, -size * 0.55);
      pg.addColorStop(0, '#EE8BA8');
      pg.addColorStop(0.55, '#FFD3E1');
      pg.addColorStop(1, '#FFF5F8');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(0, size * 0.38);
      ctx.bezierCurveTo(-size * 0.36, size * 0.12, -size * 0.42, -size * 0.38, -size * 0.1, -size * 0.48);
      ctx.lineTo(0, -size * 0.32);
      ctx.lineTo(size * 0.1, -size * 0.48);
      ctx.bezierCurveTo(size * 0.42, -size * 0.38, size * 0.36, size * 0.12, 0, size * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#F2C96B';
    for (const [dx, dy, r] of [
      [-size * 0.05, size * 0.06, size * 0.07],
      [size * 0.16, -size * 0.24, size * 0.05],
      [-size * 0.28, size * 0.28, size * 0.045],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'sakura-branch') {
    // 18K rose-gold twig with twin mini sakura blossoms
    ctx.strokeStyle = '#C9956A';
    ctx.lineWidth = Math.max(1.1, size * 0.1);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-size * 0.62, size * 0.48);
    ctx.quadraticCurveTo(-size * 0.08, size * 0.04, size * 0.56, -size * 0.44);
    ctx.stroke();

    // Small tender spring leaf bud
    ctx.fillStyle = '#A9CFA8';
    ctx.beginPath();
    ctx.ellipse(size * 0.28, -size * 0.04, size * 0.16, size * 0.08, 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Two mini cherry blossoms on the branch
    const blooms = [
      { bx: -size * 0.18, by: size * 0.1, r: size * 0.38 },
      { bx: size * 0.28, by: -size * 0.28, r: size * 0.28 },
    ];
    for (const b of blooms) {
      ctx.save();
      ctx.translate(b.bx, b.by);
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 5);
        ctx.fillStyle = '#FFD8E5';
        ctx.beginPath();
        ctx.ellipse(0, -b.r * 0.55, b.r * 0.28, b.r * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#EBB94B';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (type === 'sakura-fan') {
    // Gilded Japanese folding fan with blush sakura accent
    const r = size * 0.72;
    const fg = ctx.createLinearGradient(-r, -r * 0.4, r, r * 0.4);
    fg.addColorStop(0, '#FFF4F7');
    fg.addColorStop(0.5, '#F8C6D6');
    fg.addColorStop(1, '#E698B2');
    ctx.fillStyle = fg;
    ctx.strokeStyle = '#D3A354';
    ctx.lineWidth = Math.max(0.9, size * 0.075);
    ctx.beginPath();
    ctx.moveTo(0, size * 0.36);
    ctx.arc(0, size * 0.36, r, -Math.PI * 0.82, -Math.PI * 0.18, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(211, 163, 84, 0.55)';
    ctx.lineWidth = Math.max(0.6, size * 0.04);
    for (let i = 1; i <= 4; i++) {
      const a = -Math.PI * 0.82 + (i / 5) * (Math.PI * 0.64);
      ctx.beginPath();
      ctx.moveTo(0, size * 0.36);
      ctx.lineTo(Math.cos(a) * r, size * 0.36 + Math.sin(a) * r);
      ctx.stroke();
    }
    // Pivot gold rivet & tiny cherry blossom stamp
    ctx.fillStyle = '#E2B456';
    ctx.beginPath();
    ctx.arc(0, size * 0.36, size * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-size * 0.12, -size * 0.06, size * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'summer-shell') {
    // Pearlescent scalloped mermaid shell with tiny pearl
    const sg = ctx.createRadialGradient(0, -size * 0.15, size * 0.08, 0, size * 0.1, size * 0.72);
    sg.addColorStop(0, '#FFFFFF');
    sg.addColorStop(0.45, '#E4F4FC');
    sg.addColorStop(0.8, '#F6DFEE');
    sg.addColorStop(1, '#B8D4E6');
    ctx.fillStyle = sg;
    ctx.strokeStyle = '#97B8CE';
    ctx.lineWidth = Math.max(0.8, size * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, size * 0.44);
    ctx.bezierCurveTo(-size * 0.68, size * 0.2, -size * 0.68, -size * 0.42, -size * 0.24, -size * 0.52);
    ctx.quadraticCurveTo(0, -size * 0.62, size * 0.24, -size * 0.52);
    ctx.bezierCurveTo(size * 0.68, -size * 0.42, size * 0.68, size * 0.2, 0, size * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(130, 174, 204, 0.55)';
    ctx.lineWidth = Math.max(0.6, size * 0.045);
    for (const ang of [-0.52, -0.26, 0, 0.26, 0.52]) {
      ctx.beginPath();
      ctx.moveTo(0, size * 0.36);
      ctx.lineTo(Math.sin(ang) * size * 0.54, -Math.cos(ang) * size * 0.48);
      ctx.stroke();
    }
    // Mini iridescent pearl at hinge
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.arc(0, size * 0.28, size * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'summer-starfish') {
    // Sculpted champagne-gold coastal starfish with crystal center
    const rOut = size * 0.72;
    const rIn = size * 0.27;
    const g = ctx.createRadialGradient(-size * 0.15, -size * 0.15, size * 0.08, 0, 0, rOut);
    g.addColorStop(0, '#FFF2C8');
    g.addColorStop(0.55, '#E4B86A');
    g.addColorStop(1, '#B67E32');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? rOut : rIn;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#E8F7FF';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'summer-wave') {
    // Iridescent ocean wave crest with pearl foam dots
    const wg = ctx.createLinearGradient(-size * 0.6, size * 0.4, size * 0.6, -size * 0.5);
    wg.addColorStop(0, '#3C8AB8');
    wg.addColorStop(0.55, '#7EC8E6');
    wg.addColorStop(1, '#E4F8FF');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(-size * 0.64, size * 0.34);
    ctx.bezierCurveTo(-size * 0.42, -size * 0.52, size * 0.28, -size * 0.62, size * 0.44, -size * 0.16);
    ctx.bezierCurveTo(size * 0.48, 0.04, size * 0.22, 0.06, size * 0.14, -size * 0.1);
    ctx.bezierCurveTo(size * 0.06, -size * 0.24, -size * 0.16, -size * 0.14, -size * 0.06, size * 0.1);
    ctx.bezierCurveTo(size * 0.1, size * 0.26, size * 0.44, size * 0.22, size * 0.62, size * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FFFFFF';
    for (const [fx, fy, fr] of [
      [size * 0.46, -size * 0.28, size * 0.09],
      [size * 0.22, -size * 0.44, size * 0.07],
      [-size * 0.04, -size * 0.46, size * 0.055],
    ]) {
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'autumn-maple') {
    // Crimson-amber Japanese maple leaf with fine gold veins
    const mg = ctx.createLinearGradient(0, -size * 0.68, 0, size * 0.55);
    mg.addColorStop(0, '#F07D42');
    mg.addColorStop(0.45, '#CE3D2E');
    mg.addColorStop(1, '#8D1F22');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.72);
    ctx.lineTo(size * 0.16, -size * 0.32);
    ctx.lineTo(size * 0.62, -size * 0.36);
    ctx.lineTo(size * 0.3, -size * 0.04);
    ctx.lineTo(size * 0.54, size * 0.26);
    ctx.lineTo(size * 0.14, size * 0.2);
    ctx.lineTo(0, size * 0.42);
    ctx.lineTo(-size * 0.14, size * 0.2);
    ctx.lineTo(-size * 0.54, size * 0.26);
    ctx.lineTo(-size * 0.3, -size * 0.04);
    ctx.lineTo(-size * 0.62, -size * 0.36);
    ctx.lineTo(-size * 0.16, -size * 0.32);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#F2CA74';
    ctx.lineWidth = Math.max(0.75, size * 0.055);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, size * 0.64);
    ctx.lineTo(0, -size * 0.46);
    ctx.moveTo(0, size * 0.05);
    ctx.lineTo(size * 0.38, -size * 0.22);
    ctx.moveTo(0, size * 0.05);
    ctx.lineTo(-size * 0.38, -size * 0.22);
    ctx.stroke();
  } else if (type === 'autumn-ginkgo') {
    // Gilded sculpted fan-shaped ginkgo leaf
    const gg = ctx.createLinearGradient(-size * 0.5, -size * 0.6, size * 0.5, size * 0.5);
    gg.addColorStop(0, '#FFF0A8');
    gg.addColorStop(0.5, '#E7B94C');
    gg.addColorStop(1, '#B88324');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.32);
    ctx.bezierCurveTo(-size * 0.72, size * 0.02, -size * 0.68, -size * 0.56, -size * 0.1, -size * 0.58);
    ctx.lineTo(0, -size * 0.28);
    ctx.lineTo(size * 0.1, -size * 0.58);
    ctx.bezierCurveTo(size * 0.68, -size * 0.56, size * 0.72, size * 0.02, 0, size * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#A9741D';
    ctx.lineWidth = Math.max(1, size * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, size * 0.3);
    ctx.quadraticCurveTo(size * 0.04, size * 0.5, -size * 0.08, size * 0.66);
    ctx.stroke();
  } else if (type === 'autumn-lantern') {
    // Warm glowing amber-gold autumn palace lantern
    const lg = ctx.createRadialGradient(-size * 0.1, -size * 0.08, size * 0.06, 0, 0, size * 0.56);
    lg.addColorStop(0, '#FFF5C4');
    lg.addColorStop(0.5, '#F0A44B');
    lg.addColorStop(1, '#C44530');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.02, size * 0.44, size * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#E8BE5E';
    ctx.lineWidth = Math.max(0.75, size * 0.055);
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.02, size * 0.2, size * 0.47, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Gold top & bottom caps + crimson tassel
    ctx.fillStyle = '#D9A744';
    ctx.fillRect(-size * 0.22, -size * 0.54, size * 0.44, size * 0.11);
    ctx.fillRect(-size * 0.18, size * 0.42, size * 0.36, size * 0.1);
    ctx.strokeStyle = '#C43B32';
    ctx.lineWidth = Math.max(1.1, size * 0.09);
    ctx.beginPath();
    ctx.moveTo(0, size * 0.52);
    ctx.lineTo(0, size * 0.72);
    ctx.stroke();
  } else if (type === 'xmas-snowflake') {
    // 6-arm crystalline silver-ice snowflake with diamond center
    const r = size * 0.68;
    ctx.strokeStyle = '#EBF6FF';
    ctx.lineWidth = Math.max(1.1, size * 0.085);
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.52);
      ctx.lineTo(-r * 0.22, -r * 0.72);
      ctx.moveTo(0, -r * 0.52);
      ctx.lineTo(r * 0.22, -r * 0.72);
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#9BC8E8';
    ctx.lineWidth = Math.max(0.7, size * 0.05);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (type === 'xmas-tree') {
    // Layered emerald mini Christmas tree topped with a golden star & ornaments
    const tg = ctx.createLinearGradient(0, -size * 0.68, 0, size * 0.54);
    tg.addColorStop(0, '#44A076');
    tg.addColorStop(0.55, '#1F6D4D');
    tg.addColorStop(1, '#124632');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.58);
    ctx.lineTo(size * 0.34, -size * 0.16);
    ctx.lineTo(size * 0.16, -size * 0.16);
    ctx.lineTo(size * 0.48, size * 0.18);
    ctx.lineTo(size * 0.24, size * 0.18);
    ctx.lineTo(size * 0.58, size * 0.5);
    ctx.lineTo(-size * 0.58, size * 0.5);
    ctx.lineTo(-size * 0.24, size * 0.18);
    ctx.lineTo(-size * 0.48, size * 0.18);
    ctx.lineTo(-size * 0.16, -size * 0.16);
    ctx.lineTo(-size * 0.34, -size * 0.16);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    // Trunk
    ctx.fillStyle = '#8B5A3C';
    ctx.fillRect(-size * 0.1, size * 0.5, size * 0.2, size * 0.18);
    // Golden star topper
    ctx.fillStyle = '#F6D16B';
    ctx.beginPath();
    ctx.arc(0, -size * 0.62, size * 0.12, 0, Math.PI * 2);
    ctx.fill();
    // Ruby & pearl ornaments
    for (const [ox, oy, col] of [
      [-size * 0.14, size * 0.04, '#E04860'],
      [size * 0.16, size * 0.28, '#FFF4D4'],
      [-size * 0.22, size * 0.34, '#F4C960'],
      [size * 0.08, -size * 0.18, '#FFFFFF'],
    ] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ox, oy, size * 0.075, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'xmas-bell') {
    // Twin champagne-gold jingle bells crowned with ruby velvet ribbon bow
    const bells = [
      { ox: -size * 0.24, oy: size * 0.12, rot: -0.24 },
      { ox: size * 0.24, oy: size * 0.12, rot: 0.24 },
    ];
    for (const b of bells) {
      ctx.save();
      ctx.translate(b.ox, b.oy);
      ctx.rotate(b.rot);
      const bg = ctx.createLinearGradient(-size * 0.24, -size * 0.3, size * 0.24, size * 0.3);
      bg.addColorStop(0, '#FFF2B8');
      bg.addColorStop(0.5, '#E4B752');
      bg.addColorStop(1, '#A97822');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.34);
      ctx.bezierCurveTo(-size * 0.28, -size * 0.32, -size * 0.32, size * 0.1, -size * 0.38, size * 0.28);
      ctx.lineTo(size * 0.38, size * 0.28);
      ctx.bezierCurveTo(size * 0.32, size * 0.1, size * 0.28, -size * 0.32, 0, -size * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#B88424';
      ctx.beginPath();
      ctx.arc(0, size * 0.32, size * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowColor = 'transparent';
    // Ruby festive ribbon bow
    ctx.fillStyle = '#C9344E';
    ctx.beginPath();
    ctx.ellipse(-size * 0.22, -size * 0.28, size * 0.22, size * 0.12, -0.35, 0, Math.PI * 2);
    ctx.ellipse(size * 0.22, -size * 0.28, size * 0.22, size * 0.12, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F6D074';
    ctx.beginPath();
    ctx.arc(0, -size * 0.26, size * 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'fest-xmas-flake') {
    // Christmas Festival Limited: iridescent silver-ice crystalline snowflake foil patch with diamond core & 6 pearl tips
    const r = size * 0.72;
    const halo = ctx.createRadialGradient(0, 0, size * 0.08, 0, 0, r * 1.05);
    halo.addColorStop(0, 'rgba(225, 244, 255, 0.55)');
    halo.addColorStop(0.6, 'rgba(176, 220, 250, 0.22)');
    halo.addColorStop(1, 'rgba(176, 220, 250, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#F4FAFF';
    ctx.lineWidth = Math.max(1.15, size * 0.082);
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.16);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(-r * 0.2, -r * 0.58);
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(r * 0.2, -r * 0.58);
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(-r * 0.18, -r * 0.86);
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(r * 0.18, -r * 0.86);
      ctx.stroke();

      // Pearl micro-bead at each tip
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#9BC8EB';
      ctx.lineWidth = Math.max(0.5, size * 0.04);
      ctx.beginPath();
      ctx.arc(0, -r, size * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowColor = 'transparent';
    // Faceted icy diamond core
    const dg = ctx.createRadialGradient(-size * 0.06, -size * 0.06, size * 0.02, 0, 0, size * 0.22);
    dg.addColorStop(0, '#FFFFFF');
    dg.addColorStop(0.55, '#CDE9FF');
    dg.addColorStop(1, '#79B1DC');
    ctx.fillStyle = dg;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = Math.cos(a) * size * 0.22;
      const py = Math.sin(a) * size * 0.22;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(0.6, size * 0.045);
    ctx.stroke();
  } else if (type === 'fest-xmas-wreath') {
    // Christmas Festival Limited: sculpted holly wreath with crimson berries & golden ribbon bow
    const wr = size * 0.48;
    ctx.strokeStyle = '#1E6D4B';
    ctx.lineWidth = Math.max(2.6, size * 0.26);
    ctx.beginPath();
    ctx.arc(0, size * 0.04, wr, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    // Layered lighter pine highlights around wreath
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      const lx = Math.cos(a) * wr;
      const ly = size * 0.04 + Math.sin(a) * wr;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(a + 0.6);
      ctx.fillStyle = i % 2 === 0 ? '#3E9A6F' : '#145136';
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.14, size * 0.065, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Crimson holly berries + pearl accents
    for (const [bx, by, col] of [
      [-size * 0.44, size * 0.12, '#D4304A'],
      [size * 0.44, size * 0.12, '#D4304A'],
      [0, size * 0.52, '#D4304A'],
      [-size * 0.26, size * 0.42, '#F7D786'],
      [size * 0.26, size * 0.42, '#F7D786'],
    ] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by, size * 0.082, 0, Math.PI * 2);
      ctx.fill();
    }
    // Top gold ribbon bow
    ctx.fillStyle = '#E6B84F';
    ctx.beginPath();
    ctx.ellipse(-size * 0.22, -size * 0.46, size * 0.21, size * 0.11, -0.32, 0, Math.PI * 2);
    ctx.ellipse(size * 0.22, -size * 0.46, size * 0.21, size * 0.11, 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C9344E';
    ctx.beginPath();
    ctx.arc(0, -size * 0.44, size * 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'fest-halloween-ghost') {
    // Halloween Festival Limited: glossy milky-white 3D kawaii ghost charm with mini witch hat & blush
    const gg = ctx.createRadialGradient(-size * 0.16, -size * 0.1, size * 0.06, 0, size * 0.06, size * 0.65);
    gg.addColorStop(0, '#FFFFFF');
    gg.addColorStop(0.68, '#F6F2FB');
    gg.addColorStop(1, '#DDD6EA');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(-size * 0.46, size * 0.48);
    ctx.bezierCurveTo(-size * 0.5, -size * 0.08, -size * 0.38, -size * 0.42, 0, -size * 0.42);
    ctx.bezierCurveTo(size * 0.38, -size * 0.42, size * 0.5, -size * 0.08, size * 0.46, size * 0.48);
    ctx.quadraticCurveTo(size * 0.31, size * 0.62, size * 0.16, size * 0.47);
    ctx.quadraticCurveTo(0, size * 0.64, -size * 0.16, size * 0.47);
    ctx.quadraticCurveTo(-size * 0.31, size * 0.62, -size * 0.46, size * 0.48);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(130, 114, 158, 0.42)';
    ctx.lineWidth = Math.max(0.7, size * 0.045);
    ctx.stroke();

    // Kawaii dark eyes with specular dots
    ctx.fillStyle = '#2B2238';
    ctx.beginPath();
    ctx.arc(-size * 0.15, size * 0.02, size * 0.072, 0, Math.PI * 2);
    ctx.arc(size * 0.15, size * 0.02, size * 0.072, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-size * 0.17, -size * 0.005, size * 0.026, 0, Math.PI * 2);
    ctx.arc(size * 0.13, -size * 0.005, size * 0.026, 0, Math.PI * 2);
    ctx.fill();
    // Soft rosy blush cheeks
    ctx.fillStyle = 'rgba(240, 140, 166, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-size * 0.26, size * 0.13, size * 0.08, size * 0.05, 0, 0, Math.PI * 2);
    ctx.ellipse(size * 0.26, size * 0.13, size * 0.08, size * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tilted mini midnight-purple witch hat with gold band
    ctx.save();
    ctx.translate(size * 0.1, -size * 0.38);
    ctx.rotate(0.24);
    ctx.fillStyle = '#4B326B';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.04, size * 0.38, size * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-size * 0.22, size * 0.03);
    ctx.quadraticCurveTo(-size * 0.04, -size * 0.24, size * 0.08, -size * 0.36);
    ctx.lineTo(size * 0.22, size * 0.03);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#E8BE5A';
    ctx.lineWidth = Math.max(1, size * 0.068);
    ctx.beginPath();
    ctx.moveTo(-size * 0.2, 0);
    ctx.lineTo(size * 0.2, 0);
    ctx.stroke();
    ctx.restore();
  } else if (type === 'fest-halloween-pumpkin') {
    // Halloween Festival Limited: sculpted gilded amber jack-o'-lantern charm
    const pg = ctx.createRadialGradient(-size * 0.12, -size * 0.06, size * 0.05, 0, size * 0.08, size * 0.62);
    pg.addColorStop(0, '#FFB85C');
    pg.addColorStop(0.55, '#E47228');
    pg.addColorStop(1, '#A63E12');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(-size * 0.24, size * 0.1, size * 0.34, size * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(size * 0.24, size * 0.1, size * 0.34, size * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(0, size * 0.1, size * 0.32, size * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    // Curled gold stem
    ctx.strokeStyle = '#C89B3C';
    ctx.lineWidth = Math.max(1.5, size * 0.12);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.32);
    ctx.quadraticCurveTo(size * 0.06, -size * 0.56, size * 0.2, -size * 0.54);
    ctx.stroke();

    // Warm glowing carved eyes & smile
    ctx.fillStyle = '#FFF0A4';
    ctx.beginPath();
    ctx.moveTo(-size * 0.24, size * 0.05);
    ctx.lineTo(-size * 0.14, -size * 0.08);
    ctx.lineTo(-size * 0.06, size * 0.05);
    ctx.closePath();
    ctx.moveTo(size * 0.06, size * 0.05);
    ctx.lineTo(size * 0.14, -size * 0.08);
    ctx.lineTo(size * 0.24, size * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFF0A4';
    ctx.lineWidth = Math.max(1, size * 0.075);
    ctx.beginPath();
    ctx.arc(0, size * 0.14, size * 0.2, 0.25, Math.PI - 0.25);
    ctx.stroke();
  } else if (type === 'fest-qixi-magpie') {
    // Qixi Festival Limited: starlit iridescent silver-blue magpie feather & crescent glint
    const fg = ctx.createLinearGradient(-size * 0.48, -size * 0.54, size * 0.48, size * 0.54);
    fg.addColorStop(0, '#DFF3FF');
    fg.addColorStop(0.45, '#5B9AD4');
    fg.addColorStop(1, '#2D4D8C');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-size * 0.5, size * 0.54);
    ctx.quadraticCurveTo(-size * 0.44, -size * 0.28, size * 0.52, -size * 0.56);
    ctx.quadraticCurveTo(size * 0.28, size * 0.24, -size * 0.5, size * 0.54);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#F5E7B8';
    ctx.lineWidth = Math.max(0.95, size * 0.065);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-size * 0.54, size * 0.58);
    ctx.quadraticCurveTo(0, 0, size * 0.46, -size * 0.48);
    ctx.stroke();

    // Starlit sparkle accent
    ctx.fillStyle = '#FFF6D0';
    ctx.beginPath();
    ctx.arc(size * 0.26, -size * 0.1, size * 0.09, 0, Math.PI * 2);
    ctx.arc(-size * 0.14, -size * 0.26, size * 0.065, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'fest-qixi-knot') {
    // Qixi Festival Limited: crimson silk auspicious love knot with central freshwater pearl
    ctx.strokeStyle = '#C83249';
    ctx.lineWidth = Math.max(1.8, size * 0.14);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [lx, ly] of [
      [0, -size * 0.34],
      [size * 0.34, 0],
      [0, size * 0.34],
      [-size * 0.34, 0],
    ] as const) {
      ctx.beginPath();
      ctx.arc(lx, ly, size * 0.18, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.shadowColor = 'transparent';
    // Hanging twin silk cord tassels
    ctx.strokeStyle = '#B8283E';
    ctx.lineWidth = Math.max(1.1, size * 0.08);
    ctx.beginPath();
    ctx.moveTo(-size * 0.12, size * 0.44);
    ctx.lineTo(-size * 0.18, size * 0.72);
    ctx.moveTo(size * 0.12, size * 0.44);
    ctx.lineTo(size * 0.18, size * 0.72);
    ctx.stroke();
    // Center freshwater pearl
    const kp = ctx.createRadialGradient(-size * 0.05, -size * 0.05, size * 0.02, 0, 0, size * 0.22);
    kp.addColorStop(0, '#FFFFFF');
    kp.addColorStop(0.6, '#F7ECE6');
    kp.addColorStop(1, '#CEB7AA');
    ctx.fillStyle = kp;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.21, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'fest-spring-bunny') {
    // Spring Sakura Festival Limited: pastel sakura mochi bunny charm with golden petal
    const bg = ctx.createRadialGradient(-size * 0.12, size * 0.02, size * 0.05, 0, size * 0.14, size * 0.56);
    bg.addColorStop(0, '#FFFDFD');
    bg.addColorStop(0.65, '#FFE8F0');
    bg.addColorStop(1, '#F2C0D0');
    ctx.fillStyle = bg;
    // Bunny ears
    ctx.beginPath();
    ctx.ellipse(-size * 0.2, -size * 0.36, size * 0.14, size * 0.32, -0.15, 0, Math.PI * 2);
    ctx.ellipse(size * 0.2, -size * 0.36, size * 0.14, size * 0.32, 0.15, 0, Math.PI * 2);
    ctx.fill();
    // Round mochi head
    ctx.beginPath();
    ctx.ellipse(0, size * 0.14, size * 0.46, size * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    // Inner pink ears
    ctx.fillStyle = '#F7A9C2';
    ctx.beginPath();
    ctx.ellipse(-size * 0.2, -size * 0.36, size * 0.065, size * 0.19, -0.15, 0, Math.PI * 2);
    ctx.ellipse(size * 0.2, -size * 0.36, size * 0.065, size * 0.19, 0.15, 0, Math.PI * 2);
    ctx.fill();
    // Eyes & pink nose
    ctx.fillStyle = '#3C282B';
    ctx.beginPath();
    ctx.arc(-size * 0.15, size * 0.1, size * 0.055, 0, Math.PI * 2);
    ctx.arc(size * 0.15, size * 0.1, size * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E67396';
    ctx.beginPath();
    ctx.arc(0, size * 0.17, size * 0.045, 0, Math.PI * 2);
    ctx.fill();
    // Mini gold-rimmed sakura accent beside ear
    ctx.fillStyle = '#FAD0DF';
    ctx.strokeStyle = '#DFAD4A';
    ctx.lineWidth = Math.max(0.65, size * 0.045);
    ctx.beginPath();
    ctx.arc(size * 0.32, -size * 0.14, size * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (type === 'fest-spring-bell') {
    // Spring Sakura Festival Limited: translucent glass furin wind chime with sakura washi slip
    const vg = ctx.createRadialGradient(-size * 0.14, -size * 0.28, size * 0.05, 0, -size * 0.16, size * 0.48);
    vg.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
    vg.addColorStop(0.55, 'rgba(248, 214, 228, 0.85)');
    vg.addColorStop(1, 'rgba(210, 152, 178, 0.82)');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.arc(0, -size * 0.16, size * 0.38, Math.PI * 0.12, Math.PI * 0.88, true);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#D9A74C';
    ctx.lineWidth = Math.max(0.9, size * 0.06);
    ctx.stroke();

    // Washi prayer slip hanging below
    ctx.fillStyle = '#F7A8C2';
    ctx.strokeStyle = '#DF87A6';
    ctx.lineWidth = Math.max(0.65, size * 0.045);
    ctx.beginPath();
    ctx.rect(-size * 0.14, size * 0.22, size * 0.28, size * 0.48);
    ctx.fill();
    ctx.stroke();
    // Gold tie string + petal dot on glass dome
    ctx.strokeStyle = '#D5A246';
    ctx.lineWidth = Math.max(0.8, size * 0.05);
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.64);
    ctx.lineTo(0, -size * 0.54);
    ctx.moveTo(0, size * 0.08);
    ctx.lineTo(0, size * 0.22);
    ctx.stroke();
    ctx.fillStyle = '#FFF4F8';
    ctx.beginPath();
    ctx.arc(-size * 0.12, -size * 0.26, size * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws the realistic salon tool cursor.
 */
export function drawToolCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tool: string,
  colorHex: string,
  charmType: CharmType,
  tiltRad: number,
  isDrawing: boolean,
  secondaryColorHex?: string,
  airbrushOptions?: {
    spreadRadiusPx: number;
    density: number;
    pressure: number;
    hasHardwarePressure: boolean;
  }
): void {
  ctx.save();
  ctx.translate(x, y);

  // For Airbrush: draw unrotated concentric spray-spread guide ring centered at exact mist target
  if (tool === 'airbrush') {
    const spreadR = Math.max(10, Math.min(110, airbrushOptions?.spreadRadiusPx ?? 28));
    const density = airbrushOptions?.density ?? 0.55;
    const pressure = airbrushOptions?.pressure ?? 1;

    ctx.save();
    // Subtle translucent mist footprint preview when actively spraying
    if (isDrawing) {
      const mistG = ctx.createRadialGradient(0, 0, 1, 0, 0, spreadR);
      mistG.addColorStop(0, `${colorHex}44`);
      mistG.addColorStop(0.55, `${colorHex}1C`);
      mistG.addColorStop(1, `${colorHex}00`);
      ctx.fillStyle = mistG;
      ctx.beginPath();
      ctx.arc(0, 0, spreadR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer dashed spread boundary ring (dual stroke for high contrast on both dark & light nails)
    ctx.setLineDash([4, 3.5]);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(255, 253, 251, 0.82)';
    ctx.beginPath();
    ctx.arc(0, 0, spreadR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 0.9;
    ctx.strokeStyle = isDrawing ? 'rgba(199, 73, 108, 0.82)' : 'rgba(68, 50, 46, 0.52)';
    ctx.beginPath();
    ctx.arc(0, 0, spreadR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner core concentration ring reflecting density + live pressure
    const coreR = Math.max(3, spreadR * (0.24 + Math.min(1, density * pressure) * 0.24));
    ctx.strokeStyle = isDrawing ? 'rgba(199, 73, 108, 0.65)' : 'rgba(120, 96, 88, 0.34)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.stroke();

    // Precision center pinpoint
    ctx.fillStyle = colorHex;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.rotate(tiltRad);

  if (tool === 'cream') {
    // Luxurious pearl hand-cream dollop on porcelain spa spatula
    ctx.rotate(0.45 + (isDrawing ? 0.09 : 0));
    const dollop = ctx.createRadialGradient(-2, -3, 2, 0, 0, 15);
    dollop.addColorStop(0, '#FFFFFF');
    dollop.addColorStop(0.65, '#FFF6EE');
    dollop.addColorStop(1, '#EADAD0');
    ctx.fillStyle = dollop;
    ctx.beginPath();
    ctx.ellipse(2, 0, isDrawing ? 14.5 : 12.5, isDrawing ? 10 : 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(204, 178, 162, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Rose-gold & pearl ceramic spatula handle
    ctx.fillStyle = '#D5A77B';
    ctx.fillRect(13, -4.2, 10, 8.4);
    const spGrad = ctx.createLinearGradient(0, -5, 0, 5);
    spGrad.addColorStop(0, '#FFFDFB');
    spGrad.addColorStop(0.5, '#F2E5DC');
    spGrad.addColorStop(1, '#D5C2B6');
    ctx.fillStyle = spGrad;
    ctx.beginPath();
    ctx.roundRect(22, -5.2, 68, 10.4, 5.2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 96, 86, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (tool === 'oil') {
    // Golden-rose botanical cuticle oil glass dropper pipette
    ctx.rotate(0.55 + (isDrawing ? 0.06 : 0));
    // Shimmering amber-gold oil droplet at pipette tip
    const dropG = ctx.createRadialGradient(-1, -2, 1, 0, 0, 8);
    dropG.addColorStop(0, '#FFF9DD');
    dropG.addColorStop(0.5, '#F2C76E');
    dropG.addColorStop(1, '#CE8E32');
    ctx.fillStyle = dropG;
    ctx.beginPath();
    ctx.ellipse(0, 0, isDrawing ? 6.5 : 5.2, isDrawing ? 5.2 : 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Clear glass pipette barrel filled with golden botanical serum
    ctx.fillStyle = 'rgba(248, 214, 134, 0.65)';
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(44, -5.2);
    ctx.lineTo(44, 5.2);
    ctx.lineTo(4, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Rose-gold collar & cream rubber bulb
    ctx.fillStyle = '#D2A16C';
    ctx.fillRect(43, -6, 10, 12);
    ctx.fillStyle = '#F7E7DE';
    ctx.strokeStyle = '#C9B1A5';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(53, -7.5, 26, 15, 7.5);
    ctx.fill();
    ctx.stroke();
  } else if (tool === 'exfoliate') {
    // Frosted pearl-mint micro-bead exfoliating scrub cream applicator
    ctx.rotate(0.48 + (isDrawing ? 0.08 : 0));
    const scrubBead = ctx.createRadialGradient(-2, -2.5, 1.5, 0, 0, 13.5);
    scrubBead.addColorStop(0, '#FFFFFF');
    scrubBead.addColorStop(0.55, '#EBF9F6');
    scrubBead.addColorStop(1, '#C5E4E0');
    ctx.fillStyle = scrubBead;
    ctx.beginPath();
    ctx.ellipse(1.5, 0, isDrawing ? 13 : 11.2, isDrawing ? 9 : 7.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(146, 188, 186, 0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Fine crystalline mineral exfoliation granules inside the cream bead
    const granules = [
      [-3.5, -2.2, 1.15],
      [2.8, -3.1, 1.0],
      [-0.6, 2.5, 1.1],
      [5.2, 1.4, 0.95],
      [-5.1, 1.2, 0.9],
    ];
    for (const [gx, gy, gr] of granules) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Champagne-silver collar & frosted ice-pearl handle
    ctx.fillStyle = '#CBD7DB';
    ctx.fillRect(11.5, -3.8, 9.5, 7.6);
    const wandGrad = ctx.createLinearGradient(0, -4.6, 0, 4.6);
    wandGrad.addColorStop(0, '#FFFFFF');
    wandGrad.addColorStop(0.5, '#E4F1F0');
    wandGrad.addColorStop(1, '#BDD2D3');
    ctx.fillStyle = wandGrad;
    ctx.beginPath();
    ctx.roundRect(20.5, -4.8, 66, 9.6, 4.8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 142, 146, 0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (tool === 'charm') {
    drawCharm(ctx, charmType, 16);
    ctx.save();
    ctx.rotate(0.55);
    ctx.strokeStyle = '#C9A15A';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(54, -18);
    ctx.moveTo(8, 4);
    ctx.lineTo(54, 10);
    ctx.stroke();
    ctx.restore();
  } else if (tool === 'airbrush') {
    // Sleek salon miniature cosmetic airbrush gun angled toward the mist center
    ctx.rotate(0.42 + (isDrawing ? 0.04 : 0));

    // Soft aerodynamic spray cone from nozzle tip toward target center (0, 0)
    if (isDrawing) {
      const coneG = ctx.createLinearGradient(14, 0, 0, 0);
      coneG.addColorStop(0, `${colorHex}66`);
      coneG.addColorStop(1, `${colorHex}08`);
      ctx.fillStyle = coneG;
      ctx.beginPath();
      ctx.moveTo(15, -1.6);
      ctx.lineTo(-2, -11);
      ctx.lineTo(-2, 11);
      ctx.lineTo(15, 1.6);
      ctx.closePath();
      ctx.fill();
    }

    // Tapered chrome needle cap & precision nozzle
    const nozzleG = ctx.createLinearGradient(0, -5, 0, 5);
    nozzleG.addColorStop(0, '#FFFDFB');
    nozzleG.addColorStop(0.5, '#D7CDC7');
    nozzleG.addColorStop(1, '#9E8F88');
    ctx.fillStyle = nozzleG;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(28, -4.4);
    ctx.lineTo(28, 4.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(84, 66, 60, 0.42)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Champagne-gold collar ring
    ctx.fillStyle = '#D5A76E';
    ctx.fillRect(28, -4.8, 6, 9.6);

    // Top gravity-feed glass pigment cup showing active mist color
    ctx.fillStyle = '#F7EFE9';
    ctx.strokeStyle = 'rgba(130, 96, 86, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(35, -4.5);
    ctx.lineTo(31, -16);
    ctx.lineTo(44, -16);
    ctx.lineTo(40, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pigment level inside gravity cup
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.moveTo(35.3, -5.2);
    ctx.lineTo(32.5, -13.2);
    ctx.lineTo(42.5, -13.2);
    ctx.lineTo(39.7, -5.2);
    ctx.closePath();
    ctx.fill();

    // Top pressure trigger button (depresses subtly when spraying)
    const triggerY = isDrawing ? -6.4 : -8.6;
    ctx.fillStyle = isDrawing ? '#C7496C' : '#CFA068';
    ctx.beginPath();
    ctx.roundRect(47, triggerY, 8, 4.5, 2);
    ctx.fill();

    // Pearlescent champagne airbrush barrel
    const bodyGrad = ctx.createLinearGradient(0, -6.5, 0, 6.5);
    bodyGrad.addColorStop(0, '#FFFDFB');
    bodyGrad.addColorStop(0.45, '#F0E3DA');
    bodyGrad.addColorStop(1, '#C5AEA2');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(34, -5.5, 62, 11, 5.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(116, 88, 78, 0.36)';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (tool === 'remover') {
    ctx.rotate(0.52);
    ctx.strokeStyle = '#DEC2A2';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(82, 0);
    ctx.stroke();
    ctx.fillStyle = isDrawing ? '#FCEEF2' : '#FFFFFF';
    ctx.strokeStyle = '#D9C7BE';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(6, 0, 12, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (tool === 'yoga') {
    // Minimal delicate rose-gold finger-yoga guidance reticle cursor
    ctx.strokeStyle = 'rgba(199, 73, 108, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, isDrawing ? 9 : 11.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 248, 243, 0.92)';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C7496C';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  } else {
    const isFine = tool === 'liner';
    const isGlitter = tool === 'glitter';
    const isGradient = tool === 'gradient';
    ctx.rotate(0.46 + (isDrawing ? 0.08 : 0));

    const bristleW = isFine ? 4.5 : tool === 'blush' || isGradient ? 14 : 11;
    const bristleLen = isFine ? 18 : 26;
    if (isGradient && secondaryColorHex) {
      const dualGrad = ctx.createLinearGradient(0, -bristleW * 0.8, bristleLen, bristleW * 0.8);
      dualGrad.addColorStop(0, colorHex);
      dualGrad.addColorStop(1, secondaryColorHex);
      ctx.fillStyle = dualGrad;
    } else {
      ctx.fillStyle = isGlitter ? '#F2D6A2' : colorHex;
    }
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(bristleLen * 0.45, -bristleW, bristleLen, -bristleW * 0.65);
    ctx.lineTo(bristleLen, bristleW * 0.65);
    ctx.quadraticCurveTo(bristleLen * 0.45, bristleW, 0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(bristleLen * 0.45, -bristleW * 0.25, bristleLen * 0.28, bristleW * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#D2A679';
    ctx.fillRect(bristleLen - 1, -bristleW * 0.58, 12, bristleW * 1.16);

    const handleGrad = ctx.createLinearGradient(0, -7, 0, 7);
    handleGrad.addColorStop(0, '#FFFDFB');
    handleGrad.addColorStop(0.5, '#EADCD3');
    handleGrad.addColorStop(1, '#C8B0A3');
    ctx.fillStyle = handleGrad;
    ctx.beginPath();
    ctx.roundRect(bristleLen + 10, -6, 78, 12, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 96, 86, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Renders a localized studio macro preview of a single nail in a candidate NailShape,
 * preserving the nail's live painted layers, finish, and charms while overlaying
 * a delicate before/after trim contour comparison against the nail's current shape.
 */
export function drawNailShapePreviewCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  skin: SkinTone,
  currentShape: NailShape,
  candidateShape: NailShape,
  nail: NailRenderData,
  textureIntensity = 0.8
): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // 1. Clean warm ceramic studio backdrop with subtle radial spotlight
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#FCF8F4');
  bgGrad.addColorStop(1, '#F1E5DC');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const cx = width * 0.52;
  const nailW = Math.min(width * 0.42, 50);
  const nailH = Math.min(height * 0.54, 82);
  const nailCenterY = height * 0.51;

  const spotGrad = ctx.createRadialGradient(
    cx - 12,
    nailCenterY - 22,
    6,
    cx,
    nailCenterY,
    width * 0.72
  );
  spotGrad.addColorStop(0, 'rgba(255, 253, 250, 0.72)');
  spotGrad.addColorStop(1, 'rgba(255, 253, 250, 0)');
  ctx.fillStyle = spotGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle salon alignment guides (center axis + cuticle/tip calibration ticks on left margin)
  ctx.save();
  ctx.strokeStyle = 'rgba(154, 126, 114, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, 12);
  ctx.lineTo(cx, height - 10);
  ctx.stroke();

  const tickX = 10;
  const cuticleGuideY = nailCenterY + nailH * 0.5;
  const tipGuideY = nailCenterY - nailH * 0.46;
  ctx.strokeStyle = 'rgba(154, 126, 114, 0.34)';
  ctx.beginPath();
  ctx.moveTo(tickX, tipGuideY);
  ctx.lineTo(tickX + 6, tipGuideY);
  ctx.moveTo(tickX, cuticleGuideY);
  ctx.lineTo(tickX + 6, cuticleGuideY);
  ctx.moveTo(tickX + 2.5, tipGuideY);
  ctx.lineTo(tickX + 2.5, cuticleGuideY);
  ctx.stroke();
  ctx.restore();

  // 2. Anatomically shaded upright fingertip matching the active skin tone
  const fingerHalfW = nailW * 0.69;
  const fingerTopY = nailCenterY - nailH * 0.46;

  // Soft studio drop shadow behind the fingertip
  ctx.save();
  ctx.shadowColor = 'rgba(72, 46, 38, 0.16)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 5;
  ctx.beginPath();
  ctx.moveTo(cx - fingerHalfW * 1.06, height + 8);
  ctx.bezierCurveTo(
    cx - fingerHalfW * 1.04,
    nailCenterY + nailH * 0.25,
    cx - fingerHalfW * 1.0,
    nailCenterY - nailH * 0.14,
    cx - fingerHalfW * 0.8,
    fingerTopY + 12
  );
  ctx.bezierCurveTo(
    cx - fingerHalfW * 0.5,
    fingerTopY - 6,
    cx + fingerHalfW * 0.5,
    fingerTopY - 6,
    cx + fingerHalfW * 0.8,
    fingerTopY + 12
  );
  ctx.bezierCurveTo(
    cx + fingerHalfW * 1.0,
    nailCenterY - nailH * 0.14,
    cx + fingerHalfW * 1.04,
    nailCenterY + nailH * 0.25,
    cx + fingerHalfW * 1.06,
    height + 8
  );
  ctx.closePath();

  const skinGrad = ctx.createLinearGradient(cx - fingerHalfW, 0, cx + fingerHalfW, 0);
  skinGrad.addColorStop(0, skin.shadow);
  skinGrad.addColorStop(0.22, skin.base);
  skinGrad.addColorStop(0.46, skin.highlight);
  skinGrad.addColorStop(0.76, skin.base);
  skinGrad.addColorStop(1, skin.shadow);
  ctx.fillStyle = skinGrad;
  ctx.fill();
  ctx.restore();

  // Subtle dermal highlight + distal finger joint crease below cuticle
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - fingerHalfW * 1.06, height + 8);
  ctx.bezierCurveTo(
    cx - fingerHalfW * 1.04,
    nailCenterY + nailH * 0.25,
    cx - fingerHalfW * 1.0,
    nailCenterY - nailH * 0.14,
    cx - fingerHalfW * 0.8,
    fingerTopY + 12
  );
  ctx.bezierCurveTo(
    cx - fingerHalfW * 0.5,
    fingerTopY - 6,
    cx + fingerHalfW * 0.5,
    fingerTopY - 6,
    cx + fingerHalfW * 0.8,
    fingerTopY + 12
  );
  ctx.bezierCurveTo(
    cx + fingerHalfW * 1.0,
    nailCenterY - nailH * 0.14,
    cx + fingerHalfW * 1.04,
    nailCenterY + nailH * 0.25,
    cx + fingerHalfW * 1.06,
    height + 8
  );
  ctx.closePath();
  ctx.clip();

  // Gentle translucent fingertip blush
  const tipBlush = ctx.createRadialGradient(
    cx,
    nailCenterY + nailH * 0.54,
    4,
    cx,
    nailCenterY + nailH * 0.54,
    fingerHalfW * 1.15
  );
  tipBlush.addColorStop(0, 'rgba(218, 132, 128, 0.18)');
  tipBlush.addColorStop(1, 'rgba(218, 132, 128, 0)');
  ctx.fillStyle = tipBlush;
  ctx.fillRect(cx - fingerHalfW * 1.2, fingerTopY - 8, fingerHalfW * 2.4, height);

  // Delicate skin knuckle crease near bottom of preview
  const creaseY = nailCenterY + nailH * 0.72;
  ctx.strokeStyle = skin.crease;
  ctx.globalAlpha = 0.26;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - fingerHalfW * 0.52, creaseY);
  ctx.quadraticCurveTo(cx, creaseY + 4, cx + fingerHalfW * 0.52, creaseY);
  ctx.stroke();

  ctx.strokeStyle = skin.deepShadow;
  ctx.globalAlpha = 0.2;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // 3. Render live nail plate clipped into the candidate shape
  const previewFinger: FingerSpec = {
    index: 2,
    name: '预览指',
    baseX: cx,
    baseY: height + 10,
    tipX: cx,
    tipY: fingerTopY,
    angleRad: 0,
    fingerWidth: fingerHalfW * 2,
    nailWidth: nailW,
    nailHeight: nailH,
    nailCenterX: cx,
    nailCenterY,
    nailScaleX: 1,
    nailScaleY: 1,
    zOrder: 1,
  };

  drawNailPlate(
    ctx,
    previewFinger,
    skin,
    candidateShape,
    nail.finish,
    nail.cured,
    nail.polishCanvas,
    nail.artCanvas,
    nail.glitterCanvas,
    nail.charms,
    0,
    false,
    true,
    0.72,
    nail.coverage ?? 0,
    false,
    textureIntensity,
    -0.32,
    -0.38,
    -0.46,
    -0.48,
    0,
    undefined,
    undefined,
    nail.overlayTexture ?? 'none',
    nail.overlayStrength ?? 0
  );

  // 4. Before / After silhouette trim guide overlay
  const isDifferentShape = candidateShape !== currentShape;
  ctx.save();
  ctx.translate(cx, nailCenterY);

  if (isDifferentShape) {
    // Ghost dashed reference of the nail's CURRENT shape so trim/extension delta is immediately clear
    ctx.save();
    traceNailPath(ctx, currentShape, nailW, nailH);
    ctx.setLineDash([3.5, 2.5]);
    ctx.strokeStyle = 'rgba(110, 82, 74, 0.58)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Crisp rose-crimson highlight trace along the candidate trimmed silhouette
    ctx.save();
    ctx.shadowColor = 'rgba(199, 73, 108, 0.38)';
    ctx.shadowBlur = 5;
    traceNailPath(ctx, candidateShape, nailW, nailH);
    ctx.strokeStyle = 'rgba(199, 73, 108, 0.92)';
    ctx.lineWidth = 1.55;
    ctx.stroke();
    ctx.restore();
  } else {
    // Subtle hairline confirming this matches the current shape
    ctx.save();
    traceNailPath(ctx, candidateShape, nailW, nailH);
    ctx.strokeStyle = 'rgba(199, 73, 108, 0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}

