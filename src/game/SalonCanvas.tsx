import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { salonAudio } from './audio';
import { ASSETS, FINGER_YOGA_STEPS, GLITTER_COLORS, getPreloadedImage, getSkinToneById } from './catalog';
import { analyzeNailCanvases } from './evaluator';
import {
  FingerSpec,
  NAIL_TEX_H,
  NAIL_TEX_W,
  POSE_CARE_ZONES,
  POSE_WRIST_CURVES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  drawNailAmbientOcclusionLayer,
  drawNailShapePreviewCanvas,
  drawSculptedLadyHandAndNails,
  drawToolCursor,
  getPoseFingers,
  nailLocalToUV,
  traceNailPath,
  uvToNailLocal,
  worldToNailLocal,
} from './nailGeometry';
import { SkinShaderRenderer } from './skinShader';
import type { WeatherEnvironment } from './weatherSystem';
import {
  CharmType,
  FinishType,
  GradientScope,
  GradientStyle,
  HandAccessories,
  HandCareState,
  HandPose,
  NailShape,
  NailSummary,
  PlacedCharm,
  PolishOverlayType,
  SkinToneId,
  ToolType,
} from './types';

export interface SalonCanvasProps {
  skinToneId: SkinToneId;
  handPose: HandPose;
  accessories: HandAccessories;
  handCare: HandCareState;
  onHandCareChange: (next: HandCareState) => void;
  textureIntensity: number;
  macroUltra: boolean;
  activeTool: ToolType;
  activeColorHex: string;
  activeColorOpacity: number;
  activePolishOverlay: PolishOverlayType;
  gradientColorStartHex: string;
  gradientColorEndHex: string;
  gradientStyle: GradientStyle;
  gradientScope: GradientScope;
  activeGlitterId: string;
  activeCharm: CharmType;
  brushSize: 'sm' | 'md' | 'lg';
  airbrushSpread: number;
  airbrushDensity: number;
  airbrushPressureEnabled: boolean;
  onHardwarePressureDetected?: (detected: boolean) => void;
  focusedFinger: number | null;
  paused: boolean;
  onFocusFinger: (fingerIndex: number | null) => void;
  onSetMacroUltra?: (next: boolean) => void;
  onGestureFeedback?: (message: string) => void;
  onUndoStackChange?: (count: number) => void;
  onSummariesChange: (summaries: NailSummary[]) => void;
  onUvStateChange: (curing: boolean) => void;
  onReadyChange?: (ready: boolean) => void;
  onOnboardingPrepareBrush?: () => void;
  weatherEnv: WeatherEnvironment;
}

export interface SalonCanvasHandle {
  setNailShape: (shape: NailShape, applyToAll: boolean) => void;
  setNailFinish: (finish: FinishType, applyToAll: boolean) => void;
  applyPolishOverlay: (overlay: PolishOverlayType, applyToAll: boolean) => void;
  cloneFocusedToAll: () => void;
  quickFillCurrentOrAll: (colorHex: string, opacity: number, applyAll: boolean) => void;
  applyFiveFingerPalette: (colors: string[], opacity: number, label?: string) => void;
  clearFinger: (fingerIndex: number | null) => void;
  resetAllNails: (defaultShape?: NailShape) => void;
  undo: () => boolean;
  getUndoCount: () => number;
  triggerUvCure: () => void;
  getSummaries: () => NailSummary[];
  captureSnapshot: () => string;
  renderNailShapePreview: (
    targetCanvas: HTMLCanvasElement,
    fingerIndex: number,
    candidateShape: NailShape
  ) => void;
}

interface LinerStrokePath {
  id: string;
  points: { x: number; y: number }[];
  colorHex: string;
  lineWidth: number;
  alpha: number;
  compositeOp: GlobalCompositeOperation;
}

interface FixedLightSource {
  pose: HandPose;
  worldX: number;
  worldY: number;
  dirX: number;
  dirY: number;
  /** Locked normalized coordinates in nail-plate space (invariant to viewport pan, zoom, and mouse movement) */
  nailLocalX: number;
  nailLocalY: number;
}

interface NailRuntime {
  shape: NailShape;
  finish: FinishType;
  overlayTexture: PolishOverlayType;
  overlayStrength: number;
  cured: boolean;
  polishCanvas: HTMLCanvasElement;
  artCanvas: HTMLCanvasElement;
  glitterCanvas: HTMLCanvasElement;
  linerPaths: LinerStrokePath[];
  charms: PlacedCharm[];
  coverage: number;
  dominantHex: string | null;
  hasFrenchOrArt: boolean;
  glitterAmount: number;
  celebratedFull: boolean;
}

interface NailBitmapSnapshot {
  fingerIndex: number;
  shape: NailShape;
  finish: FinishType;
  overlayTexture: PolishOverlayType;
  overlayStrength: number;
  cured: boolean;
  celebratedFull: boolean;
  polishBitmap: ImageData;
  artBitmap: ImageData;
  glitterBitmap: ImageData;
  linerPaths: LinerStrokePath[];
  charms: PlacedCharm[];
}

interface UndoStackFrame {
  id: number;
  label: string;
  timestamp: number;
  snapshots: NailBitmapSnapshot[];
}

/**
 * Bounded LIFO Stack for per-stroke (path) & atomic multi-nail canvas bitmap snapshots.
 * Each push records detached `ImageData` bitmaps of all nail offscreen layers before modification.
 */
class UndoHistoryStack {
  private readonly frames: UndoStackFrame[] = [];
  private readonly maxDepth: number;
  private nextId = 1;

  constructor(maxDepth = 40) {
    this.maxDepth = maxDepth;
  }

  push(label: string, snapshots: NailBitmapSnapshot[]): UndoStackFrame {
    const frame: UndoStackFrame = {
      id: this.nextId++,
      label,
      timestamp: Date.now(),
      snapshots,
    };
    this.frames.push(frame);
    if (this.frames.length > this.maxDepth) {
      this.frames.shift();
    }
    return frame;
  }

  pop(): UndoStackFrame | undefined {
    return this.frames.pop();
  }

  peek(): UndoStackFrame | undefined {
    return this.frames[this.frames.length - 1];
  }

  clear(): void {
    this.frames.length = 0;
  }

  get size(): number {
    return this.frames.length;
  }

  get isEmpty(): boolean {
    return this.frames.length === 0;
  }
}

function getToolUndoLabel(tool: ToolType): string {
  switch (tool) {
    case 'polish':
      return '涂抹甲油';
    case 'french':
      return '法式涂绘';
    case 'blush':
      return '腮红晕染';
    case 'airbrush':
      return '喷笔晕染';
    case 'gradient':
      return '渐变叠加';
    case 'liner':
      return '彩绘笔触';
    case 'glitter':
      return '闪片点缀';
    case 'charm':
      return '贴饰点缀';
    case 'remover':
      return '卸甲擦除';
    default:
      return '甲面绘制';
  }
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'star' | 'dot' | 'ring';
}

interface UvStreamParticle {
  active: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  phase: number;
  twinkleSpeed: number;
  mode: 'beam' | 'converge';
  color: string;
  coreColor: string;
}

interface NailBoundingBox {
  fingerIndex: number;
  fingerName: string;
  localMinX: number;
  localMaxX: number;
  localMinY: number;
  localMaxY: number;
  corners: { x: number; y: number }[];
  aabb: { minX: number; maxX: number; minY: number; maxY: number };
}

/**
 * Exact parametric Cubic Bézier Ease-Out evaluator: solves x(u) = t via Newton-Raphson
 * with bisection fallback, returning y(u) for smooth 300ms RAF viewport pan & zoom transitions.
 */
function createCubicBezierEaseOut(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const ax = 3 * x1 - 3 * x2 + 1;
  const bx = 3 * x2 - 6 * x1;
  const cx = 3 * x1;
  const ay = 3 * y1 - 3 * y2 + 1;
  const by = 3 * y2 - 6 * y1;
  const cy = 3 * y1;

  const sampleX = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sampleY = (u: number) => ((ay * u + by) * u + cy) * u;
  const sampleDX = (u: number) => (3 * ax * u + 2 * bx) * u + cx;

  return (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let u = t;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(u) - t;
      if (Math.abs(err) < 1e-5) return sampleY(u);
      const dx = sampleDX(u);
      if (Math.abs(dx) < 1e-6) break;
      u -= err / dx;
    }
    let lo = 0;
    let hi = 1;
    u = t;
    for (let i = 0; i < 12; i++) {
      const x = sampleX(u);
      if (Math.abs(x - t) < 1e-5) break;
      if (x < t) lo = u;
      else hi = u;
      u = (lo + hi) * 0.5;
    }
    return sampleY(u);
  };
}

/**
 * Computes a tight nail-plate Oriented Bounding Box (OBB) and world-space Axis-Aligned
 * Bounding Box (AABB) strictly fitted to the rendered nail plate silhouette.
 */
function computeNailBoundingBox(f: FingerSpec, shape: NailShape, pad = 1.0): NailBoundingBox {
  const topRatio =
    shape === 'stiletto'
      ? 0.65
      : shape === 'almond' || shape === 'coffin'
        ? 0.62
        : shape === 'squoval'
          ? 0.57
          : 0.54;

  const localMinX = -f.nailWidth * 0.51 * pad;
  const localMaxX = f.nailWidth * 0.51 * pad;
  const localMinY = -f.nailHeight * topRatio * pad;
  const localMaxY = f.nailHeight * 0.52 * pad;

  const cos = Math.cos(f.angleRad);
  const sin = Math.sin(f.angleRad);
  const sx = f.nailScaleX ?? 1;
  const sy = f.nailScaleY ?? 1;

  const localPts = [
    { lx: localMinX, ly: localMinY },
    { lx: localMaxX, ly: localMinY },
    { lx: localMaxX, ly: localMaxY },
    { lx: localMinX, ly: localMaxY },
  ];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const corners = localPts.map(({ lx, ly }) => {
    const slx = lx * sx;
    const sly = ly * sy;
    const wx = f.nailCenterX + slx * cos - sly * sin;
    const wy = f.nailCenterY + slx * sin + sly * cos;
    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
    if (wy < minY) minY = wy;
    if (wy > maxY) maxY = wy;
    return { x: wx, y: wy };
  });

  return {
    fingerIndex: f.index,
    fingerName: f.name,
    localMinX,
    localMaxX,
    localMinY,
    localMaxY,
    corners,
    aabb: { minX, maxX, minY, maxY },
  };
}

function cloneLinerPaths(paths: LinerStrokePath[]): LinerStrokePath[] {
  return paths.map((p) => ({
    ...p,
    points: p.points.map((pt) => ({ x: pt.x, y: pt.y })),
  }));
}

function createOffscreen(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = NAIL_TEX_W;
  c.height = NAIL_TEX_H;
  return c;
}

function waitForImageDecoded(img: HTMLImageElement): Promise<void> {
  return new Promise<void>((resolve) => {
    const finishDecode = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(() => resolve()).catch(() => resolve());
      } else {
        resolve();
      }
    };

    if (img.complete) {
      if (img.naturalWidth > 0) {
        finishDecode();
      } else {
        resolve();
      }
      return;
    }

    const onDone = () => {
      img.removeEventListener('load', onDone);
      img.removeEventListener('error', onError);
      finishDecode();
    };
    const onError = () => {
      img.removeEventListener('load', onDone);
      img.removeEventListener('error', onError);
      resolve();
    };
    img.addEventListener('load', onDone, { once: true });
    img.addEventListener('error', onError, { once: true });
  });
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [Number.isNaN(r) ? 246 : r, Number.isNaN(g) ? 199 : g, Number.isNaN(b) ? 210 : b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [Number.isNaN(r) ? 246 : r, Number.isNaN(g) ? 199 : g, Number.isNaN(b) ? 210 : b];
  }
  return [246, 199, 210];
}

function mixHexRgba(hexA: string, hexB: string, t: number, alpha: number): string {
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  const clampedT = Math.max(0, Math.min(1, t));
  const r = Math.round(r1 + (r2 - r1) * clampedT);
  const g = Math.round(g1 + (g2 - g1) * clampedT);
  const b = Math.round(b1 + (b2 - b1) * clampedT);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

function makeEmptyNail(shape: NailShape = 'almond'): NailRuntime {
  return {
    shape,
    finish: 'gloss',
    overlayTexture: 'none',
    overlayStrength: 0,
    cured: false,
    polishCanvas: createOffscreen(),
    artCanvas: createOffscreen(),
    glitterCanvas: createOffscreen(),
    linerPaths: [],
    charms: [],
    coverage: 0,
    dominantHex: null,
    hasFrenchOrArt: false,
    glitterAmount: 0,
    celebratedFull: false,
  };
}

export const SalonCanvas = forwardRef<SalonCanvasHandle, SalonCanvasProps>(
  function SalonCanvas(props, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const propsRef = useRef(props);
    propsRef.current = props;

    // Persistent game state stored outside React renders for 60fps isolation
    const nailsRef = useRef<NailRuntime[]>([
      makeEmptyNail('almond'),
      makeEmptyNail('almond'),
      makeEmptyNail('almond'),
      makeEmptyNail('almond'),
      makeEmptyNail('almond'),
    ]);

    const undoStackRef = useRef<UndoHistoryStack>(new UndoHistoryStack(40));
    const lastKeyUndoMsRef = useRef<number>(0);
    const initialOpenImg = typeof window !== 'undefined' ? getPreloadedImage(ASSETS.handPoseOpen) : null;
    const initialFistImg = typeof window !== 'undefined' ? getPreloadedImage(ASSETS.handPoseFist) : null;
    const initialHeartImg = typeof window !== 'undefined' ? getPreloadedImage(ASSETS.handPoseHeart) : null;
    const initialTableImg = typeof window !== 'undefined' ? getPreloadedImage(ASSETS.tableSurface) : null;
    const tableImgRef = useRef<HTMLImageElement | null>(initialTableImg);
    const tableImgLoadedRef = useRef(
      Boolean(initialTableImg && initialTableImg.complete && initialTableImg.naturalWidth > 0)
    );
    const handPhotosRef = useRef<Record<HandPose, HTMLImageElement | null>>({
      open: initialOpenImg,
      fist: initialFistImg,
      heart: initialHeartImg,
      lotus: initialOpenImg,
      swan: initialHeartImg,
    });
    // Unified initialization Loading state:
    // Stays active until ALL hand models + studio/avatar textures finish downloading & decoding
    // AND the first complete Canvas + WebGL skin-shader frame has been rendered.
    const [isLoading, setIsLoading] = useState(true);
    const [loadingProgress, setLoadingProgress] = useState(0);
    const [loadingStage, setLoadingStage] = useState<'assets' | 'render'>('assets');
    const assetsReadyRef = useRef(false);
    const firstFrameRenderedRef = useRef(false);

    // First-time post-load Canvas Onboarding Guide ("涂刷" -> "切换指甲")
    const ONBOARDING_STORAGE_KEY = 'nail_atelier_canvas_guide_v1';
    type OnboardingStage = 'idle' | 'brush' | 'switch' | 'complete' | 'done';
    const initialOnboardingDone = (() => {
      if (typeof window === 'undefined') return true;
      try {
        return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'done';
      } catch {
        return false;
      }
    })();
    const onboardingRef = useRef<{
      stage: OnboardingStage;
      stageStartMs: number;
      paintedFinger: number;
      switchTargetFinger: number;
      completedFinger: number;
    }>({
      stage: initialOnboardingDone ? 'done' : 'idle',
      stageStartMs: 0,
      paintedFinger: 2,
      switchTargetFinger: 3,
      completedFinger: 3,
    });
    const [onboardingStage, setOnboardingStage] = useState<OnboardingStage>(
      initialOnboardingDone ? 'done' : 'idle'
    );

    const persistOnboardingDone = () => {
      try {
        window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'done');
      } catch {
        // ignore storage restrictions
      }
    };

    const pickNextGuideFinger = (fromIdx: number): number => {
      if (fromIdx === 2) return 3;
      if (fromIdx === 3) return 2;
      if (fromIdx === 1) return 2;
      if (fromIdx === 4) return 3;
      return 2;
    };

    const advanceOnboardingToSwitch = (paintedIdx: number) => {
      const ob = onboardingRef.current;
      if (ob.stage !== 'brush') return;
      ob.stage = 'switch';
      ob.stageStartMs = performance.now();
      ob.paintedFinger = paintedIdx;
      ob.switchTargetFinger = pickNextGuideFinger(paintedIdx);
      setOnboardingStage('switch');
      const f = getPoseFingers(propsRef.current.handPose)[paintedIdx];
      if (f) {
        spawnParticles(f.nailCenterX, f.nailCenterY, 2, ['#E89BB1', '#F7D794'], 'ring', 0);
      }
      salonAudio.playCharmPlace();
      needsRenderRef.current = true;
    };

    const skipOnboardingGuide = () => {
      const ob = onboardingRef.current;
      ob.stage = 'done';
      setOnboardingStage('done');
      persistOnboardingDone();
      needsRenderRef.current = true;
    };

    const creamCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const gradientScratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const skinShaderRef = useRef<SkinShaderRenderer | null>(null);
    const handCareRef = useRef<HandCareState>(props.handCare);
    handCareRef.current = props.handCare;
    const creamNotifyThrottleRef = useRef<number>(0);

    // Immutable coordinate cache `fixedLightSource` per hand pose:
    // Locks studio light direction and nail-plate-space highlight coordinates completely,
    // never follows mouse movement, and never shifts or jumps during viewport pan/zoom transitions.
    const buildFixedLightSource = (pose: HandPose): FixedLightSource => {
      const zone = POSE_CARE_ZONES[pose];
      return {
        pose,
        worldX: zone.cx - 210,
        worldY: zone.cy - 260,
        dirX: -0.28,
        dirY: -0.34,
        nailLocalX: -0.36,
        nailLocalY: -0.42,
      };
    };

    const fixedLightSourceCacheRef = useRef<Record<HandPose, FixedLightSource>>({
      open: buildFixedLightSource('open'),
      fist: buildFixedLightSource('fist'),
      heart: buildFixedLightSource('heart'),
      lotus: buildFixedLightSource('lotus'),
      swan: buildFixedLightSource('swan'),
    });
    const fixedLightSourceRef = useRef<FixedLightSource>(
      fixedLightSourceCacheRef.current[props.handPose]
    );

    // Elastic finger-yoga stretch recoil animation state
    const yogaStretchRef = useRef({
      active: false,
      startMs: 0,
      durationMs: 560,
      rotAmp: 0,
      scaleAmp: 0,
    });

    // Dirty-flag & cream-fade timer so idle frames perform ZERO redraws or light recalculations
    const needsRenderRef = useRef(true);
    const creamFadeRemainingRef = useRef(0);

    // 300ms CSS transition state synchronized with Canvas viewport glide on focusedFinger updates
    const [focusGliding, setFocusGliding] = useState(false);
    const focusGlideTimerRef = useRef<number | null>(null);

    // Brief center-canvas click ripple micro-interaction on nail focus switch
    const focusRippleRef = useRef({
      active: false,
      startMs: 0,
      durationMs: 320,
      toFullHand: false,
    });

    // Nail Bounding Box precision debug feedback state (brief on-click OBB highlight + toggleable overlay)
    const [debugBBoxVisible, setDebugBBoxVisible] = useState(false);
    const debugBBoxVisibleRef = useRef(false);
    const [debugClickReadout, setDebugClickReadout] = useState<{
      hitIndex: number;
      fingerName: string;
      wx: number;
      wy: number;
    } | null>(null);
    const debugClickRef = useRef({
      active: false,
      startMs: 0,
      durationMs: 1100,
      wx: 0,
      wy: 0,
      hitIndex: -1,
      fingerName: '',
    });

    // Camera viewport state + deterministic 300ms eased transition tracker
    const camRef = useRef({
      x: WORLD_WIDTH * 0.5,
      y: WORLD_HEIGHT * 0.5,
      zoom: 1,
      rot: 0,
      anchorY: 0.5,
    });

    const camTransitionRef = useRef({
      active: false,
      startMs: 0,
      durationMs: 300,
      fromX: WORLD_WIDTH * 0.5,
      fromY: WORLD_HEIGHT * 0.5,
      fromZoom: 1,
      fromRot: 0,
      fromAnchorY: 0.5,
      toX: WORLD_WIDTH * 0.5,
      toY: WORLD_HEIGHT * 0.5,
      toZoom: 1,
      toRot: 0,
      toAnchorY: 0.5,
    });

    // Pointer & continuous per-stroke path-tracking state
    const pointerRef = useRef({
      inside: false,
      screenX: 0,
      screenY: 0,
      worldX: WORLD_WIDTH * 0.5,
      worldY: WORLD_HEIGHT * 0.5,
      prevScreenX: 0,
      prevScreenY: 0,
      tiltRad: 0,
      down: false,
      downScreenX: 0,
      downScreenY: 0,
      didPaint: false,
      switchingFocus: false,
      activeFinger: -1,
      lastTexX: 0,
      lastTexY: 0,
      lastMidTexX: 0,
      lastMidTexY: 0,
      isTrackingLinerPath: false,
      activeLinerPath: null as LinerStrokePath | null,
      linerBaseArtSnapshot: null as ImageData | null,
      isTrackingGradient: false,
      gradientBaseArtSnapshot: null as ImageData | null,
      gradientStartTexX: 0,
      gradientStartTexY: 0,
      gradientEndTexX: 0,
      gradientEndTexY: 0,
      gradientStartWorldX: 0,
      gradientStartWorldY: 0,
      gradientEndWorldX: 0,
      gradientEndWorldY: 0,
      lastGradientSoundMs: 0,
      draggingCharmId: null as string | null,
      draggingCharmFinger: -1,
      hoverFinger: -1,
      primaryPointerId: null as number | null,
      pointerType: 'mouse' as string,
      strokeStartedAtMs: 0,
      undoPushedThisStroke: false,
      longPressTriggered: false,
      pressure: 0.62,
      hasHardwarePressure: false,
      hardwarePressureNotified: false,
      airbrushCarry: 0,
    });

    // Multi-touch Gesture Recognition state:
    // 1) Active pointers map for two-finger pinch-to-zoom (Global <-> Macro <-> Ultra-Macro view switching)
    // 2) Long-press on blank studio canvas area to trigger instant quick undo
    const activePointersRef = useRef<
      Map<
        number,
        {
          pointerId: number;
          pointerType: string;
          sx: number;
          sy: number;
          downSx: number;
          downSy: number;
          downTime: number;
        }
      >
    >(new Map());

    const pinchRef = useRef({
      active: false,
      suppressUntilAllUp: false,
      startDist: 1,
      currDist: 1,
      scale: 1,
      p1x: 0,
      p1y: 0,
      p2x: 0,
      p2y: 0,
      midSx: 0,
      midSy: 0,
      startMidWx: WORLD_WIDTH * 0.5,
      startMidWy: WORLD_HEIGHT * 0.5,
      startCamZoom: 1,
      triggered: false,
      feedbackLabel: '',
    });

    const longPressRef = useRef({
      pending: false,
      pointerId: -1,
      sx: 0,
      sy: 0,
      startMs: 0,
      delayMs: 540,
      revealAfterMs: 140,
      timerId: null as number | null,
      flashActive: false,
      flashStartMs: 0,
      flashDurationMs: 420,
      flashSx: 0,
      flashSy: 0,
      flashSucceeded: true,
    });

    const trackpadPinchRef = useRef({
      accum: 0,
      lastEventMs: 0,
      cooldownUntilMs: 0,
    });

    // UV Curing state (with ceremonial converging radial mask & streaming light particle emitters)
    const uvRef = useRef({
      active: false,
      elapsed: 0,
      duration: 1.75,
      seedPending: false,
      beamSpawnCarry: 0,
      convergeSpawnCarry: 0,
    });

    // Mobile Haptic Feedback Engine (navigator.vibrate):
    // Delivers subtle, throttled tactile pulses when a brush touches or sweeps across a nail plate,
    // or when touch gestures (pinch view switch / long-press undo) trigger, degrading cleanly on desktop.
    const lastHapticMsRef = useRef<number>(0);
    const triggerHaptic = (
      kind: 'contact' | 'brush' | 'glitter' | 'remover' | 'charm' | 'complete' | 'gesture' | 'undo',
      intensity = 0.5
    ) => {
      if (propsRef.current.paused || uvRef.current.active) return;
      if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;

      const now = performance.now();
      const clamped = Math.max(0, Math.min(1, intensity));
      let minIntervalMs = 70;
      let pattern: number | number[] = 6;

      switch (kind) {
        case 'contact':
          minIntervalMs = 36;
          pattern = 9;
          break;
        case 'brush':
          minIntervalMs = Math.round(92 - clamped * 28);
          pattern = Math.round(5 + clamped * 4);
          break;
        case 'glitter':
          minIntervalMs = 115;
          pattern = [5, 16, 5];
          break;
        case 'remover':
          minIntervalMs = 85;
          pattern = Math.round(6 + clamped * 3);
          break;
        case 'charm':
          minIntervalMs = 50;
          pattern = [10, 20, 6];
          break;
        case 'complete':
          minIntervalMs = 120;
          pattern = [12, 28, 16];
          break;
        case 'gesture':
          minIntervalMs = 80;
          pattern = [8, 18, 10];
          break;
        case 'undo':
          minIntervalMs = 80;
          pattern = [14, 24, 10];
          break;
      }

      if (now - lastHapticMsRef.current < minIntervalMs) return;
      lastHapticMsRef.current = now;
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore blocked or unsupported Vibration API calls
      }
    };

    // Pooled particles (160 slots)
    const particlesRef = useRef<Particle[]>(
      Array.from({ length: 160 }, () => ({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        life: 0,
        maxLife: 0.6,
        color: '#FFF6DC',
        kind: 'star',
      }))
    );

    const spawnParticles = (
      wx: number,
      wy: number,
      count: number,
      colors: string[],
      kind: 'star' | 'dot' | 'ring' = 'star',
      spread = 42
    ) => {
      const pool = particlesRef.current;
      let spawned = 0;
      for (let i = 0; i < pool.length && spawned < count; i++) {
        if (!pool[i].active) {
          const angle = Math.random() * Math.PI * 2;
          const speed = (0.3 + Math.random() * 0.7) * spread;
          pool[i].active = true;
          pool[i].x = wx + (Math.random() - 0.5) * 10;
          pool[i].y = wy + (Math.random() - 0.5) * 10;
          pool[i].vx = Math.cos(angle) * speed;
          pool[i].vy = Math.sin(angle) * speed - (kind === 'dot' ? 18 : 10);
          pool[i].size = kind === 'ring' ? 8 : 3 + Math.random() * 5;
          pool[i].life = 0;
          pool[i].maxLife = kind === 'ring' ? 0.5 : 0.45 + Math.random() * 0.45;
          pool[i].color = colors[Math.floor(Math.random() * colors.length)];
          pool[i].kind = kind;
          spawned++;
        }
      }
      if (spawned > 0) {
        needsRenderRef.current = true;
      }
    };

    // Dedicated screen-space "流光粒子" (Streaming Light Particles) pool rendered above the canvas during UV curing
    const uvStreamParticlesRef = useRef<UvStreamParticle[]>(
      Array.from({ length: 108 }, () => ({
        active: false,
        x: 0,
        y: 0,
        prevX: 0,
        prevY: 0,
        vx: 0,
        vy: 0,
        size: 3,
        life: 0,
        maxLife: 0.7,
        phase: 0,
        twinkleSpeed: 8,
        mode: 'beam',
        color: '#E5CEFF',
        coreColor: '#FFFFFF',
      }))
    );

    const UV_STREAM_COLORS = ['#F3E2FF', '#DFC2FF', '#FFEBF6', '#F8E3C6', '#D5B8FF'];

    const spawnUvStreamParticle = (
      mode: 'beam' | 'converge',
      x: number,
      y: number,
      vx: number,
      vy: number,
      size: number,
      maxLife: number
    ) => {
      const pool = uvStreamParticlesRef.current;
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) {
          p.active = true;
          p.mode = mode;
          p.x = x;
          p.y = y;
          p.prevX = x - vx * 0.022;
          p.prevY = y - vy * 0.022;
          p.vx = vx;
          p.vy = vy;
          p.size = size;
          p.life = 0;
          p.maxLife = maxLife;
          p.phase = Math.random() * Math.PI * 2;
          p.twinkleSpeed = 7 + Math.random() * 8;
          p.color = UV_STREAM_COLORS[Math.floor(Math.random() * UV_STREAM_COLORS.length)];
          p.coreColor = Math.random() < 0.72 ? '#FFFFFF' : '#FFF4E6';
          needsRenderRef.current = true;
          return;
        }
      }
    };

    const buildSummaries = (): NailSummary[] =>
      nailsRef.current.map((n, idx) => ({
        fingerIndex: idx,
        shape: n.shape,
        finish: n.finish,
        overlayTexture: n.overlayStrength > 0.02 ? n.overlayTexture : 'none',
        cured: n.cured,
        coverage: n.coverage,
        dominantHex: n.dominantHex,
        hasFrenchOrArt: n.hasFrenchOrArt,
        glitterAmount: n.glitterAmount,
        charmCount: n.charms.length,
        charmTypes: n.charms.map((c) => c.type),
      }));

    const refreshNailStats = (fingerIndex: number, notify = true) => {
      const n = nailsRef.current[fingerIndex];
      if (!n) return;
      const result = analyzeNailCanvases(n.polishCanvas, n.artCanvas, n.glitterCanvas, n.shape);
      n.coverage = result.coverage;
      n.dominantHex = result.dominantHex;
      n.hasFrenchOrArt = result.hasFrenchOrArt;
      n.glitterAmount = result.glitterAmount;

      if (n.coverage >= 90 && !n.celebratedFull) {
        n.celebratedFull = true;
        const f = getPoseFingers(propsRef.current.handPose)[fingerIndex];
        spawnParticles(f.nailCenterX, f.nailCenterY, 12, ['#FFF7E0', '#F7BFD0', '#E4B86E'], 'star', 55);
        spawnParticles(f.nailCenterX, f.nailCenterY, 1, ['#E8B872'], 'ring', 0);
        triggerHaptic('complete');
      } else if (n.coverage < 60) {
        n.celebratedFull = false;
      }

      if (notify) {
        propsRef.current.onSummariesChange(buildSummaries());
      }
    };

    const notifyUndoStackChange = () => {
      propsRef.current.onUndoStackChange?.(undoStackRef.current.size);
    };

    const captureNailBitmapSnapshot = (fingerIndex: number): NailBitmapSnapshot | null => {
      const n = nailsRef.current[fingerIndex];
      if (!n) return null;
      const pCtx = n.polishCanvas.getContext('2d')!;
      const aCtx = n.artCanvas.getContext('2d')!;
      const gCtx = n.glitterCanvas.getContext('2d')!;
      return {
        fingerIndex,
        shape: n.shape,
        finish: n.finish,
        overlayTexture: n.overlayTexture,
        overlayStrength: n.overlayStrength,
        cured: n.cured,
        celebratedFull: n.celebratedFull,
        polishBitmap: pCtx.getImageData(0, 0, NAIL_TEX_W, NAIL_TEX_H),
        artBitmap: aCtx.getImageData(0, 0, NAIL_TEX_W, NAIL_TEX_H),
        glitterBitmap: gCtx.getImageData(0, 0, NAIL_TEX_W, NAIL_TEX_H),
        linerPaths: cloneLinerPaths(n.linerPaths),
        charms: n.charms.map((c) => ({ ...c })),
      };
    };

    const pushUndoSnapshot = (fingerIndices: number | number[], label?: string) => {
      const indices = Array.isArray(fingerIndices) ? fingerIndices : [fingerIndices];
      const uniqueIndices = Array.from(new Set(indices));
      const snapshots: NailBitmapSnapshot[] = [];
      for (const idx of uniqueIndices) {
        const snap = captureNailBitmapSnapshot(idx);
        if (snap) snapshots.push(snap);
      }
      if (snapshots.length === 0) return;
      undoStackRef.current.push(label ?? getToolUndoLabel(propsRef.current.activeTool), snapshots);
      notifyUndoStackChange();
    };

    const performUndo = (
      options: {
        silent?: boolean;
        source?: 'button' | 'keyboard' | 'gesture' | 'rollback';
      } = {}
    ): { undone: boolean; label: string; remaining: number } => {
      const { silent = false, source = 'button' } = options;
      const frame = undoStackRef.current.pop();
      if (!frame) {
        notifyUndoStackChange();
        if (!silent && source !== 'gesture') {
          salonAudio.playClick(0.76);
          propsRef.current.onGestureFeedback?.('暂无可撤销的绘制记录');
        }
        return { undone: false, label: '', remaining: 0 };
      }

      const poseFingers = getPoseFingers(propsRef.current.handPose);
      for (const snap of frame.snapshots) {
        const n = nailsRef.current[snap.fingerIndex];
        if (!n) continue;
        n.shape = snap.shape;
        n.finish = snap.finish;
        n.overlayTexture = snap.overlayTexture;
        n.overlayStrength = snap.overlayStrength;
        n.cured = snap.cured;
        n.celebratedFull = snap.celebratedFull;
        n.polishCanvas.getContext('2d')!.putImageData(snap.polishBitmap, 0, 0);
        n.artCanvas.getContext('2d')!.putImageData(snap.artBitmap, 0, 0);
        n.glitterCanvas.getContext('2d')!.putImageData(snap.glitterBitmap, 0, 0);
        n.linerPaths = cloneLinerPaths(snap.linerPaths);
        n.charms = snap.charms.map((c) => ({ ...c }));
        refreshNailStats(snap.fingerIndex, false);
        if (!silent) {
          const f = poseFingers[snap.fingerIndex];
          if (f) {
            spawnParticles(f.nailCenterX, f.nailCenterY, 1, ['#C7496C'], 'ring', 0);
          }
        }
      }

      propsRef.current.onSummariesChange(buildSummaries());
      needsRenderRef.current = true;
      const remaining = undoStackRef.current.size;
      notifyUndoStackChange();

      if (!silent) {
        salonAudio.playClick(0.92);
        if (source === 'keyboard' || source === 'button') {
          triggerHaptic('undo');
          propsRef.current.onGestureFeedback?.(
            remaining > 0
              ? `已撤销「${frame.label}」· 还可撤销 ${remaining} 步`
              : `已撤销「${frame.label}」· 已回到初始状态`
          );
        }
      }
      return { undone: true, label: frame.label, remaining };
    };

    // Imperative handle for HUD controls
    useImperativeHandle(ref, () => ({
      setNailShape: (shape: NailShape, applyToAll: boolean) => {
        const focused = propsRef.current.focusedFinger;
        const targets = applyToAll || focused === null ? [0, 1, 2, 3, 4] : [focused];
        pushUndoSnapshot(targets, '切换甲型');
        const poseFingers = getPoseFingers(propsRef.current.handPose);
        for (const idx of targets) {
          nailsRef.current[idx].shape = shape;
          refreshNailStats(idx, false);
          const f = poseFingers[idx];
          spawnParticles(f.nailCenterX, f.nailCenterY, 4, ['#FFFDFB', '#E9C4A0'], 'dot', 30);
        }
        salonAudio.playShapeTrim();
        needsRenderRef.current = true;
        propsRef.current.onSummariesChange(buildSummaries());
      },

      setNailFinish: (finish: FinishType, applyToAll: boolean) => {
        const focused = propsRef.current.focusedFinger;
        const targets = applyToAll || focused === null ? [0, 1, 2, 3, 4] : [focused];
        pushUndoSnapshot(targets, '切换封层');
        const poseFingers = getPoseFingers(propsRef.current.handPose);
        for (const idx of targets) {
          nailsRef.current[idx].finish = finish;
          const f = poseFingers[idx];
          spawnParticles(f.nailCenterX, f.nailCenterY, 6, ['#FFFFFF', '#F6D3E0', '#DFECFF'], 'star', 40);
        }
        salonAudio.playDip();
        needsRenderRef.current = true;
        propsRef.current.onSummariesChange(buildSummaries());
      },

      applyPolishOverlay: (overlay: PolishOverlayType, applyToAll: boolean) => {
        const focused = propsRef.current.focusedFinger;
        const targets = applyToAll || focused === null ? [0, 1, 2, 3, 4] : [focused];
        const label =
          overlay === 'none'
            ? '清除叠色纹理'
            : overlay === 'crackle'
              ? '叠加裂纹漆'
              : overlay === 'quicksand'
                ? '叠加流沙颗粒'
                : '叠加极光镭射粉';
        pushUndoSnapshot(targets, label);
        const poseFingers = getPoseFingers(propsRef.current.handPose);
        const sparkleColors =
          overlay === 'crackle'
            ? ['#FFF7EE', '#E4B89E', '#D0A092']
            : overlay === 'quicksand'
              ? ['#FFF9E2', '#F0CB85', '#DFB062']
              : overlay === 'aurora-holo'
                ? ['#FFFFFF', '#C6F4FF', '#F8C4E6', '#D8C8FF']
                : ['#FFFFFF', '#F2E4DC'];
        let appliedCount = 0;
        for (const idx of targets) {
          const n = nailsRef.current[idx];
          if (overlay === 'none') {
            n.overlayTexture = 'none';
            n.overlayStrength = 0;
            appliedCount++;
          } else {
            // If nail has base polish, layer overlay directly; if bare, gently lay a sheer coat of active polish first
            if (n.coverage < 8) {
              const pCtx = n.polishCanvas.getContext('2d')!;
              pCtx.save();
              pCtx.globalAlpha = Math.min(0.95, propsRef.current.activeColorOpacity * 0.9);
              pCtx.fillStyle = propsRef.current.activeColorHex;
              pCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
              pCtx.restore();
            }
            n.overlayTexture = overlay;
            n.overlayStrength = 0.88;
            n.cured = false;
            appliedCount++;
          }
          refreshNailStats(idx, false);
          const f = poseFingers[idx];
          if (f) {
            spawnParticles(f.nailCenterX, f.nailCenterY, 7, sparkleColors, 'star', 42);
          }
        }
        if (appliedCount > 0) {
          salonAudio.playDip();
          triggerHaptic('contact');
        }
        needsRenderRef.current = true;
        propsRef.current.onSummariesChange(buildSummaries());
      },

      cloneFocusedToAll: () => {
        const srcIdx = propsRef.current.focusedFinger ?? 2;
        const src = nailsRef.current[srcIdx];
        if (!src) return;
        const targetIndices = [0, 1, 2, 3, 4].filter((i) => i !== srcIdx);
        pushUndoSnapshot(targetIndices, '同步至五指');
        const poseFingers = getPoseFingers(propsRef.current.handPose);
        for (const i of targetIndices) {
          const dst = nailsRef.current[i];
          dst.shape = src.shape;
          dst.finish = src.finish;
          dst.overlayTexture = src.overlayTexture;
          dst.overlayStrength = src.overlayStrength;
          dst.cured = src.cured;
          const pCtx = dst.polishCanvas.getContext('2d')!;
          pCtx.clearRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
          pCtx.drawImage(src.polishCanvas, 0, 0);
          const aCtx = dst.artCanvas.getContext('2d')!;
          aCtx.clearRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
          aCtx.drawImage(src.artCanvas, 0, 0);
          const gCtx = dst.glitterCanvas.getContext('2d')!;
          gCtx.clearRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
          gCtx.drawImage(src.glitterCanvas, 0, 0);
          dst.linerPaths = cloneLinerPaths(src.linerPaths);
          dst.charms = src.charms.map((c, idx) => ({
            ...c,
            id: `${Date.now()}-${i}-${idx}`,
          }));
          refreshNailStats(i, false);
          const f = poseFingers[i];
          spawnParticles(f.nailCenterX, f.nailCenterY, 8, ['#FFF8E2', '#F8C6D6', '#E4B86E'], 'star', 50);
        }
        salonAudio.playCharmPlace();
        needsRenderRef.current = true;
        propsRef.current.onSummariesChange(buildSummaries());
      },

      quickFillCurrentOrAll: (colorHex: string, opacity: number, applyAll: boolean) => {
        const focused = propsRef.current.focusedFinger;
        const targets = applyAll || focused === null ? [0, 1, 2, 3, 4] : [focused];
        pushUndoSnapshot(targets, targets.length > 1 ? '全指涂满' : '单指涂满');
        const poseFingers = getPoseFingers(propsRef.current.handPose);
        const effAlpha = Math.min(0.98, opacity * (0.28 + propsRef.current.textureIntensity * 0.78));
        const activeOverlay = propsRef.current.activePolishOverlay;
        for (const idx of targets) {
          const n = nailsRef.current[idx];
          const pCtx = n.polishCanvas.getContext('2d')!;
          pCtx.save();
          pCtx.globalAlpha = effAlpha;
          pCtx.fillStyle = colorHex;
          pCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
          pCtx.restore();
          if (activeOverlay !== 'none') {
            n.overlayTexture = activeOverlay;
            n.overlayStrength = 0.86;
          }
          n.cured = false;
          refreshNailStats(idx, false);
          const f = poseFingers[idx];
          spawnParticles(f.nailCenterX, f.nailCenterY, 7, ['#FFFFFF', colorHex, '#F4D496'], 'star', 45);
        }
        salonAudio.playDip();
        if (onboardingRef.current.stage === 'brush') {
          advanceOnboardingToSwitch(focused ?? 2);
        }
        needsRenderRef.current = true;
        propsRef.current.onSummariesChange(buildSummaries());
      },

      applyFiveFingerPalette: (colors: string[], opacity: number, label?: string) => {
        if (!colors.length) return;
        const targets = [0, 1, 2, 3, 4];
        pushUndoSnapshot(targets, label ?? '五指配色试色');
        const poseFingers = getPoseFingers(propsRef.current.handPose);
        const effAlpha = Math.min(0.98, opacity * (0.28 + propsRef.current.textureIntensity * 0.78));
        for (const idx of targets) {
          const hex = colors[idx % colors.length];
          const n = nailsRef.current[idx];
          const pCtx = n.polishCanvas.getContext('2d')!;
          pCtx.clearRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
          pCtx.save();
          pCtx.globalAlpha = effAlpha;
          pCtx.fillStyle = hex;
          pCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
          pCtx.restore();
          n.cured = false;
          refreshNailStats(idx, false);
          const f = poseFingers[idx];
          spawnParticles(f.nailCenterX, f.nailCenterY, 8, ['#FFFFFF', hex, '#F4D496'], 'star', 48);
        }
        salonAudio.playCharmPlace();
        if (onboardingRef.current.stage === 'brush') {
          advanceOnboardingToSwitch(propsRef.current.focusedFinger ?? 2);
        }
        needsRenderRef.current = true;
        propsRef.current.onSummariesChange(buildSummaries());
      },

      clearFinger: (fingerIndex: number | null) => {
        const targets = fingerIndex === null ? [0, 1, 2, 3, 4] : [fingerIndex];
        pushUndoSnapshot(targets, fingerIndex === null ? '清空全部五指' : '卸除当前指甲');
        for (const idx of targets) {
          const n = nailsRef.current[idx];
          n.polishCanvas.getContext('2d')!.clearRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
          n.artCanvas.getContext('2d')!.clearRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
          n.glitterCanvas.getContext('2d')!.clearRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
          n.overlayTexture = 'none';
          n.overlayStrength = 0;
          n.linerPaths = [];
          n.charms = [];
          n.cured = false;
          n.celebratedFull = false;
          refreshNailStats(idx, false);
        }
        salonAudio.playClick(0.85);
        needsRenderRef.current = true;
        propsRef.current.onSummariesChange(buildSummaries());
      },

      resetAllNails: (defaultShape: NailShape = 'round') => {
        undoStackRef.current.clear();
        notifyUndoStackChange();
        nailsRef.current = [0, 1, 2, 3, 4].map(() => makeEmptyNail(defaultShape));
        if (creamCanvasRef.current) {
          creamCanvasRef.current.getContext('2d')?.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        }
        creamFadeRemainingRef.current = 0;
        needsRenderRef.current = true;
        propsRef.current.onSummariesChange(buildSummaries());
      },

      undo: () => {
        return performUndo({ silent: false, source: 'button' }).undone;
      },

      getUndoCount: () => undoStackRef.current.size,

      triggerUvCure: () => {
        if (uvRef.current.active) return;
        triggerHaptic('gesture');
        uvRef.current.active = true;
        uvRef.current.elapsed = 0;
        uvRef.current.seedPending = true;
        uvRef.current.beamSpawnCarry = 0;
        uvRef.current.convergeSpawnCarry = 0;
        const uvPool = uvStreamParticlesRef.current;
        for (let i = 0; i < uvPool.length; i++) {
          uvPool[i].active = false;
        }
        needsRenderRef.current = true;
        propsRef.current.onUvStateChange(true);
        salonAudio.playUvCure();

        // Mark all nails with paint (or focused nail) as cured after sweep
        for (let i = 0; i < 5; i++) {
          const n = nailsRef.current[i];
          if (n.coverage >= 15 || n.charms.length > 0 || propsRef.current.focusedFinger === i) {
            n.cured = true;
          }
        }
        propsRef.current.onSummariesChange(buildSummaries());
      },

      getSummaries: () => buildSummaries(),

      captureSnapshot: () => {
        const snap = document.createElement('canvas');
        snap.width = WORLD_WIDTH;
        snap.height = WORLD_HEIGHT;
        const sCtx = snap.getContext('2d')!;
        // Capture graceful editorial pose angle for yoga-unlocked art poses
        const snapTime =
          propsRef.current.handPose === 'lotus' || propsRef.current.handPose === 'swan' ? 1.15 : 0.4;
        renderWorldScene(sCtx, snapTime, false, 0, true);
        return snap.toDataURL('image/png');
      },

      renderNailShapePreview: (
        targetCanvas: HTMLCanvasElement,
        fingerIndex: number,
        candidateShape: NailShape
      ) => {
        const safeIdx = Math.max(0, Math.min(4, fingerIndex));
        const nail = nailsRef.current[safeIdx];
        if (!nail) return;

        const cssW = targetCanvas.clientWidth || 124;
        const cssH = targetCanvas.clientHeight || 152;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(1, Math.round(cssW * dpr));
        const targetH = Math.max(1, Math.round(cssH * dpr));
        if (targetCanvas.width !== targetW || targetCanvas.height !== targetH) {
          targetCanvas.width = targetW;
          targetCanvas.height = targetH;
        }

        const pCtx = targetCanvas.getContext('2d');
        if (!pCtx) return;
        pCtx.save();
        pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const skin = getSkinToneById(propsRef.current.skinToneId);
        drawNailShapePreviewCanvas(
          pCtx,
          cssW,
          cssH,
          skin,
          nail.shape,
          candidateShape,
          {
            shape: nail.shape,
            finish: nail.finish,
            overlayTexture: nail.overlayTexture,
            overlayStrength: nail.overlayStrength,
            cured: nail.cured,
            coverage: nail.coverage,
            polishCanvas: nail.polishCanvas,
            artCanvas: nail.artCanvas,
            glitterCanvas: nail.glitterCanvas,
            charms: nail.charms,
          },
          propsRef.current.textureIntensity
        );
        pCtx.restore();
      },
    }));

    // Initialize offscreen buffers, WebGL skin shader, and await ALL hand models & textures
    // before unlocking the initial salon frame (eliminates any startup flash or misaligned fallback).
    useEffect(() => {
      const cc = document.createElement('canvas');
      cc.width = WORLD_WIDTH;
      cc.height = WORLD_HEIGHT;
      creamCanvasRef.current = cc;

      const shader = new SkinShaderRenderer(WORLD_WIDTH, WORLD_HEIGHT);
      skinShaderRef.current = shader;

      let alive = true;
      assetsReadyRef.current = false;
      firstFrameRenderedRef.current = false;
      setIsLoading(true);
      setLoadingStage('assets');
      setLoadingProgress(0);
      propsRef.current.onReadyChange?.(false);

      const tableImg = getPreloadedImage(ASSETS.tableSurface);
      const openImg = getPreloadedImage(ASSETS.handPoseOpen);
      const fistImg = getPreloadedImage(ASSETS.handPoseFist);
      const heartImg = getPreloadedImage(ASSETS.handPoseHeart);
      const avatarSakuraImg = getPreloadedImage(ASSETS.avatarSakura);
      const avatarVelvetImg = getPreloadedImage(ASSETS.avatarVelvet);

      tableImgRef.current = tableImg;
      handPhotosRef.current = {
        open: openImg,
        fist: fistImg,
        heart: heartImg,
        lotus: openImg,
        swan: heartImg,
      };

      const requiredImages: HTMLImageElement[] = [
        openImg,
        fistImg,
        heartImg,
        tableImg,
        avatarSakuraImg,
        avatarVelvetImg,
      ];
      let doneCount = 0;
      const totalCount = requiredImages.length;

      const markAllAssetsReady = () => {
        if (!alive || assetsReadyRef.current) return;
        tableImgLoadedRef.current = Boolean(tableImg.complete && tableImg.naturalWidth > 0);
        assetsReadyRef.current = true;
        setLoadingStage('render');
        setLoadingProgress(94);
        needsRenderRef.current = true;
      };

      const safetyTimer = window.setTimeout(() => {
        if (!alive) return;
        markAllAssetsReady();
        if (!firstFrameRenderedRef.current) {
          firstFrameRenderedRef.current = true;
          setLoadingProgress(100);
          setIsLoading(false);
          propsRef.current.onReadyChange?.(true);
        }
      }, 8000);

      Promise.all(
        requiredImages.map((img) =>
          waitForImageDecoded(img).then(() => {
            if (!alive) return;
            doneCount += 1;
            setLoadingProgress(Math.round((doneCount / totalCount) * 88));
          })
        )
      ).then(() => {
        if (!alive) return;
        markAllAssetsReady();
      });

      needsRenderRef.current = true;
      return () => {
        alive = false;
        window.clearTimeout(safetyTimer);
        shader.dispose();
        skinShaderRef.current = null;
      };
    }, []);

    // Trigger coordinated 300ms CSS + Canvas focus transition & center click ripple whenever focusedFinger updates
    const prevFocusedRef = useRef<number | null>(props.focusedFinger);
    useEffect(() => {
      if (prevFocusedRef.current !== props.focusedFinger) {
        prevFocusedRef.current = props.focusedFinger;
        setFocusGliding(true);
        focusRippleRef.current.active = true;
        focusRippleRef.current.startMs = performance.now();
        focusRippleRef.current.durationMs = 320;
        focusRippleRef.current.toFullHand = props.focusedFinger === null;
        needsRenderRef.current = true;

        // Synchronize first-time Canvas Onboarding Guide progression on finger focus / switch
        const ob = onboardingRef.current;
        if (ob.stage === 'brush' && props.focusedFinger !== null) {
          ob.paintedFinger = props.focusedFinger;
          if (propsRef.current.activeTool === 'cream' || propsRef.current.activeTool === 'oil') {
            propsRef.current.onOnboardingPrepareBrush?.();
          }
        } else if (
          ob.stage === 'switch' &&
          props.focusedFinger !== null &&
          props.focusedFinger !== ob.paintedFinger
        ) {
          ob.stage = 'complete';
          ob.stageStartMs = performance.now();
          ob.completedFinger = props.focusedFinger;
          persistOnboardingDone();
          setOnboardingStage('complete');
          const fTarget = getPoseFingers(propsRef.current.handPose)[props.focusedFinger];
          if (fTarget) {
            spawnParticles(fTarget.nailCenterX, fTarget.nailCenterY, 6, ['#E89BB1', '#F7D794', '#FFFFFF'], 'star', 42);
          }
          salonAudio.playCharmPlace();
        }

        if (focusGlideTimerRef.current !== null) {
          window.clearTimeout(focusGlideTimerRef.current);
        }
        focusGlideTimerRef.current = window.setTimeout(() => {
          setFocusGliding(false);
          focusGlideTimerRef.current = null;
        }, 300);
      }
    }, [props.focusedFinger]);

    useEffect(() => {
      return () => {
        if (focusGlideTimerRef.current !== null) {
          window.clearTimeout(focusGlideTimerRef.current);
        }
      };
    }, []);

    // Request a clean single repaint whenever any React prop changes (color, finish, pose, zoom, tool, etc.)
    useEffect(() => {
      needsRenderRef.current = true;
    }, [
      props.skinToneId,
      props.handPose,
      props.accessories,
      props.handCare,
      props.textureIntensity,
      props.macroUltra,
      props.activeTool,
      props.activeColorHex,
      props.activeColorOpacity,
      props.activePolishOverlay,
      props.gradientColorStartHex,
      props.gradientColorEndHex,
      props.gradientStyle,
      props.gradientScope,
      props.activeGlitterId,
      props.activeCharm,
      props.brushSize,
      props.airbrushSpread,
      props.airbrushDensity,
      props.airbrushPressureEnabled,
      props.focusedFinger,
      props.paused,
      props.weatherEnv,
    ]);

    // Switch to cached fixedLightSource for the active pose when handPose changes
    const prevPoseRef = useRef<HandPose>(props.handPose);
    useEffect(() => {
      if (prevPoseRef.current !== props.handPose) {
        prevPoseRef.current = props.handPose;
        if (creamCanvasRef.current) {
          creamCanvasRef.current.getContext('2d')?.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        }
        creamFadeRemainingRef.current = 0;
        fixedLightSourceRef.current = fixedLightSourceCacheRef.current[props.handPose];
        camRef.current.zoom = Math.max(0.95, camRef.current.zoom * 0.95);
        needsRenderRef.current = true;
        const poseFingers = getPoseFingers(props.handPose);
        for (const f of poseFingers) {
          spawnParticles(
            f.nailCenterX,
            f.nailCenterY,
            3,
            ['#FFF8E6', '#F8CBD9', '#E6BF73'],
            'star',
            38
          );
        }
      }
    }, [props.handPose]);

    // Sparkle celebration when user equips a bracelet or ring
    const prevAccessoriesRef = useRef<HandAccessories>(props.accessories);
    useEffect(() => {
      const prev = prevAccessoriesRef.current;
      const next = props.accessories;
      prevAccessoriesRef.current = next;

      if (prev.bracelet !== next.bracelet && next.bracelet !== 'none') {
        const w = POSE_WRIST_CURVES[props.handPose];
        spawnParticles(w.cx, w.cy, 12, ['#FFFDF4', '#F3D28C', '#F8D4E2'], 'star', 74);
        spawnParticles(w.cx, w.cy, 1, ['#E5BA6D'], 'ring', 0);
      }

      const poseFingers = getPoseFingers(props.handPose);
      for (let i = 0; i < 5; i++) {
        const prevRing = prev.rings[i] ?? 'none';
        const nextRing = next.rings[i] ?? 'none';
        if (prevRing !== nextRing && nextRing !== 'none') {
          const f = poseFingers[i];
          if (f) {
            const rx = f.ringX ?? f.baseX + (f.tipX - f.baseX) * 0.25;
            const ry = f.ringY ?? f.baseY + (f.tipY - f.baseY) * 0.25;
            spawnParticles(rx, ry, 10, ['#FFFFFF', '#F6D692', '#F8C6D8'], 'star', 48);
            spawnParticles(rx, ry, 1, ['#E7BC70'], 'ring', 0);
          }
        }
      }
    }, [props.accessories, props.handPose]);

    // Renders the world scene (photorealistic woman hand, Hand Care glow, jewelry & 5 nails) in WORLD coordinates.
    // Returns true once the real hand model + textures have been composited onto the canvas.
    const renderWorldScene = (
      ctx: CanvasRenderingContext2D,
      timeSec: number,
      showHoverHighlight: boolean,
      macroDetail = 0,
      forSnapshot = false
    ): boolean => {
      const activePose = propsRef.current.handPose;
      const posePhoto = handPhotosRef.current[activePose];
      const poseReady = Boolean(posePhoto && posePhoto.complete && posePhoto.naturalWidth > 0);
      if (!poseReady) {
        if (tableImgLoadedRef.current && tableImgRef.current) {
          const img = tableImgRef.current;
          const scale = Math.max(WORLD_WIDTH / img.width, WORLD_HEIGHT / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, (WORLD_WIDTH - dw) * 0.5, (WORLD_HEIGHT - dh) * 0.5, dw, dh);
        } else {
          const bgGrad = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
          bgGrad.addColorStop(0, '#F7F1EB');
          bgGrad.addColorStop(1, '#EADFD5');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(-640, -640, WORLD_WIDTH + 1280, WORLD_HEIGHT + 1280);
        }
        return false;
      }

      const skin = getSkinToneById(propsRef.current.skinToneId);
      const focused = forSnapshot ? null : propsRef.current.focusedFinger;
      const hoverIdx = showHoverHighlight ? pointerRef.current.hoverFinger : -1;

      // Cached `fixedLightSource`: strictly locked in nail-plate space & hand-pose space.
      // Never follows cursor movement and never shifts during viewport pan/zoom animations!
      const fixedLightSource = fixedLightSourceRef.current;
      const lightDirX = fixedLightSource.dirX;
      const lightDirY = fixedLightSource.dirY;
      const lightPhase = (fixedLightSource.worldX - WORLD_WIDTH * 0.5) * 0.004;
      const careRatio = Math.min(1, handCareRef.current.creamProgress / 100);

      let shadedHandCanvas: HTMLCanvasElement | null = null;
      if (posePhoto && poseReady && skinShaderRef.current?.isReady()) {
        shadedHandCanvas = skinShaderRef.current.render({
          pose: activePose,
          photo: posePhoto,
          skinToneId: propsRef.current.skinToneId,
          careRatio,
          lightDirX,
          lightDirY,
          macroDetail: 0.25,
        });
      }

      // Unified wrist-pivoted graceful motion for yoga-unlocked dynamic art poses ("兰花轻舒" / "天鹅漫舞")
      // & subtle tactile stretch recoil during Finger Yoga practice.
      // Automatically damps to 0 during zoomed painting (focused !== null) so brushwork stays 100% rock-steady!
      let poseRot = 0;
      let poseScale = 1;
      let poseLiftY = 0;
      const wristPivot = POSE_WRIST_CURVES[activePose];
      if (focused === null) {
        if (activePose === 'lotus') {
          poseRot = Math.sin(timeSec * 1.15) * 0.036;
          poseScale = 1.008 + Math.sin(timeSec * 2.3) * 0.009;
          poseLiftY = -4 + Math.cos(timeSec * 1.15) * 4;
        } else if (activePose === 'swan') {
          poseRot = -0.052 + Math.sin(timeSec * 1.05) * 0.04;
          poseScale = 1.014 + Math.sin(timeSec * 2.1 + 0.6) * 0.011;
          poseLiftY = -7 + Math.sin(timeSec * 1.05) * 4.5;
        }

        const ys = yogaStretchRef.current;
        if (ys.active && !forSnapshot) {
          const t = Math.min(1, (performance.now() - ys.startMs) / ys.durationMs);
          const env = Math.sin(t * Math.PI) * Math.exp(-t * 1.6);
          poseRot += ys.rotAmp * env;
          poseScale += ys.scaleAmp * env;
          poseLiftY -= 7 * env;
        }
      }

      const hasDynamicTransform =
        Math.abs(poseRot) > 0.0001 || Math.abs(poseScale - 1) > 0.0001 || Math.abs(poseLiftY) > 0.05;

      ctx.save();
      if (hasDynamicTransform) {
        ctx.translate(wristPivot.cx, wristPivot.cy + poseLiftY);
        ctx.rotate(poseRot);
        ctx.scale(poseScale, poseScale);
        ctx.translate(-wristPivot.cx, -wristPivot.cy);
      }

      drawSculptedLadyHandAndNails(
        ctx,
        activePose,
        skin,
        nailsRef.current,
        propsRef.current.accessories,
        focused,
        hoverIdx,
        timeSec,
        lightPhase,
        macroDetail,
        posePhoto,
        handCareRef.current,
        creamCanvasRef.current,
        propsRef.current.textureIntensity,
        shadedHandCanvas,
        lightDirX,
        lightDirY,
        fixedLightSource.nailLocalX,
        fixedLightSource.nailLocalY,
        0,
        propsRef.current.weatherEnv.optics
      );

      // Dedicated Nail-to-Skin Ambient Occlusion (AO) Pass anchored to fixedLightSource
      drawNailAmbientOcclusionLayer(
        ctx,
        activePose,
        skin,
        nailsRef.current,
        focused,
        lightDirX,
        lightDirY,
        macroDetail,
        handCareRef.current
      );
      ctx.restore();
      return true;
    };

    // Main 60fps simulation & render loop + pointer/canvas sizing setup
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      let viewW = window.innerWidth;
      let viewH = window.innerHeight;

      const resize = () => {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        viewW = canvas.clientWidth || window.innerWidth;
        viewH = canvas.clientHeight || window.innerHeight;
        canvas.width = Math.round(viewW * dpr);
        canvas.height = Math.round(viewH * dpr);
        needsRenderRef.current = true;
      };
      resize();
      window.addEventListener('resize', resize);

      // Compute HUD-safe Full Hand framing so fingertips stay below the top 5-finger bar
      // and the entire wrist + bracelet (玉镯/手链) stays completely visible above the bottom Atelier Dock!
      const computeFullHandCamera = (pose: HandPose) => {
        const safeTop = Math.min(68, Math.max(52, viewH * 0.075));
        const safeBottom = viewH < 560 ? Math.max(124, viewH * 0.28) : 178;
        const safeHeight = Math.max(220, viewH - safeTop - safeBottom);
        const safeCenterY = safeTop + safeHeight * 0.5;

        const wrist = POSE_WRIST_CURVES[pose];
        const worldTop =
          pose === 'open' || pose === 'lotus'
            ? 76
            : pose === 'heart' || pose === 'swan'
              ? 92
              : 124;
        const worldBottom = wrist.cy + 36;
        const spanH = Math.max(260, worldBottom - worldTop);

        const baseScale = Math.max(viewW / WORLD_WIDTH, viewH / WORLD_HEIGHT);
        const fitScale = safeHeight / spanH;
        const targetZoom = Math.min(1.0, Math.max(0.54, fitScale / baseScale));

        return {
          x: WORLD_WIDTH * 0.5,
          y: (worldTop + worldBottom) * 0.5,
          zoom: targetZoom,
          rot: 0,
          anchorY: safeCenterY / Math.max(1, viewH),
        };
      };

      // Snap initial camera directly to HUD-safe Full Hand framing on mount (no abrupt initial zoom slide)
      if (propsRef.current.focusedFinger === null) {
        const initCam = computeFullHandCamera(propsRef.current.handPose);
        camRef.current.x = initCam.x;
        camRef.current.y = initCam.y;
        camRef.current.zoom = initCam.zoom;
        camRef.current.rot = initCam.rot;
        camRef.current.anchorY = initCam.anchorY;
        const animInit = camTransitionRef.current;
        animInit.active = false;
        animInit.fromX = initCam.x;
        animInit.fromY = initCam.y;
        animInit.fromZoom = initCam.zoom;
        animInit.fromRot = initCam.rot;
        animInit.fromAnchorY = initCam.anchorY;
        animInit.toX = initCam.x;
        animInit.toY = initCam.y;
        animInit.toZoom = initCam.zoom;
        animInit.toRot = initCam.rot;
        animInit.toAnchorY = initCam.anchorY;
      }

      // Helper: convert CSS pixel (sx, sy) to world coordinate (wx, wy) through active spring camera transform
      const screenToWorld = (sx: number, sy: number) => {
        const cam = camRef.current;
        const baseScale = Math.max(viewW / WORLD_WIDTH, viewH / WORLD_HEIGHT);
        const totalScale = baseScale * cam.zoom;
        const screenAnchorX = viewW * 0.5;
        const screenAnchorY = viewH * cam.anchorY;

        const dx = (sx - screenAnchorX) / totalScale;
        const dy = (sy - screenAnchorY) / totalScale;
        const cos = Math.cos(-cam.rot);
        const sin = Math.sin(-cam.rot);
        const rx = dx * cos - dy * sin;
        const ry = dx * sin + dy * cos;
        return {
          wx: cam.x + rx,
          wy: cam.y + ry,
        };
      };

      // Helper: convert world coordinate (wx, wy) to CSS pixel (sx, sy) through active camera transform
      const worldToScreen = (wx: number, wy: number) => {
        const cam = camRef.current;
        const baseScale = Math.max(viewW / WORLD_WIDTH, viewH / WORLD_HEIGHT);
        const totalScale = baseScale * cam.zoom;
        const screenAnchorX = viewW * 0.5;
        const screenAnchorY = viewH * cam.anchorY;

        const dx = wx - cam.x;
        const dy = wy - cam.y;
        const cos = Math.cos(cam.rot);
        const sin = Math.sin(cam.rot);
        const rx = dx * cos - dy * sin;
        const ry = dx * sin + dy * cos;
        return {
          sx: screenAnchorX + rx * totalScale,
          sy: screenAnchorY + ry * totalScale,
          scale: totalScale,
        };
      };

      // Precision Nail-Plate Bounding Box Hit Test (3-stage: AABB broad-phase -> tight OBB -> exact nail contour):
      // Strictly narrows click detection from the whole hand down to each individual nail plate.
      const hitTestNail = (wx: number, wy: number, pad = 1.03): number => {
        const focused = propsRef.current.focusedFinger;
        const poseFingers = getPoseFingers(propsRef.current.handPose);
        // Check focused finger first, then descending zOrder so overlapping fingers (like Thumb in 比心) win
        const sortedByTop = [...poseFingers]
          .sort((a, b) => b.zOrder - a.zOrder)
          .map((f) => f.index);
        const order = focused !== null ? [focused, ...sortedByTop] : sortedByTop;

        for (const i of order) {
          const f = poseFingers[i];
          const shape = nailsRef.current[i].shape;
          const bbox = computeNailBoundingBox(f, shape, pad);

          // Stage 1: Fast world-space AABB broad-phase rejection
          if (wx < bbox.aabb.minX || wx > bbox.aabb.maxX || wy < bbox.aabb.minY || wy > bbox.aabb.maxY) {
            continue;
          }

          // Stage 2: Tight local-space nail-plate OBB containment check
          const local = worldToNailLocal(f, wx, wy);
          if (
            local.lx < bbox.localMinX ||
            local.lx > bbox.localMaxX ||
            local.ly < bbox.localMinY ||
            local.ly > bbox.localMaxY
          ) {
            continue;
          }

          // Stage 3: Exact nail plate silhouette containment
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          traceNailPath(ctx, shape, f.nailWidth * pad, f.nailHeight * pad);
          const inside = ctx.isPointInPath(local.lx, local.ly);
          ctx.restore();
          if (inside) return i;
        }
        return -1;
      };

      // Strict Nail-Plate Bounding Box selector for click-to-focus:
      // Restricts click detection tightly to the exact nail plate area (pad = 1.04) with zero hand/skin spillover.
      const hitTestNailForFocus = (wx: number, wy: number): number => {
        return hitTestNail(wx, wy, 1.04);
      };

      // Exact 1:1 UV coordinate bijection shared with nailGeometry.drawNailPlate & evaluator.analyzeNailCanvases
      const nailLocalToTex = nailLocalToUV;

      const parseHexToRgbTriplet = (hex: string): string => {
        const clean = hex.replace('#', '').trim();
        if (clean.length === 3) {
          const r = parseInt(clean[0] + clean[0], 16);
          const g = parseInt(clean[1] + clean[1], 16);
          const b = parseInt(clean[2] + clean[2], 16);
          if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return `${r}, ${g}, ${b}`;
        } else if (clean.length === 6) {
          const n = parseInt(clean, 16);
          if (!Number.isNaN(n)) return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
        }
        return '246, 199, 210';
      };

      const updatePointerPressure = (e: PointerEvent, isInitial = false) => {
        const ptr = pointerRef.current;
        const rawEventPressure = typeof e.pressure === 'number' ? e.pressure : 0.5;
        const isPen = e.pointerType === 'pen';
        const isVariableTouchForce =
          e.pointerType === 'touch' &&
          rawEventPressure > 0 &&
          rawEventPressure < 1 &&
          Math.abs(rawEventPressure - 0.5) > 0.015;

        if (isPen || isVariableTouchForce) {
          ptr.hasHardwarePressure = true;
          if (!ptr.hardwarePressureNotified) {
            ptr.hardwarePressureNotified = true;
            propsRef.current.onHardwarePressureDetected?.(true);
          }
        }

        const useHardware = ptr.hasHardwarePressure && (isPen || e.pointerType === 'touch');
        const nextP = useHardware ? Math.max(0.05, Math.min(1, rawEventPressure)) : 0.62;
        ptr.pressure = isInitial ? nextP : ptr.pressure * 0.52 + nextP * 0.48;
      };

      const getAirbrushDynamics = () => {
        const ptr = pointerRef.current;
        const spread = Math.max(0.25, Math.min(1, propsRef.current.airbrushSpread));
        const density = Math.max(0.15, Math.min(1, propsRef.current.airbrushDensity));
        const pressureActive =
          propsRef.current.airbrushPressureEnabled && ptr.hasHardwarePressure;
        const pNorm = pressureActive ? Math.max(0.05, Math.min(1, ptr.pressure)) : 1;
        // Concave fine-mist curve: light stylus touch yields whisper-thin gossamer edges
        const pCurve = pressureActive ? Math.pow(pNorm, 1.25) : 1;
        const spreadMult = pressureActive ? 0.72 + pCurve * 0.48 : 1;
        const densityMult = pressureActive ? 0.22 + pCurve * 1.18 : 1;
        const texScale = NAIL_TEX_W / 240;
        const spreadRadTex = (26 + spread * 84) * spreadMult * texScale;
        return {
          spread,
          density,
          pressureActive,
          pNorm,
          spreadMult,
          densityMult,
          spreadRadTex,
          texScale,
        };
      };

      const sprayAirbrushPuff = (
        fingerIndex: number,
        bx: number,
        by: number,
        dwellScale = 1
      ) => {
        const n = nailsRef.current[fingerIndex];
        if (!n) return;
        const aCtx = n.artCanvas.getContext('2d')!;
        const dyn = getAirbrushDynamics();
        const texInt = propsRef.current.textureIntensity;
        const rgb = parseHexToRgbTriplet(propsRef.current.activeColorHex);
        const rad = dyn.spreadRadTex;
        const coreAlpha = Math.min(
          0.3,
          (0.014 + dyn.density * 0.088) *
            (0.45 + texInt * 0.65) *
            dyn.densityMult *
            dwellScale
        );

        aCtx.save();
        // 1) Ultra-soft 5-stop Gaussian radial mist envelope for seamless band-free gradients
        const grad = aCtx.createRadialGradient(bx, by, 0, bx, by, rad);
        grad.addColorStop(0, `rgba(${rgb}, ${coreAlpha.toFixed(4)})`);
        grad.addColorStop(0.28, `rgba(${rgb}, ${(coreAlpha * 0.72).toFixed(4)})`);
        grad.addColorStop(0.58, `rgba(${rgb}, ${(coreAlpha * 0.28).toFixed(4)})`);
        grad.addColorStop(0.82, `rgba(${rgb}, ${(coreAlpha * 0.07).toFixed(4)})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        aCtx.fillStyle = grad;
        aCtx.beginPath();
        aCtx.arc(bx, by, rad, 0, Math.PI * 2);
        aCtx.fill();

        // 2) Fine atomized cosmetic mist grain concentrated toward nozzle axis
        const grainCount = Math.max(
          5,
          Math.round((6 + dyn.density * 11) * (0.65 + dyn.spread * 0.45) * dwellScale)
        );
        aCtx.fillStyle = `rgb(${rgb})`;
        for (let g = 0; g < grainCount; g++) {
          const angle = Math.random() * Math.PI * 2;
          // Radial Gaussian-like concentration near core, softly feathering toward outer rim
          const distNorm = Math.pow(Math.random(), 0.72) * Math.random();
          const gx = bx + Math.cos(angle) * rad * distNorm * 0.94;
          const gy = by + Math.sin(angle) * rad * distNorm * 0.94;
          const dotR = (0.9 + Math.random() * 1.55) * dyn.texScale;
          aCtx.globalAlpha = Math.min(0.42, coreAlpha * (0.95 - distNorm * 0.6) * 1.35);
          aCtx.beginPath();
          aCtx.arc(gx, gy, dotR, 0, Math.PI * 2);
          aCtx.fill();
        }
        aCtx.restore();
        n.cured = false;
        needsRenderRef.current = true;
      };

      const paintStrokeSegment = (
        fingerIndex: number,
        tx0: number,
        ty0: number,
        tx1: number,
        ty1: number,
        wx: number,
        wy: number
      ) => {
        const n = nailsRef.current[fingerIndex];
        if (!n) return;
        const tool = propsRef.current.activeTool;
        const colorHex = propsRef.current.activeColorHex;
        const opacity = propsRef.current.activeColorOpacity;
        const sizeMult =
          propsRef.current.brushSize === 'sm' ? 0.68 : propsRef.current.brushSize === 'lg' ? 1.38 : 1.0;
        // Scale brush widths cleanly for 360x480 Retina UV maps (1.5x over legacy 240px width)
        const texScale = NAIL_TEX_W / 240;

        const dist = Math.hypot(tx1 - tx0, ty1 - ty0);
        const speedNorm = Math.min(1, dist / (28 * texScale));
        const texInt = propsRef.current.textureIntensity;

        // Lateral sidewall edge-seal assist: when brushing near either lateral nail edge,
        // automatically seal cleanly into the UV sidewall gutter so zero white hairline seam remains!
        const sealSidewallStroke = (
          targetCtx: CanvasRenderingContext2D,
          lw: number,
          alpha: number
        ) => {
          const edgeZone = NAIL_TEX_W * 0.2;
          if (tx1 < edgeZone || tx0 < edgeZone) {
            targetCtx.globalAlpha = alpha * 0.92;
            targetCtx.lineWidth = lw * 0.9;
            targetCtx.beginPath();
            targetCtx.moveTo(0, ty0);
            targetCtx.lineTo(0, ty1);
            targetCtx.stroke();
          }
          if (tx1 > NAIL_TEX_W - edgeZone || tx0 > NAIL_TEX_W - edgeZone) {
            targetCtx.globalAlpha = alpha * 0.92;
            targetCtx.lineWidth = lw * 0.9;
            targetCtx.beginPath();
            targetCtx.moveTo(NAIL_TEX_W, ty0);
            targetCtx.lineTo(NAIL_TEX_W, ty1);
            targetCtx.stroke();
          }
        };

        if (tool === 'polish') {
          const activeOverlay = propsRef.current.activePolishOverlay;
          const isLayeringOverlayOnly = activeOverlay !== 'none' && n.coverage >= 18;
          if (!isLayeringOverlayOnly) {
            const pCtx = n.polishCanvas.getContext('2d')!;
            pCtx.save();
            pCtx.lineCap = 'round';
            pCtx.lineJoin = 'round';
            pCtx.strokeStyle = colorHex;
            const mainAlpha = Math.min(0.96, opacity * (0.22 + texInt * 0.72));
            const mainWidth = 50 * sizeMult * texScale;
            pCtx.globalAlpha = mainAlpha;
            pCtx.lineWidth = mainWidth;
            pCtx.beginPath();
            pCtx.moveTo(tx0, ty0);
            pCtx.lineTo(tx1, ty1);
            pCtx.stroke();

            // Soft wet sheen core for smooth opaque layering
            pCtx.globalAlpha = Math.min(0.86, opacity * (0.14 + texInt * 0.46));
            pCtx.lineWidth = 32 * sizeMult * texScale;
            pCtx.stroke();

            // Seamless 1:1 lateral sidewall seal
            sealSidewallStroke(pCtx, mainWidth * 0.85, mainAlpha);
            pCtx.restore();
          }

          if (activeOverlay !== 'none') {
            if (n.overlayTexture !== activeOverlay) {
              n.overlayTexture = activeOverlay;
              n.overlayStrength = Math.max(0.42, n.overlayStrength * 0.5);
            } else {
              n.overlayStrength = Math.min(1, n.overlayStrength + (isLayeringOverlayOnly ? 0.14 : 0.09));
            }
            if (Math.random() < 0.42) {
              const overlaySparkles =
                activeOverlay === 'crackle'
                  ? ['#FFF6EE', '#E4B79C']
                  : activeOverlay === 'quicksand'
                    ? ['#FFF9DE', '#F0CA82', '#DDA854']
                    : ['#FFFFFF', '#C6F4FF', '#F8C4E8', '#D8C8FF'];
              spawnParticles(wx, wy, 1, overlaySparkles, 'star', 24);
            }
          }

          n.cured = false;
          salonAudio.playBrushSwish(speedNorm, false, activeOverlay === 'quicksand' || activeOverlay === 'aurora-holo');
          if (dist > 3.5) triggerHaptic('brush', speedNorm);
        } else if (tool === 'french') {
          // Graceful French smile-line brush: cleanly clips strokes to the upper sculpted French tip curve!
          const aCtx = n.artCanvas.getContext('2d')!;
          aCtx.save();
          aCtx.beginPath();
          aCtx.moveTo(0, 0);
          aCtx.lineTo(NAIL_TEX_W, 0);
          aCtx.lineTo(NAIL_TEX_W, NAIL_TEX_H * 0.38);
          aCtx.quadraticCurveTo(NAIL_TEX_W * 0.5, NAIL_TEX_H * 0.49, 0, NAIL_TEX_H * 0.38);
          aCtx.closePath();
          aCtx.clip();

          aCtx.lineCap = 'round';
          aCtx.lineJoin = 'round';
          aCtx.strokeStyle = colorHex;
          const frenchAlpha = Math.min(0.98, 0.34 + texInt * 0.64);
          const frenchWidth = 46 * sizeMult * texScale;
          aCtx.globalAlpha = frenchAlpha;
          aCtx.lineWidth = frenchWidth;
          aCtx.beginPath();
          aCtx.moveTo(tx0, ty0);
          aCtx.lineTo(tx1, ty1);
          aCtx.stroke();

          sealSidewallStroke(aCtx, frenchWidth * 0.85, frenchAlpha);
          aCtx.restore();
          n.cured = false;
          salonAudio.playBrushSwish(speedNorm, false, false);
          if (dist > 3.5) triggerHaptic('brush', speedNorm);
        } else if (tool === 'blush') {
          // Soft sheer Korean/Japanese blush gradient airbrush
          const aCtx = n.artCanvas.getContext('2d')!;
          const steps = Math.max(1, Math.ceil(dist / (8 * texScale)));
          const rad = 52 * sizeMult * texScale;
          for (let s = 0; s <= steps; s++) {
            const t = steps === 0 ? 0 : s / steps;
            const bx = tx0 + (tx1 - tx0) * t;
            const by = ty0 + (ty1 - ty0) * t;
            const grad = aCtx.createRadialGradient(bx, by, 2, bx, by, rad);
            grad.addColorStop(0, colorHex);
            grad.addColorStop(1, 'rgba(255,255,255,0)');
            aCtx.save();
            aCtx.globalAlpha = 0.05 + texInt * 0.14;
            aCtx.fillStyle = grad;
            aCtx.beginPath();
            aCtx.arc(bx, by, rad, 0, Math.PI * 2);
            aCtx.fill();
            aCtx.restore();
          }
          n.cured = false;
          salonAudio.playBrushSwish(speedNorm * 0.7, false, false);
          if (dist > 3.5) triggerHaptic('brush', speedNorm * 0.75);
        } else if (tool === 'airbrush') {
          // Pneumatic Airbrush ("喷笔") with adjustable spread, density & hardware pressure sensitivity
          const dyn = getAirbrushDynamics();
          const stepSpacing = Math.max(5 * texScale, dyn.spreadRadTex * 0.24);
          const steps = Math.max(1, Math.min(18, Math.ceil(dist / stepSpacing)));
          const stepAtten = steps > 1 ? 0.76 : 0.95;
          for (let s = 0; s <= steps; s++) {
            const t = steps === 0 ? 0 : s / steps;
            const bx = tx0 + (tx1 - tx0) * t;
            const by = ty0 + (ty1 - ty0) * t;
            sprayAirbrushPuff(fingerIndex, bx, by, stepAtten);
          }
          const mistIntensity = Math.min(
            1,
            (0.28 + dyn.density * 0.72) * (dyn.pressureActive ? 0.35 + dyn.pNorm * 0.65 : 1)
          );
          salonAudio.playAirbrushMist(mistIntensity);
          if (dist > 4.5) triggerHaptic('brush', mistIntensity * 0.45);
          if (Math.random() < 0.32 + dyn.density * 0.3) {
            spawnParticles(wx, wy, 1, [colorHex, '#FFFFFF'], 'dot', 22 + dyn.spread * 24);
          }
        } else if (tool === 'liner') {
          // Fallback single-segment stroke (primary continuous path tracking is rendered in renderTrackedLinerPath)
          const aCtx = n.artCanvas.getContext('2d')!;
          const linerWidth = (7.8 + (sizeMult - 1) * 4.6) * texScale;
          aCtx.save();
          aCtx.lineCap = 'round';
          aCtx.lineJoin = 'round';
          aCtx.strokeStyle = colorHex;
          aCtx.fillStyle = colorHex;
          aCtx.globalAlpha = Math.min(1, 0.72 + texInt * 0.28);
          if (dist < 1.2) {
            aCtx.beginPath();
            aCtx.arc(tx0, ty0, linerWidth * 0.5, 0, Math.PI * 2);
            aCtx.fill();
          } else {
            aCtx.lineWidth = linerWidth;
            aCtx.beginPath();
            aCtx.moveTo(tx0, ty0);
            aCtx.lineTo(tx1, ty1);
            aCtx.stroke();
          }
          aCtx.restore();
          n.cured = false;
          salonAudio.playBrushSwish(speedNorm * 0.6, false, false);
          if (dist > 3.5) triggerHaptic('brush', speedNorm * 0.65);
        } else if (tool === 'glitter') {
          // Iridescent sparkle flake scatter
          const gCtx = n.glitterCanvas.getContext('2d')!;
          const palette =
            GLITTER_COLORS.find((g) => g.id === propsRef.current.activeGlitterId)?.colors ||
            GLITTER_COLORS[0].colors;
          const flakes = Math.max(3, Math.round((dist / (5 * texScale) + 3) * sizeMult));
          const spreadR = 34 * sizeMult * texScale;
          for (let k = 0; k < flakes; k++) {
            const t = Math.random();
            const angle = Math.random() * Math.PI * 2;
            const r = Math.sqrt(Math.random()) * spreadR;
            const gx = tx0 + (tx1 - tx0) * t + Math.cos(angle) * r;
            const gy = ty0 + (ty1 - ty0) * t + Math.sin(angle) * r;
            const fSize = (2.2 + Math.random() * 5.2) * texScale;
            const col = palette[Math.floor(Math.random() * palette.length)];
            gCtx.save();
            gCtx.translate(gx, gy);
            gCtx.rotate(Math.random() * Math.PI);
            gCtx.fillStyle = col;
            gCtx.globalAlpha = 0.65 + Math.random() * 0.35;
            if (Math.random() < 0.35) {
              // Tiny diamond star flake
              gCtx.beginPath();
              gCtx.moveTo(0, -fSize * 1.2);
              gCtx.lineTo(fSize * 0.45, 0);
              gCtx.lineTo(0, fSize * 1.2);
              gCtx.lineTo(-fSize * 0.45, 0);
              gCtx.closePath();
              gCtx.fill();
            } else {
              // Hexagonal micro-sequin
              gCtx.beginPath();
              gCtx.arc(0, 0, fSize * 0.55, 0, Math.PI * 2);
              gCtx.fill();
            }
            gCtx.restore();
          }
          n.cured = false;
          salonAudio.playBrushSwish(speedNorm, false, true);
          if (dist > 3.5) triggerHaptic('glitter', speedNorm);
          if (Math.random() < 0.55) {
            spawnParticles(wx, wy, 2, palette, 'star', 32);
          }
        } else if (tool === 'remover') {
          // Soft cotton swab erases polish, art, glitter & touched charms
          const radius = 38 * sizeMult * texScale;
          const eraseLayer = (c: HTMLCanvasElement) => {
            const cCtx = c.getContext('2d')!;
            cCtx.save();
            cCtx.globalCompositeOperation = 'destination-out';
            cCtx.lineCap = 'round';
            cCtx.lineJoin = 'round';
            cCtx.lineWidth = radius * 1.6;
            cCtx.beginPath();
            cCtx.moveTo(tx0, ty0);
            cCtx.lineTo(tx1, ty1);
            cCtx.stroke();
            cCtx.restore();
          };
          eraseLayer(n.polishCanvas);
          eraseLayer(n.artCanvas);
          eraseLayer(n.glitterCanvas);
          // Gently dissolve overlay texture as remover swipes across the nail
          if (n.overlayStrength > 0) {
            n.overlayStrength = Math.max(0, n.overlayStrength - 0.22);
            if (n.overlayStrength <= 0.04) {
              n.overlayTexture = 'none';
              n.overlayStrength = 0;
            }
          }
          // Also wipe away charms near the swab using exact 1:1 inverse UV mapping
          const { nx, ny } = uvToNailLocal(tx1, ty1);
          n.charms = n.charms.filter((ch) => Math.hypot(ch.nx - nx, ch.ny - ny) > 0.16);
          n.cured = false;
          salonAudio.playBrushSwish(speedNorm, true, false);
          if (dist > 3.5) triggerHaptic('remover', speedNorm);
        }
      };

      // Hand Care helper: apply silky hand cream emulsion & progress (returns true if applied inside hand zone)
      const applyHandCreamAt = (wx: number, wy: number, moveDist: number): boolean => {
        const zone = POSE_CARE_ZONES[propsRef.current.handPose];
        const nx = (wx - zone.cx) / (zone.rx * 1.25);
        const ny = (wy - zone.cy) / (zone.ry * 1.25);
        if (nx * nx + ny * ny > 1.08) return false;

        // Paint luminous pearl cream swirl on offscreen world cream canvas
        const cc = creamCanvasRef.current;
        if (cc) {
          const cCtx = cc.getContext('2d')!;
          const rad = 28 + Math.random() * 14;
          const grad = cCtx.createRadialGradient(wx, wy, 2, wx, wy, rad);
          grad.addColorStop(0, 'rgba(255, 252, 248, 0.56)');
          grad.addColorStop(0.55, 'rgba(255, 244, 238, 0.24)');
          grad.addColorStop(1, 'rgba(255, 244, 238, 0)');
          cCtx.fillStyle = grad;
          cCtx.beginPath();
          cCtx.arc(wx, wy, rad, 0, Math.PI * 2);
          cCtx.fill();
          creamFadeRemainingRef.current = 1.8;
          needsRenderRef.current = true;
        }

        salonAudio.playBrushSwish(Math.min(1, moveDist / 26), false, false);
        if (moveDist > 4) {
          triggerHaptic('brush', Math.min(1, moveDist / 26) * 0.6);
        }
        if (Math.random() < 0.45) {
          spawnParticles(wx, wy, 2, ['#FFFFFF', '#FFF4EA', '#F8D8E4'], 'dot', 36);
        }

        const cur = handCareRef.current;
        if (cur.creamProgress < 100) {
          const gain = Math.max(1.2, moveDist * 0.16);
          const nextProg = Math.min(100, cur.creamProgress + gain);
          const justFinishedCream = cur.creamProgress < 100 && nextProg >= 100;
          const allOiled = cur.cuticleOiled.every(Boolean);
          const allBrightened = cur.brightenedNails.every(Boolean);
          const nextCompleted = nextProg >= 100 && allOiled && allBrightened;
          const nextState: HandCareState = {
            creamProgress: nextProg,
            cuticleOiled: cur.cuticleOiled,
            exfoliatedNails: cur.exfoliatedNails,
            brightenedNails: cur.brightenedNails,
            yogaStep: cur.yogaStep,
            yogaCompleted: cur.yogaCompleted,
            completed: nextCompleted,
          };
          handCareRef.current = nextState;

          const now = performance.now();
          if (justFinishedCream || nextCompleted || now - creamNotifyThrottleRef.current > 90) {
            creamNotifyThrottleRef.current = now;
            propsRef.current.onHandCareChange(nextState);
          }

          if (justFinishedCream) {
            salonAudio.playCharmPlace();
            spawnParticles(zone.cx, zone.cy, 16, ['#FFFFFF', '#FFF2D6', '#F8CADC'], 'star', 120);
            spawnParticles(zone.cx, zone.cy, 1, ['#E7BE73'], 'ring', 0);
          }
        }
        return true;
      };

      // Hand Care helper: massage golden botanical cuticle oil onto a nail fold
      const applyCuticleOilAt = (wx: number, wy: number) => {
        const hitIdx = hitTestNail(wx, wy, 1.5);
        if (hitIdx === -1) return false;
        const poseFingers = getPoseFingers(propsRef.current.handPose);
        const f = poseFingers[hitIdx];
        if (!f) return false;

        if (Math.random() < 0.55) {
          spawnParticles(f.nailCenterX, f.nailCenterY + 10, 2, ['#FFF7DA', '#F4CA74', '#FFFFFF'], 'dot', 32);
        }

        const cur = handCareRef.current;
        if (!cur.cuticleOiled[hitIdx]) {
          const nextOiled = [...cur.cuticleOiled];
          nextOiled[hitIdx] = true;
          const allOiled = nextOiled.every(Boolean);
          const allBrightened = cur.brightenedNails.every(Boolean);
          const nextCompleted = cur.creamProgress >= 100 && allOiled && allBrightened;
          const nextState: HandCareState = {
            creamProgress: cur.creamProgress,
            cuticleOiled: nextOiled,
            exfoliatedNails: cur.exfoliatedNails,
            brightenedNails: cur.brightenedNails,
            yogaStep: cur.yogaStep,
            yogaCompleted: cur.yogaCompleted,
            completed: nextCompleted,
          };
          handCareRef.current = nextState;
          propsRef.current.onHandCareChange(nextState);
          salonAudio.playCharmPlace();
          triggerHaptic('contact');
          spawnParticles(f.nailCenterX, f.nailCenterY + 8, 10, ['#FFF9DF', '#F3C972', '#FFFFFF'], 'star', 48);
          spawnParticles(f.nailCenterX, f.nailCenterY + 8, 1, ['#E5BA68'], 'ring', 0);

          if (nextCompleted) {
            for (const pf of poseFingers) {
              spawnParticles(pf.nailCenterX, pf.nailCenterY, 8, ['#FFFFFF', '#F7D488', '#F8C6D8'], 'star', 64);
            }
          }
        }
        return true;
      };

      // Hand Care helper: brush micro-pearl exfoliating scrub cream across nail plate edges (activates on UV cure)
      const applyExfoliateScrubAt = (wx: number, wy: number) => {
        const hitIdx = hitTestNail(wx, wy, 1.48);
        if (hitIdx === -1) return false;
        const poseFingers = getPoseFingers(propsRef.current.handPose);
        const f = poseFingers[hitIdx];
        if (!f) return false;

        if (Math.random() < 0.62) {
          spawnParticles(
            wx + (Math.random() - 0.5) * 10,
            wy + (Math.random() - 0.5) * 10,
            2,
            ['#FFFFFF', '#E5F7F4', '#EAEBFF'],
            'dot',
            30
          );
        }

        const cur = handCareRef.current;
        if (!cur.exfoliatedNails[hitIdx] && !cur.brightenedNails[hitIdx]) {
          const nextExfoliated = [...cur.exfoliatedNails];
          nextExfoliated[hitIdx] = true;
          const nextState: HandCareState = {
            creamProgress: cur.creamProgress,
            cuticleOiled: cur.cuticleOiled,
            exfoliatedNails: nextExfoliated,
            brightenedNails: cur.brightenedNails,
            yogaStep: cur.yogaStep,
            yogaCompleted: cur.yogaCompleted,
            completed: cur.completed,
          };
          handCareRef.current = nextState;
          needsRenderRef.current = true;
          propsRef.current.onHandCareChange(nextState);
          salonAudio.playBrushSwish(0.55, false, false);
          salonAudio.playCharmPlace();
          triggerHaptic('contact');
          spawnParticles(f.nailCenterX, f.nailCenterY - 6, 10, ['#FFFFFF', '#DFF6F2', '#E5E8FF'], 'star', 44);
          spawnParticles(f.nailCenterX, f.nailCenterY - 4, 1, ['#99D6CE'], 'ring', 0);
        }
        return true;
      };

      // Finger Yoga interactive guided stretching targets (5 rhythmic points on the active hand pose)
      const getYogaTargetPoints = (pose: HandPose) => {
        const fingers = getPoseFingers(pose);
        const zone = POSE_CARE_ZONES[pose];
        const f0 = fingers[0];
        const f1 = fingers[1];
        const f2 = fingers[2];
        const f3 = fingers[3];
        const f4 = fingers[4];
        return [
          {
            step: 0,
            x: f0.nailCenterX,
            y: f0.nailCenterY,
            dirX: -0.78,
            dirY: -0.62,
            rotImpulse: -0.042,
            title: FINGER_YOGA_STEPS[0].title,
          },
          {
            step: 1,
            x: f1.nailCenterX,
            y: f1.nailCenterY,
            dirX: -0.32,
            dirY: -0.94,
            rotImpulse: -0.028,
            title: FINGER_YOGA_STEPS[1].title,
          },
          {
            step: 2,
            x: f2.nailCenterX,
            y: f2.nailCenterY,
            dirX: 0,
            dirY: -1,
            rotImpulse: 0.018,
            title: FINGER_YOGA_STEPS[2].title,
          },
          {
            step: 3,
            x: (f3.nailCenterX + f4.nailCenterX) * 0.5,
            y: (f3.nailCenterY + f4.nailCenterY) * 0.5,
            dirX: 0.65,
            dirY: -0.76,
            rotImpulse: 0.044,
            title: FINGER_YOGA_STEPS[3].title,
          },
          {
            step: 4,
            x: zone.cx,
            y: zone.cy - 26,
            dirX: 0,
            dirY: -0.85,
            rotImpulse: -0.024,
            title: FINGER_YOGA_STEPS[4].title,
          },
        ];
      };

      const handleYogaTapAt = (wx: number, wy: number): boolean => {
        const cur = handCareRef.current;
        if (cur.yogaCompleted || cur.yogaStep >= 5) return false;
        const targets = getYogaTargetPoints(propsRef.current.handPose);
        const target = targets[cur.yogaStep];
        if (!target) return false;

        const dist = Math.hypot(wx - target.x, wy - target.y);
        if (dist > 74) {
          // Gentle visual ping on the active target so the user sees where to tap next
          spawnParticles(target.x, target.y, 1, ['#E08AA4'], 'ring', 0);
          salonAudio.playClick(0.84);
          return false;
        }

        const nextStep = cur.yogaStep + 1;
        const justFinished = nextStep >= 5;
        const nextState: HandCareState = {
          creamProgress: cur.creamProgress,
          cuticleOiled: cur.cuticleOiled,
          exfoliatedNails: cur.exfoliatedNails,
          brightenedNails: cur.brightenedNails,
          yogaStep: Math.min(5, nextStep),
          yogaCompleted: justFinished || cur.yogaCompleted,
          completed: cur.completed,
        };
        handCareRef.current = nextState;
        yogaStretchRef.current = {
          active: true,
          startMs: performance.now(),
          durationMs: justFinished ? 760 : 540,
          rotAmp: target.rotImpulse,
          scaleAmp: justFinished ? 0.03 : 0.018,
        };
        needsRenderRef.current = true;

        if (justFinished) {
          salonAudio.playOrderComplete(3);
          triggerHaptic('complete');
          const poseFingers = getPoseFingers(propsRef.current.handPose);
          for (const pf of poseFingers) {
            spawnParticles(pf.nailCenterX, pf.nailCenterY, 10, ['#FFFDF4', '#F8C4D8', '#E9C178'], 'star', 72);
          }
          spawnParticles(target.x, target.y, 2, ['#E5B869', '#D96B8C'], 'ring', 0);
        } else {
          salonAudio.playClick(0.96 + cur.yogaStep * 0.11);
          salonAudio.playCharmPlace();
          triggerHaptic('contact');
          spawnParticles(target.x, target.y, 12, ['#FFFDF8', '#F6C2D4', '#EBC47D'], 'star', 56);
          spawnParticles(target.x, target.y, 1, ['#C7496C'], 'ring', 0);
        }
        propsRef.current.onHandCareChange(nextState);
        return true;
      };

      // Linear Interpolation helper for dense intermediate point generation during fast mouse drags
      const lerpCoord = (a: number, b: number, t: number): number => a + (b - a) * t;

      // Per-Stroke Independent Path State Cache & `source-over` Layered Compositing for 彩绘 (liner):
      // Each individual stroke is stored as an independent LinerStrokePath record with densely LERP-interpolated
      // points and composited onto `artCanvas` via `globalCompositeOperation = 'source-over'` over all prior
      // stacked layers, preventing gaps, jaggedness, or erasure of previous strokes.
      const strokeLinerPathOnContext = (
        targetCtx: CanvasRenderingContext2D,
        path: LinerStrokePath
      ) => {
        const rawPts = path.points;
        if (rawPts.length === 0) return;

        // Smooth densely interpolated interior points with 3 binomial [0.25, 0.5, 0.25] passes
        // to eliminate polygonal corner kinks from rapid mouse movement while keeping endpoints exact.
        let pts = rawPts;
        if (rawPts.length >= 3) {
          let curr = rawPts.map((p) => ({ x: p.x, y: p.y }));
          let next = curr.map((p) => ({ x: p.x, y: p.y }));
          for (let pass = 0; pass < 3; pass++) {
            next[0].x = curr[0].x;
            next[0].y = curr[0].y;
            const lastIdx = curr.length - 1;
            next[lastIdx].x = curr[lastIdx].x;
            next[lastIdx].y = curr[lastIdx].y;
            for (let i = 1; i < lastIdx; i++) {
              next[i].x = curr[i - 1].x * 0.25 + curr[i].x * 0.5 + curr[i + 1].x * 0.25;
              next[i].y = curr[i - 1].y * 0.25 + curr[i].y * 0.5 + curr[i + 1].y * 0.25;
            }
            const tmp = curr;
            curr = next;
            next = tmp;
          }
          pts = curr;
        }

        targetCtx.save();
        targetCtx.globalCompositeOperation = path.compositeOp; // 'source-over'
        targetCtx.imageSmoothingEnabled = true;
        targetCtx.lineCap = 'round';
        targetCtx.lineJoin = 'round';
        targetCtx.miterLimit = 2;
        targetCtx.strokeStyle = path.colorHex;
        targetCtx.fillStyle = path.colorHex;
        targetCtx.globalAlpha = path.alpha;

        if (pts.length === 1) {
          targetCtx.beginPath();
          targetCtx.arc(pts[0].x, pts[0].y, path.lineWidth * 0.5, 0, Math.PI * 2);
          targetCtx.fill();
        } else {
          targetCtx.lineWidth = path.lineWidth;
          targetCtx.beginPath();
          targetCtx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length - 1; i++) {
            const midX = (pts[i].x + pts[i + 1].x) * 0.5;
            const midY = (pts[i].y + pts[i + 1].y) * 0.5;
            targetCtx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
          }
          const last = pts[pts.length - 1];
          targetCtx.lineTo(last.x, last.y);
          targetCtx.stroke();
        }

        targetCtx.restore();
      };

      const renderTrackedLinerPath = (fingerIndex: number) => {
        const ptr = pointerRef.current;
        const n = nailsRef.current[fingerIndex];
        const activePath = ptr.activeLinerPath;
        if (!n || !ptr.linerBaseArtSnapshot || !activePath || activePath.points.length === 0) return;

        const aCtx = n.artCanvas.getContext('2d')!;
        // Restore exact pre-stroke composite (containing all prior stacked liner paths, French tips, and blush)
        aCtx.putImageData(ptr.linerBaseArtSnapshot, 0, 0);
        // Layer the current live stroke strictly on top via `globalCompositeOperation = 'source-over'`
        strokeLinerPathOnContext(aCtx, activePath);
        n.cured = false;
      };

      const beginLinerPath = (fingerIndex: number, tx: number, ty: number) => {
        const n = nailsRef.current[fingerIndex];
        if (!n) return;
        const ptr = pointerRef.current;
        pushUndoSnapshot(fingerIndex, '彩绘笔触');
        const aCtx = n.artCanvas.getContext('2d')!;
        const texScale = NAIL_TEX_W / 240;
        const sizeMult =
          propsRef.current.brushSize === 'sm' ? 0.68 : propsRef.current.brushSize === 'lg' ? 1.38 : 1.0;
        const linerWidth = (7.8 + (sizeMult - 1) * 4.6) * texScale;
        const texInt = propsRef.current.textureIntensity;

        ptr.linerBaseArtSnapshot = aCtx.getImageData(0, 0, NAIL_TEX_W, NAIL_TEX_H);
        ptr.activeLinerPath = {
          id: `liner-${Date.now()}-${n.linerPaths.length}`,
          points: [{ x: tx, y: ty }],
          colorHex: propsRef.current.activeColorHex,
          lineWidth: linerWidth,
          alpha: Math.min(1, 0.72 + texInt * 0.28),
          compositeOp: 'source-over',
        };
        ptr.isTrackingLinerPath = true;
        ptr.activeFinger = fingerIndex;
        ptr.didPaint = true;
        renderTrackedLinerPath(fingerIndex);
        salonAudio.playBrushSwish(0.2, false, false);
        triggerHaptic('contact');
      };

      // Append a new sample with distance-adaptive Linear Interpolation (LERP):
      // Automatically fills intermediate points whenever rapid mouse motion spans more than `stepSpacing`
      // texture pixels, eliminating breaks, skips, and jagged polygonal segments.
      const appendLinerPoint = (
        fingerIndex: number,
        tx: number,
        ty: number,
        renderNow = true
      ): number => {
        const ptr = pointerRef.current;
        const activePath = ptr.activeLinerPath;
        if (!activePath) return 0;
        const pts = activePath.points;
        const prev = pts[pts.length - 1];
        if (!prev) {
          pts.push({ x: tx, y: ty });
          if (renderNow) renderTrackedLinerPath(fingerIndex);
          return 1;
        }

        const segDist = Math.hypot(tx - prev.x, ty - prev.y);
        if (segDist < 0.75) return 0;

        const stepSpacing = Math.max(1.6, Math.min(3.0, activePath.lineWidth * 0.22));
        const steps = Math.min(256, Math.max(1, Math.ceil(segDist / stepSpacing)));
        const startX = prev.x;
        const startY = prev.y;

        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          pts.push({
            x: lerpCoord(startX, tx, t),
            y: lerpCoord(startY, ty, t),
          });
        }

        if (renderNow) {
          renderTrackedLinerPath(fingerIndex);
          const speedNorm = Math.min(1, segDist / (28 * (NAIL_TEX_W / 240)));
          salonAudio.playBrushSwish(speedNorm * 0.55, false, false);
        }
        return segDist;
      };

      const commitLinerPath = (fingerIndex: number) => {
        const ptr = pointerRef.current;
        const n = nailsRef.current[fingerIndex];
        const activePath = ptr.activeLinerPath;
        if (!n || !activePath || activePath.points.length === 0) return;

        renderTrackedLinerPath(fingerIndex);
        // Persist independent immutable Path state in this nail's stacked liner path cache
        n.linerPaths.push({
          ...activePath,
          points: activePath.points.map((pt) => ({ x: pt.x, y: pt.y })),
        });
        ptr.activeLinerPath = null;
        ptr.linerBaseArtSnapshot = null;
        ptr.isTrackingLinerPath = false;
      };

      // Directional Gradient Overlay ("渐变叠加") Engine:
      // Renders smooth multi-stop linear or radial gradients oriented directly by the user's stroke vector,
      // composited non-destructively via `globalCompositeOperation = 'source-over'` over pre-stroke art layers
      // with optional French smile-line clipping for ultra-delicate ombré French tips.
      const renderTrackedGradient = (fingerIndex: number) => {
        const ptr = pointerRef.current;
        const n = nailsRef.current[fingerIndex];
        if (!n || !ptr.gradientBaseArtSnapshot) return;

        const aCtx = n.artCanvas.getContext('2d')!;
        // Restore exact pre-stroke art layer so live drag previews update smoothly without over-accumulation
        aCtx.putImageData(ptr.gradientBaseArtSnapshot, 0, 0);

        const startHex = propsRef.current.gradientColorStartHex;
        const endHex = propsRef.current.gradientColorEndHex;
        const style = propsRef.current.gradientStyle;
        const scope = propsRef.current.gradientScope;
        const brushSize = propsRef.current.brushSize;
        const texInt = propsRef.current.textureIntensity;
        const texScale = NAIL_TEX_W / 240;

        const x0 = ptr.gradientStartTexX;
        const y0 = ptr.gradientStartTexY;
        const x1 = ptr.gradientEndTexX;
        const y1 = ptr.gradientEndTexY;
        const dx = x1 - x0;
        const dy = y1 - y0;
        const dist = Math.hypot(dx, dy);
        const peakAlpha = Math.min(0.96, 0.26 + texInt * 0.7);

        aCtx.save();
        aCtx.globalCompositeOperation = 'source-over';

        if (scope === 'french') {
          aCtx.beginPath();
          aCtx.moveTo(0, 0);
          aCtx.lineTo(NAIL_TEX_W, 0);
          aCtx.lineTo(NAIL_TEX_W, NAIL_TEX_H * 0.38);
          aCtx.quadraticCurveTo(NAIL_TEX_W * 0.5, NAIL_TEX_H * 0.49, 0, NAIL_TEX_H * 0.38);
          aCtx.closePath();
          aCtx.clip();
        }

        if (style === 'linear') {
          let gx0 = x0;
          let gy0 = y0;
          let gx1 = x1;
          let gy1 = y1;
          if (dist < 14 * texScale) {
            // Default gentle vertical ombré span before user drags further
            const span = 72 * texScale;
            gx0 = x0;
            gy0 = y0 - span * 0.5;
            gx1 = x0;
            gy1 = y0 + span * 0.5;
          }

          const buildLinearGrad = (targetCtx: CanvasRenderingContext2D) => {
            const grad = targetCtx.createLinearGradient(gx0, gy0, gx1, gy1);
            grad.addColorStop(0, mixHexRgba(startHex, endHex, 0.0, peakAlpha));
            grad.addColorStop(0.26, mixHexRgba(startHex, endHex, 0.25, peakAlpha * 0.96));
            grad.addColorStop(0.5, mixHexRgba(startHex, endHex, 0.5, peakAlpha * 0.92));
            grad.addColorStop(0.74, mixHexRgba(startHex, endHex, 0.75, peakAlpha * 0.88));
            grad.addColorStop(1, mixHexRgba(startHex, endHex, 1.0, peakAlpha * 0.84));
            return grad;
          };

          if (brushSize === 'lg') {
            aCtx.fillStyle = buildLinearGrad(aCtx);
            aCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
          } else {
            // Soft feathered directional ombré band for localized layered transitions (sm / md)
            if (!gradientScratchCanvasRef.current) {
              gradientScratchCanvasRef.current = createOffscreen();
            }
            const scratch = gradientScratchCanvasRef.current;
            const sCtx = scratch.getContext('2d')!;
            sCtx.clearRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
            sCtx.save();
            sCtx.globalCompositeOperation = 'source-over';
            sCtx.fillStyle = buildLinearGrad(sCtx);
            sCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);

            // Soft perpendicular feather mask aligned with the stroke direction
            const vdx = gx1 - gx0;
            const vdy = gy1 - gy0;
            const vLen = Math.max(1, Math.hypot(vdx, vdy));
            const px = -vdy / vLen;
            const py = vdx / vLen;
            const cx = (gx0 + gx1) * 0.5;
            const cy = (gy0 + gy1) * 0.5;
            const halfBand = (brushSize === 'sm' ? 74 : 132) * texScale;

            const maskGrad = sCtx.createLinearGradient(
              cx - px * halfBand,
              cy - py * halfBand,
              cx + px * halfBand,
              cy + py * halfBand
            );
            maskGrad.addColorStop(0, 'rgba(0,0,0,0)');
            maskGrad.addColorStop(0.24, 'rgba(0,0,0,0.88)');
            maskGrad.addColorStop(0.5, 'rgba(0,0,0,1)');
            maskGrad.addColorStop(0.76, 'rgba(0,0,0,0.88)');
            maskGrad.addColorStop(1, 'rgba(0,0,0,0)');
            sCtx.globalCompositeOperation = 'destination-in';
            sCtx.fillStyle = maskGrad;
            sCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
            sCtx.restore();

            aCtx.drawImage(scratch, 0, 0);
          }
        } else {
          // Radial Gradient ("径向渐变"): stroke start is aura core, drag vector controls focal lean & spread radius
          const sizeMult = brushSize === 'sm' ? 0.72 : brushSize === 'lg' ? 1.32 : 1.0;
          const radius = Math.max(58 * texScale, dist * 1.15) * sizeMult;
          const fx = x0 + dx * 0.14;
          const fy = y0 + dy * 0.14;

          const rGrad = aCtx.createRadialGradient(fx, fy, Math.max(2, radius * 0.04), x0, y0, radius);
          rGrad.addColorStop(0, mixHexRgba(startHex, endHex, 0.0, peakAlpha));
          rGrad.addColorStop(0.3, mixHexRgba(startHex, endHex, 0.28, peakAlpha * 0.94));
          rGrad.addColorStop(0.62, mixHexRgba(startHex, endHex, 0.64, peakAlpha * 0.78));
          rGrad.addColorStop(0.84, mixHexRgba(startHex, endHex, 0.88, peakAlpha * 0.42));
          rGrad.addColorStop(1, mixHexRgba(startHex, endHex, 1.0, 0));

          aCtx.fillStyle = rGrad;
          aCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
        }

        aCtx.restore();
        n.cured = false;
      };

      const beginGradientStroke = (
        fingerIndex: number,
        tx: number,
        ty: number,
        wx: number,
        wy: number
      ) => {
        const n = nailsRef.current[fingerIndex];
        if (!n) return;
        const ptr = pointerRef.current;
        pushUndoSnapshot(fingerIndex, '渐变叠加');
        const aCtx = n.artCanvas.getContext('2d')!;
        ptr.gradientBaseArtSnapshot = aCtx.getImageData(0, 0, NAIL_TEX_W, NAIL_TEX_H);
        ptr.gradientStartTexX = tx;
        ptr.gradientStartTexY = ty;
        ptr.gradientEndTexX = tx;
        ptr.gradientEndTexY = ty;
        ptr.gradientStartWorldX = wx;
        ptr.gradientStartWorldY = wy;
        ptr.gradientEndWorldX = wx;
        ptr.gradientEndWorldY = wy;
        ptr.isTrackingGradient = true;
        ptr.activeFinger = fingerIndex;
        ptr.didPaint = true;
        ptr.lastGradientSoundMs = performance.now();
        renderTrackedGradient(fingerIndex);
        salonAudio.playBrushSwish(0.3, false, false);
        triggerHaptic('contact');
      };

      const updateGradientStroke = (
        fingerIndex: number,
        tx: number,
        ty: number,
        wx: number,
        wy: number
      ) => {
        const ptr = pointerRef.current;
        const moveTex = Math.hypot(tx - ptr.gradientEndTexX, ty - ptr.gradientEndTexY);
        ptr.gradientEndTexX = tx;
        ptr.gradientEndTexY = ty;
        ptr.gradientEndWorldX = wx;
        ptr.gradientEndWorldY = wy;
        renderTrackedGradient(fingerIndex);

        const now = performance.now();
        if (moveTex > 8 && now - ptr.lastGradientSoundMs > 120) {
          ptr.lastGradientSoundMs = now;
          const speedNorm = Math.min(1, moveTex / (34 * (NAIL_TEX_W / 240)));
          salonAudio.playBrushSwish(speedNorm * 0.5, false, false);
          triggerHaptic('brush', speedNorm * 0.7);
        }
      };

      const commitGradientStroke = (fingerIndex: number) => {
        const ptr = pointerRef.current;
        if (!ptr.isTrackingGradient) return;
        renderTrackedGradient(fingerIndex);
        const midX = (ptr.gradientStartWorldX + ptr.gradientEndWorldX) * 0.5;
        const midY = (ptr.gradientStartWorldY + ptr.gradientEndWorldY) * 0.5;
        spawnParticles(
          midX,
          midY,
          5,
          [propsRef.current.gradientColorStartHex, propsRef.current.gradientColorEndHex, '#FFFDF7'],
          'dot',
          32
        );
        ptr.gradientBaseArtSnapshot = null;
        ptr.isTrackingGradient = false;
      };

      // Exact CSS-scale-compensated canvas local coordinates (pixel-accurate even mid-300ms CSS transition)
      const getCanvasPointFromClient = (clientX: number, clientY: number) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = viewW / Math.max(1, rect.width);
        const scaleY = viewH / Math.max(1, rect.height);
        return {
          sx: (clientX - rect.left) * scaleX,
          sy: (clientY - rect.top) * scaleY,
        };
      };

      const getCanvasPoint = (e: PointerEvent) => getCanvasPointFromClient(e.clientX, e.clientY);

      const cancelLongPress = () => {
        const lp = longPressRef.current;
        if (lp.timerId !== null) {
          window.clearTimeout(lp.timerId);
          lp.timerId = null;
        }
        if (lp.pending) {
          lp.pending = false;
          lp.pointerId = -1;
          needsRenderRef.current = true;
        }
      };

      const startBlankAreaLongPress = (pointerId: number, sx: number, sy: number) => {
        cancelLongPress();
        const lp = longPressRef.current;
        lp.pending = true;
        lp.pointerId = pointerId;
        lp.sx = sx;
        lp.sy = sy;
        lp.startMs = performance.now();
        needsRenderRef.current = true;

        lp.timerId = window.setTimeout(() => {
          lp.timerId = null;
          if (!lp.pending || lp.pointerId !== pointerId) return;
          if (
            propsRef.current.paused ||
            uvRef.current.active ||
            pinchRef.current.active ||
            activePointersRef.current.size > 1
          ) {
            lp.pending = false;
            lp.pointerId = -1;
            return;
          }

          lp.pending = false;
          lp.pointerId = -1;
          pointerRef.current.longPressTriggered = true;

          const result = performUndo({ silent: false, source: 'gesture' });
          lp.flashActive = true;
          lp.flashStartMs = performance.now();
          lp.flashSx = lp.sx;
          lp.flashSy = lp.sy;
          lp.flashSucceeded = result.undone;
          needsRenderRef.current = true;

          if (result.undone) {
            triggerHaptic('undo');
            const wPt = screenToWorld(lp.sx, lp.sy);
            spawnParticles(wPt.wx, wPt.wy, 1, ['#C7496C'], 'ring', 0);
            spawnParticles(wPt.wx, wPt.wy, 6, ['#FFFDF8', '#F2C0D0', '#E2B870'], 'star', 34);
            propsRef.current.onGestureFeedback?.(
              result.remaining > 0
                ? `长按撤销「${result.label}」· 还可撤销 ${result.remaining} 步`
                : `长按撤销「${result.label}」· 已回到初始状态`
            );
          } else {
            salonAudio.playClick(0.76);
            triggerHaptic('contact');
            propsRef.current.onGestureFeedback?.('暂无可撤销的绘制记录');
          }
        }, lp.delayMs);
      };

      // Roll back an accidental micro-stroke if a second finger touches down within 260ms to start a pinch
      const rollbackAccidentalPrePinchStroke = () => {
        const ptr = pointerRef.current;
        const now = performance.now();
        const isRecent = now - ptr.strokeStartedAtMs < 260;

        if (ptr.isTrackingLinerPath && ptr.activeFinger !== -1 && ptr.linerBaseArtSnapshot) {
          const n = nailsRef.current[ptr.activeFinger];
          if (n) {
            n.artCanvas.getContext('2d')!.putImageData(ptr.linerBaseArtSnapshot, 0, 0);
          }
          if (ptr.undoPushedThisStroke) {
            undoStackRef.current.pop();
            notifyUndoStackChange();
          }
        } else if (ptr.isTrackingGradient && ptr.activeFinger !== -1 && ptr.gradientBaseArtSnapshot) {
          const n = nailsRef.current[ptr.activeFinger];
          if (n) {
            n.artCanvas.getContext('2d')!.putImageData(ptr.gradientBaseArtSnapshot, 0, 0);
          }
          if (ptr.undoPushedThisStroke) {
            undoStackRef.current.pop();
            notifyUndoStackChange();
          }
        } else if (isRecent && ptr.undoPushedThisStroke && ptr.activeFinger !== -1) {
          performUndo({ silent: true, source: 'rollback' });
        }

        ptr.down = false;
        ptr.didPaint = false;
        ptr.switchingFocus = true;
        ptr.isTrackingLinerPath = false;
        ptr.activeLinerPath = null;
        ptr.linerBaseArtSnapshot = null;
        ptr.isTrackingGradient = false;
        ptr.gradientBaseArtSnapshot = null;
        ptr.activeFinger = -1;
        ptr.draggingCharmId = null;
        ptr.draggingCharmFinger = -1;
        ptr.undoPushedThisStroke = false;
      };

      // Pick the best finger to focus when pinching out from Global Full-Hand View
      const findNearestFingerForPinch = (wx: number, wy: number): number => {
        const directHit = hitTestNail(wx, wy, 1.35);
        if (directHit !== -1) return directHit;
        const poseFingers = getPoseFingers(propsRef.current.handPose);
        let bestIdx = 2; // Default to middle finger
        let bestDist = Infinity;
        for (const f of poseFingers) {
          const d = Math.hypot(f.nailCenterX - wx, f.nailCenterY - wy);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = f.index;
          }
        }
        return bestIdx;
      };

      // Shared view-switch dispatcher for two-finger pinch & trackpad pinch gestures
      const triggerPinchViewSwitch = (direction: 'zoom-in' | 'zoom-out', midWx: number, midWy: number): boolean => {
        const focused = propsRef.current.focusedFinger;
        const macroUltra = propsRef.current.macroUltra;
        const poseFingers = getPoseFingers(propsRef.current.handPose);

        if (direction === 'zoom-in') {
          if (focused === null) {
            const targetIdx = findNearestFingerForPinch(midWx, midWy);
            const targetFinger = poseFingers[targetIdx];
            salonAudio.playClick(1.08 + targetIdx * 0.03);
            triggerHaptic('gesture');
            if (targetFinger) {
              spawnParticles(targetFinger.nailCenterX, targetFinger.nailCenterY, 1, ['#D87C97'], 'ring', 0);
            }
            propsRef.current.onFocusFinger(targetIdx);
            propsRef.current.onGestureFeedback?.(
              `双指放大 · 切换至${targetFinger?.name ?? '单指'}微距视图`
            );
            return true;
          }
          if (!macroUltra && propsRef.current.onSetMacroUltra) {
            salonAudio.playClick(1.16);
            triggerHaptic('gesture');
            propsRef.current.onSetMacroUltra(true);
            propsRef.current.onGestureFeedback?.('双指放大 · 切换至 4.7× 超清微距');
            return true;
          }
          return false;
        }

        // direction === 'zoom-out'
        if (focused !== null) {
          salonAudio.playClick(0.95);
          triggerHaptic('gesture');
          if (macroUltra && propsRef.current.onSetMacroUltra) {
            propsRef.current.onSetMacroUltra(false);
          }
          propsRef.current.onFocusFinger(null);
          propsRef.current.onGestureFeedback?.('双指缩小 · 返回全手全局视图');
          return true;
        }
        return false;
      };

      const beginTwoFingerPinch = () => {
        const pts = Array.from(activePointersRef.current.values());
        if (pts.length < 2) return;
        const p1 = pts[0];
        const p2 = pts[1];

        cancelLongPress();
        rollbackAccidentalPrePinchStroke();

        const dist = Math.max(12, Math.hypot(p2.sx - p1.sx, p2.sy - p1.sy));
        const midSx = (p1.sx + p2.sx) * 0.5;
        const midSy = (p1.sy + p2.sy) * 0.5;
        const midWorld = screenToWorld(midSx, midSy);

        const pinch = pinchRef.current;
        pinch.active = true;
        pinch.suppressUntilAllUp = true;
        pinch.startDist = dist;
        pinch.currDist = dist;
        pinch.scale = 1;
        pinch.p1x = p1.sx;
        pinch.p1y = p1.sy;
        pinch.p2x = p2.sx;
        pinch.p2y = p2.sy;
        pinch.midSx = midSx;
        pinch.midSy = midSy;
        pinch.startMidWx = midWorld.wx;
        pinch.startMidWy = midWorld.wy;
        pinch.startCamZoom = camRef.current.zoom;
        pinch.triggered = false;
        pinch.feedbackLabel = propsRef.current.focusedFinger === null ? '双指张开 · 进入微距' : '双指捏合 · 返回全局';

        // Freeze ongoing camera transition so live elastic pinch zoom takes control immediately
        camTransitionRef.current.active = false;
        needsRenderRef.current = true;
      };

      const onPointerDown = (e: PointerEvent) => {
        if (propsRef.current.paused || uvRef.current.active || !firstFrameRenderedRef.current) return;
        needsRenderRef.current = true;
        const { sx, sy } = getCanvasPoint(e);
        const { wx, wy } = screenToWorld(sx, sy);

        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors on synthetic touch cancellations
        }

        const now = performance.now();
        activePointersRef.current.set(e.pointerId, {
          pointerId: e.pointerId,
          pointerType: e.pointerType,
          sx,
          sy,
          downSx: sx,
          downSy: sy,
          downTime: now,
        });

        // Two-finger touch detected -> enter Pinch Gesture mode immediately
        if (activePointersRef.current.size === 2) {
          beginTwoFingerPinch();
          return;
        }
        if (activePointersRef.current.size > 2 || pinchRef.current.suppressUntilAllUp) {
          cancelLongPress();
          return;
        }

        const ptr = pointerRef.current;
        ptr.primaryPointerId = e.pointerId;
        ptr.pointerType = e.pointerType;
        ptr.inside = true;
        ptr.screenX = sx;
        ptr.screenY = sy;
        ptr.prevScreenX = sx;
        ptr.prevScreenY = sy;
        ptr.downScreenX = sx;
        ptr.downScreenY = sy;
        ptr.worldX = wx;
        ptr.worldY = wy;
        ptr.down = true;
        ptr.didPaint = false;
        ptr.switchingFocus = false;
        ptr.isTrackingLinerPath = false;
        ptr.activeLinerPath = null;
        ptr.linerBaseArtSnapshot = null;
        ptr.isTrackingGradient = false;
        ptr.gradientBaseArtSnapshot = null;
        ptr.draggingCharmId = null;
        ptr.strokeStartedAtMs = now;
        ptr.undoPushedThisStroke = false;
        ptr.longPressTriggered = false;
        ptr.airbrushCarry = 0;
        updatePointerPressure(e, true);

        const tool = propsRef.current.activeTool;
        const focused = propsRef.current.focusedFinger;
        const poseFingers = getPoseFingers(propsRef.current.handPose);

        // Hand Care: Cuticle Oil & Exfoliating Scrub apply directly across all 5 nails without hijacking focus
        if (tool === 'oil') {
          if (applyCuticleOilAt(wx, wy)) {
            ptr.didPaint = true;
          } else if (e.button === 0 || e.pointerType !== 'mouse') {
            // Blank studio space -> arm long-press quick undo
            startBlankAreaLongPress(e.pointerId, sx, sy);
          }
          return;
        }
        if (tool === 'exfoliate') {
          if (applyExfoliateScrubAt(wx, wy)) {
            ptr.didPaint = true;
          } else if (e.button === 0 || e.pointerType !== 'mouse') {
            startBlankAreaLongPress(e.pointerId, sx, sy);
          }
          return;
        }

        // Unified Nail-Plate Bounding Box Click-to-Focus Listener (Playing Mode):
        // Strictly resolves clicks inside each nail's tight OBB+contour to its finger index (0..4)
        // and records transient debug visual feedback for coordinate-to-index verification.
        const clickedNailIdx = hitTestNailForFocus(wx, wy);
        const clickedFingerName = clickedNailIdx !== -1 ? poseFingers[clickedNailIdx]?.name ?? '' : '';
        debugClickRef.current = {
          active: true,
          startMs: now,
          durationMs: 1100,
          wx,
          wy,
          hitIndex: clickedNailIdx,
          fingerName: clickedFingerName,
        };
        setDebugClickReadout({
          hitIndex: clickedNailIdx,
          fingerName: clickedFingerName,
          wx: Math.round(wx),
          wy: Math.round(wy),
        });

        // Hand Care: Finger Yoga guided stretching sequence (click highlighted world beacons)
        if (tool === 'yoga') {
          if (focused !== null) {
            propsRef.current.onFocusFinger(null);
            return;
          }
          handleYogaTapAt(wx, wy);
          ptr.switchingFocus = true;
          ptr.didPaint = true;
          return;
        }

        // Hand Care: Cream massage on hand skin (back of hand); if user explicitly clicks a nail plate, focus it!
        if (tool === 'cream') {
          if (clickedNailIdx !== -1 && clickedNailIdx !== focused && e.button !== 2) {
            ptr.switchingFocus = true;
            ptr.activeFinger = -1;
            salonAudio.playClick(1.06 + clickedNailIdx * 0.04);
            const fTarget = poseFingers[clickedNailIdx];
            if (fTarget) {
              spawnParticles(fTarget.nailCenterX, fTarget.nailCenterY, 1, ['#D87C97'], 'ring', 0);
            }
            propsRef.current.onFocusFinger(clickedNailIdx);
            return;
          }
          const appliedCream = applyHandCreamAt(wx, wy, 12);
          if (appliedCream) {
            ptr.didPaint = true;
          } else if (e.button === 0 || e.pointerType !== 'mouse') {
            // Pressed blank studio margin outside the hand -> arm long-press quick undo
            startBlankAreaLongPress(e.pointerId, sx, sy);
          }
          return;
        }

        if (e.button !== 2 && clickedNailIdx !== -1 && clickedNailIdx !== focused) {
          ptr.switchingFocus = true;
          ptr.activeFinger = -1;
          salonAudio.playClick(1.06 + clickedNailIdx * 0.04);
          const fTarget = poseFingers[clickedNailIdx];
          if (fTarget) {
            spawnParticles(fTarget.nailCenterX, fTarget.nailCenterY, 1, ['#D87C97'], 'ring', 0);
          }
          propsRef.current.onFocusFinger(clickedNailIdx);
          return;
        }

        const hitIdx = hitTestNail(wx, wy, 1.04);
        ptr.activeFinger = hitIdx;

        // Right-click on a charm removes it cleanly
        if (e.button === 2 && hitIdx !== -1) {
          const f = poseFingers[hitIdx];
          const local = worldToNailLocal(f, wx, wy);
          const n = nailsRef.current[hitIdx];
          const targetIdx = n.charms.findIndex(
            (ch) => Math.hypot(ch.nx - local.nx, ch.ny - local.ny) < 0.18
          );
          if (targetIdx !== -1) {
            pushUndoSnapshot(hitIdx, '移除饰品');
            n.charms.splice(targetIdx, 1);
            salonAudio.playClick(0.8);
            propsRef.current.onSummariesChange(buildSummaries());
          }
          ptr.down = false;
          return;
        }

        // If zoomed into a finger and user presses down slightly outside its edge to sweep across with a brush/liner,
        // check generous halo (1.28x) around ONLY the focused finger so edge-to-edge liner/polish strokes never break,
        // while pressing clearly on empty background arms Long-Press Undo (and quick tap still zooms back to Full Hand)!
        if (hitIdx === -1) {
          if (focused !== null && tool !== 'charm') {
            const fFocused = poseFingers[focused];
            const nearLocal = worldToNailLocal(fFocused, wx, wy);
            if (Math.abs(nearLocal.nx) <= 0.78 && nearLocal.ny >= -0.9 && nearLocal.ny <= 0.76) {
              ptr.activeFinger = focused;
              const tex = nailLocalToTex(nearLocal.nx, nearLocal.ny);
              ptr.lastTexX = tex.tx;
              ptr.lastTexY = tex.ty;
              ptr.lastMidTexX = tex.tx;
              ptr.lastMidTexY = tex.ty;
              if (tool === 'liner') {
                beginLinerPath(focused, tex.tx, tex.ty);
                ptr.undoPushedThisStroke = true;
              } else if (tool === 'gradient') {
                beginGradientStroke(focused, tex.tx, tex.ty, wx, wy);
                ptr.undoPushedThisStroke = true;
              } else if (tool === 'airbrush') {
                pushUndoSnapshot(focused, '喷笔晕染');
                ptr.undoPushedThisStroke = true;
                sprayAirbrushPuff(focused, tex.tx, tex.ty, 0.85);
                ptr.didPaint = true;
              }
              return;
            }
          }

          // Confirmed blank canvas area (not on any nail or active brush halo) -> arm Long-Press Quick Undo!
          if (e.button === 0 || e.pointerType !== 'mouse') {
            startBlankAreaLongPress(e.pointerId, sx, sy);
          }
          return;
        }

        const f = poseFingers[hitIdx];
        const local = worldToNailLocal(f, wx, wy);

        // Charm placement or repositioning
        if (tool === 'charm') {
          const n = nailsRef.current[hitIdx];
          const existing = n.charms.find(
            (ch) => Math.hypot(ch.nx - local.nx, ch.ny - local.ny) < 0.16
          );
          if (existing) {
            pushUndoSnapshot(hitIdx, '调整饰品');
            ptr.undoPushedThisStroke = true;
            ptr.draggingCharmId = existing.id;
            ptr.draggingCharmFinger = hitIdx;
            salonAudio.playClick(1.1);
            return;
          }

          pushUndoSnapshot(hitIdx, '贴饰点缀');
          ptr.undoPushedThisStroke = true;
          const sizeScale =
            propsRef.current.brushSize === 'sm' ? 0.78 : propsRef.current.brushSize === 'lg' ? 1.24 : 1.0;
          const newCharm: PlacedCharm = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: propsRef.current.activeCharm,
            nx: Math.max(-0.4, Math.min(0.4, local.nx)),
            ny: Math.max(-0.45, Math.min(0.42, local.ny)),
            scale: sizeScale,
            rotation: (Math.random() - 0.5) * 0.25,
          };
          n.charms.push(newCharm);
          n.cured = false;
          ptr.didPaint = true;
          salonAudio.playCharmPlace();
          triggerHaptic('charm');
          spawnParticles(wx, wy, 10, ['#FFFDF5', '#F7C9DA', '#E5B966'], 'star', 45);
          spawnParticles(wx, wy, 1, ['#E5B966'], 'ring', 0);
          propsRef.current.onSummariesChange(buildSummaries());
          return;
        }

        // Start painting / continuous path-tracking stroke immediately on focused finger!
        const tex = nailLocalToTex(local.nx, local.ny);
        ptr.lastTexX = tex.tx;
        ptr.lastTexY = tex.ty;
        ptr.lastMidTexX = tex.tx;
        ptr.lastMidTexY = tex.ty;

        if (focused !== null && hitIdx === focused) {
          if (tool === 'liner') {
            beginLinerPath(hitIdx, tex.tx, tex.ty);
            ptr.undoPushedThisStroke = true;
          } else if (tool === 'gradient') {
            beginGradientStroke(hitIdx, tex.tx, tex.ty, wx, wy);
            ptr.undoPushedThisStroke = true;
          } else {
            pushUndoSnapshot(hitIdx);
            ptr.undoPushedThisStroke = true;
            triggerHaptic('contact');
            paintStrokeSegment(hitIdx, tex.tx, tex.ty, tex.tx + 0.35, tex.ty + 0.35, wx, wy);
            ptr.didPaint = true;
          }
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        const { sx, sy } = getCanvasPoint(e);

        // Update tracked pointer coordinates for multi-touch gestures
        const tracked = activePointersRef.current.get(e.pointerId);
        if (tracked) {
          tracked.sx = sx;
          tracked.sy = sy;
        }

        // Handle active two-finger pinch gesture (live elastic zoom + threshold view switch)
        const pinch = pinchRef.current;
        if (pinch.active && activePointersRef.current.size >= 2) {
          const pts = Array.from(activePointersRef.current.values());
          const p1 = pts[0];
          const p2 = pts[1];
          const currDist = Math.max(12, Math.hypot(p2.sx - p1.sx, p2.sy - p1.sy));
          const scale = currDist / Math.max(12, pinch.startDist);

          pinch.p1x = p1.sx;
          pinch.p1y = p1.sy;
          pinch.p2x = p2.sx;
          pinch.p2y = p2.sy;
          pinch.currDist = currDist;
          pinch.scale = scale;
          pinch.midSx = (p1.sx + p2.sx) * 0.5;
          pinch.midSy = (p1.sy + p2.sy) * 0.5;
          needsRenderRef.current = true;

          if (!pinch.triggered && !propsRef.current.paused && !uvRef.current.active) {
            const focused = propsRef.current.focusedFinger;
            const macroUltra = propsRef.current.macroUltra;

            if (scale >= 1.24) {
              if (focused === null) {
                pinch.triggered = triggerPinchViewSwitch('zoom-in', pinch.startMidWx, pinch.startMidWy);
                if (pinch.triggered) {
                  pinch.active = false;
                  pinch.feedbackLabel = '已切换至微距视图';
                }
              } else if (!macroUltra && scale >= 1.3) {
                pinch.triggered = triggerPinchViewSwitch('zoom-in', pinch.startMidWx, pinch.startMidWy);
                if (pinch.triggered) {
                  pinch.active = false;
                  pinch.feedbackLabel = '已切换至 4.7× 超清微距';
                }
              }
            } else if (scale <= 0.78 && focused !== null) {
              pinch.triggered = triggerPinchViewSwitch('zoom-out', pinch.startMidWx, pinch.startMidWy);
              if (pinch.triggered) {
                pinch.active = false;
                pinch.feedbackLabel = '已返回全局视图';
              }
            } else {
              if (focused === null) {
                pinch.feedbackLabel = scale > 1.04 ? '继续张开 · 进入微距' : '双指张开 · 进入微距';
              } else {
                pinch.feedbackLabel = scale < 0.96 ? '继续捏合 · 返回全局' : !macroUltra && scale > 1.06 ? '继续张开 · 超清微距' : '双指缩放视图';
              }
            }
          }
          return;
        }

        if (pinch.suppressUntilAllUp) return;

        // Cancel pending blank-area long-press if user moves finger beyond 12px tolerance
        const lp = longPressRef.current;
        if (lp.pending && lp.pointerId === e.pointerId) {
          if (Math.hypot(sx - lp.sx, sy - lp.sy) > 12) {
            cancelLongPress();
          }
        }

        const ptr = pointerRef.current;
        // Ignore stray secondary pointer moves when a primary pointer is active
        if (ptr.down && ptr.primaryPointerId !== null && e.pointerId !== ptr.primaryPointerId) {
          return;
        }

        const vx = sx - ptr.screenX;
        const vy = sy - ptr.screenY;
        const moveDist = Math.hypot(vx, vy);
        if (moveDist > 0.01 || !ptr.inside) {
          needsRenderRef.current = true;
        }
        ptr.tiltRad = Math.max(-0.35, Math.min(0.35, ptr.tiltRad * 0.78 + vx * 0.008));
        ptr.prevScreenX = ptr.screenX;
        ptr.prevScreenY = ptr.screenY;
        ptr.screenX = sx;
        ptr.screenY = sy;
        ptr.pointerType = e.pointerType;
        ptr.inside = true;
        updatePointerPressure(e, false);

        const { wx, wy } = screenToWorld(sx, sy);
        ptr.worldX = wx;
        ptr.worldY = wy;

        if (propsRef.current.paused || uvRef.current.active) return;

        ptr.hoverFinger =
          propsRef.current.activeTool === 'oil' || propsRef.current.activeTool === 'exfoliate'
            ? hitTestNail(wx, wy, 1.45)
            : hitTestNailForFocus(wx, wy);

        if (!ptr.down || ptr.switchingFocus || ptr.longPressTriggered) return;

        const tool = propsRef.current.activeTool;
        if (tool === 'cream') {
          if (applyHandCreamAt(wx, wy, moveDist)) {
            cancelLongPress();
            ptr.didPaint = true;
          }
          return;
        }
        if (tool === 'oil') {
          if (applyCuticleOilAt(wx, wy)) {
            cancelLongPress();
            ptr.didPaint = true;
          }
          return;
        }
        if (tool === 'exfoliate') {
          if (applyExfoliateScrubAt(wx, wy)) {
            cancelLongPress();
            ptr.didPaint = true;
          }
          return;
        }

        const poseFingers = getPoseFingers(propsRef.current.handPose);

        // Dragging an existing charm
        if (ptr.draggingCharmId && ptr.draggingCharmFinger !== -1) {
          const f = poseFingers[ptr.draggingCharmFinger];
          const local = worldToNailLocal(f, wx, wy);
          const n = nailsRef.current[ptr.draggingCharmFinger];
          const ch = n.charms.find((c) => c.id === ptr.draggingCharmId);
          if (ch) {
            ch.nx = Math.max(-0.42, Math.min(0.42, local.nx));
            ch.ny = Math.max(-0.46, Math.min(0.44, local.ny));
            ptr.didPaint = true;
          }
          return;
        }

        if (tool === 'charm') return;

        const focused = propsRef.current.focusedFinger;
        const dragDist = Math.hypot(sx - ptr.downScreenX, sy - ptr.downScreenY);

        // Determine target finger:
        // - In focused mode, paint ONLY if pointer initiated on/near the focused finger (never hijack clicks on empty background)
        // - Once painting on the focused finger, allow continuous smooth sweeps across/around the nail contour without cutting off!
        let targetFinger = -1;
        if (tool === 'gradient' && ptr.isTrackingGradient && ptr.activeFinger !== -1) {
          // Keep gradient drag vector locked to the starting nail even when sweeping beyond the plate rim
          targetFinger = ptr.activeFinger;
        } else if (focused !== null) {
          if (ptr.activeFinger === focused) {
            targetFinger = focused;
          } else if (hitTestNail(wx, wy, 1.07) === focused) {
            targetFinger = focused;
          }
        } else {
          targetFinger = hitTestNail(wx, wy, 1.2);
          if (targetFinger === -1 && ptr.didPaint && ptr.activeFinger !== -1) {
            const activeLocal = worldToNailLocal(poseFingers[ptr.activeFinger], wx, wy);
            if (Math.abs(activeLocal.nx) <= 0.85 && activeLocal.ny >= -0.95 && activeLocal.ny <= 0.8) {
              targetFinger = ptr.activeFinger;
            }
          }
        }

        if (targetFinger === -1) return;

        // In Full Hand view, require > 9px drag before painting so clean taps smoothly glide focus into the finger!
        if (focused === null && !ptr.didPaint && dragDist < 9) {
          return;
        }

        cancelLongPress();

        // Directional Gradient Overlay ("渐变叠加") branch:
        // Continuously updates the live linear/radial gradient from the drag direction until pointerup.
        if (tool === 'gradient') {
          const fTarget = poseFingers[targetFinger];
          const gLocal = worldToNailLocal(fTarget, wx, wy);
          const gTex = nailLocalToTex(gLocal.nx, gLocal.ny);
          if (!ptr.isTrackingGradient || ptr.activeFinger !== targetFinger) {
            const startWorld = screenToWorld(ptr.downScreenX, ptr.downScreenY);
            const startLocal = worldToNailLocal(fTarget, startWorld.wx, startWorld.wy);
            const startTex = nailLocalToTex(startLocal.nx, startLocal.ny);
            beginGradientStroke(targetFinger, startTex.tx, startTex.ty, startWorld.wx, startWorld.wy);
            ptr.undoPushedThisStroke = true;
          }
          updateGradientStroke(targetFinger, gTex.tx, gTex.ty, wx, wy);
          ptr.lastTexX = gTex.tx;
          ptr.lastTexY = gTex.ty;
          ptr.didPaint = true;
          return;
        }

        // Continuous Path Tracking + Linear Interpolation (LERP) branch for 彩绘 (liner):
        // Batches coalesced high-frequency samples, linearly interpolates intermediate points across fast jumps,
        // and renders the entire smoothed curve once per pointermove until pointerup.
        if (tool === 'liner') {
          const fTarget = poseFingers[targetFinger];
          const samples = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
          const eventsToProcess = samples.length > 0 ? samples : [e];

          if (!ptr.isTrackingLinerPath || ptr.activeFinger !== targetFinger) {
            const firstPt = getCanvasPoint(eventsToProcess[0]);
            const firstWorld = screenToWorld(firstPt.sx, firstPt.sy);
            const localStart = worldToNailLocal(fTarget, firstWorld.wx, firstWorld.wy);
            const texStart = nailLocalToTex(localStart.nx, localStart.ny);
            beginLinerPath(targetFinger, texStart.tx, texStart.ty);
            ptr.undoPushedThisStroke = true;
          }

          let appendedAny = false;
          let maxSegDist = 0;
          for (const sample of eventsToProcess) {
            const pt = getCanvasPoint(sample);
            const sw = screenToWorld(pt.sx, pt.sy);
            const sLocal = worldToNailLocal(fTarget, sw.wx, sw.wy);
            const sTex = nailLocalToTex(sLocal.nx, sLocal.ny);
            const segDist = appendLinerPoint(targetFinger, sTex.tx, sTex.ty, false);
            if (segDist > 0) {
              appendedAny = true;
              if (segDist > maxSegDist) maxSegDist = segDist;
            }
            ptr.lastTexX = sTex.tx;
            ptr.lastTexY = sTex.ty;
          }

          if (appendedAny) {
            renderTrackedLinerPath(targetFinger);
            const speedNorm = Math.min(1, maxSegDist / (28 * (NAIL_TEX_W / 240)));
            salonAudio.playBrushSwish(speedNorm * 0.55, false, false);
            triggerHaptic('brush', speedNorm * 0.65);
          }
          ptr.didPaint = true;
          return;
        }

        if (ptr.activeFinger !== targetFinger || !ptr.didPaint) {
          pushUndoSnapshot(targetFinger);
          ptr.undoPushedThisStroke = true;
          triggerHaptic('contact');
          ptr.activeFinger = targetFinger;
          const localStart = worldToNailLocal(poseFingers[targetFinger], wx, wy);
          const texStart = nailLocalToTex(localStart.nx, localStart.ny);
          ptr.lastTexX = texStart.tx;
          ptr.lastTexY = texStart.ty;
          ptr.lastMidTexX = texStart.tx;
          ptr.lastMidTexY = texStart.ty;
        }

        const local = worldToNailLocal(poseFingers[targetFinger], wx, wy);
        const tex = nailLocalToTex(local.nx, local.ny);
        paintStrokeSegment(targetFinger, ptr.lastTexX, ptr.lastTexY, tex.tx, tex.ty, wx, wy);
        ptr.lastTexX = tex.tx;
        ptr.lastTexY = tex.ty;
        ptr.didPaint = true;
      };

      const onPointerUp = (e: PointerEvent) => {
        const ptr = pointerRef.current;
        if (canvas.hasPointerCapture(e.pointerId)) {
          try {
            canvas.releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }

        activePointersRef.current.delete(e.pointerId);
        if (longPressRef.current.pointerId === e.pointerId) {
          cancelLongPress();
        }

        // Complete or settle active two-finger pinch gesture
        const pinch = pinchRef.current;
        if (pinch.active || pinch.suppressUntilAllUp) {
          if (pinch.active && activePointersRef.current.size < 2) {
            // Check gentle release-threshold fallback if user made a deliberate but slightly shorter pinch
            if (!pinch.triggered && !propsRef.current.paused && !uvRef.current.active) {
              if (pinch.scale >= 1.15 && propsRef.current.focusedFinger === null) {
                triggerPinchViewSwitch('zoom-in', pinch.startMidWx, pinch.startMidWy);
              } else if (pinch.scale <= 0.85 && propsRef.current.focusedFinger !== null) {
                triggerPinchViewSwitch('zoom-out', pinch.startMidWx, pinch.startMidWy);
              }
            }
            pinch.active = false;
            // Force camera to smoothly spring to final target via 300ms Bézier Ease-Out
            camTransitionRef.current.toZoom = -1;
            needsRenderRef.current = true;
          }
          if (activePointersRef.current.size === 0) {
            pinch.suppressUntilAllUp = false;
            pinch.triggered = false;
            ptr.down = false;
            ptr.primaryPointerId = null;
            if (e.pointerType === 'touch') {
              ptr.inside = false;
              ptr.hoverFinger = -1;
            }
            needsRenderRef.current = true;
          }
          return;
        }

        const dragDist = Math.hypot(ptr.screenX - ptr.downScreenX, ptr.screenY - ptr.downScreenY);
        const isCareTool = propsRef.current.activeTool === 'cream' || propsRef.current.activeTool === 'oil';

        // Commit & cache any active independent 彩绘 (liner) path or directional 渐变叠加 stroke cleanly on release
        if (ptr.isTrackingLinerPath && ptr.activeFinger !== -1) {
          commitLinerPath(ptr.activeFinger);
        }
        if (ptr.isTrackingGradient && ptr.activeFinger !== -1) {
          commitGradientStroke(ptr.activeFinger);
        }

        if (!isCareTool && !ptr.switchingFocus && !ptr.longPressTriggered && ptr.didPaint && ptr.activeFinger !== -1) {
          refreshNailStats(ptr.activeFinger, true);
          if (onboardingRef.current.stage === 'brush') {
            advanceOnboardingToSwitch(ptr.activeFinger);
          }
        } else if (
          !isCareTool &&
          !ptr.switchingFocus &&
          !ptr.longPressTriggered &&
          !ptr.didPaint &&
          dragDist < 9 &&
          !propsRef.current.paused &&
          !uvRef.current.active
        ) {
          const hit = hitTestNail(ptr.worldX, ptr.worldY, 1.04);
          if (propsRef.current.focusedFinger === null && hit !== -1) {
            // Tap on a finger in Full Hand View -> smoothly glide camera into that finger!
            salonAudio.playClick(1.06 + hit * 0.04);
            propsRef.current.onFocusFinger(hit);
          } else if (propsRef.current.focusedFinger !== null && hit === -1) {
            // Clean tap on empty studio background while zoomed in -> smoothly glide back out to Full Hand View!
            salonAudio.playClick(0.95);
            propsRef.current.onFocusFinger(null);
          }
        }

        ptr.down = false;
        ptr.primaryPointerId = null;
        ptr.didPaint = false;
        ptr.switchingFocus = false;
        ptr.longPressTriggered = false;
        ptr.undoPushedThisStroke = false;
        ptr.isTrackingLinerPath = false;
        ptr.activeLinerPath = null;
        ptr.linerBaseArtSnapshot = null;
        ptr.isTrackingGradient = false;
        ptr.gradientBaseArtSnapshot = null;
        ptr.activeFinger = -1;
        ptr.draggingCharmId = null;
        ptr.draggingCharmFinger = -1;
        if (e.pointerType === 'touch') {
          ptr.inside = false;
          ptr.hoverFinger = -1;
        }
        needsRenderRef.current = true;
      };

      const onPointerLeave = () => {
        if (activePointersRef.current.size === 0) {
          pointerRef.current.inside = false;
          pointerRef.current.hoverFinger = -1;
          needsRenderRef.current = true;
        }
      };

      // Trackpad pinch-to-zoom support (browsers emit ctrl+wheel for two-finger trackpad pinch)
      const onWheel = (e: WheelEvent) => {
        if (!e.ctrlKey) return;
        if (propsRef.current.paused || uvRef.current.active || !firstFrameRenderedRef.current) return;
        e.preventDefault();

        const now = performance.now();
        const tp = trackpadPinchRef.current;
        if (now < tp.cooldownUntilMs) return;
        if (now - tp.lastEventMs > 240) {
          tp.accum = 0;
        }
        tp.lastEventMs = now;
        tp.accum += e.deltaY;

        if (Math.abs(tp.accum) >= 34) {
          const { sx, sy } = getCanvasPointFromClient(e.clientX, e.clientY);
          const { wx, wy } = screenToWorld(sx, sy);
          const dir = tp.accum < 0 ? 'zoom-in' : 'zoom-out';
          tp.accum = 0;
          tp.cooldownUntilMs = now + 420;
          triggerPinchViewSwitch(dir, wx, wy);
        }
      };

      const onContextMenu = (e: MouseEvent) => {
        e.preventDefault();
      };

      // Self-contained Ctrl+Z / Cmd+Z multi-step undo shortcut directly inside SalonCanvas:
      // Pops stacked per-stroke canvas bitmap snapshots in LIFO order, supporting both rapid repeated
      // presses and throttled continuous key-hold multi-step undo.
      const onKeyDown = (e: KeyboardEvent) => {
        if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
        if (e.key.toLowerCase() !== 'z') return;
        if (propsRef.current.paused || uvRef.current.active || !firstFrameRenderedRef.current) return;

        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }

        e.preventDefault();

        const now = performance.now();
        if (e.repeat && now - lastKeyUndoMsRef.current < 110) {
          return;
        }
        lastKeyUndoMsRef.current = now;

        // Safely release any active stroke state before popping the pre-stroke bitmap frame
        const ptr = pointerRef.current;
        if (ptr.down) {
          cancelLongPress();
          ptr.down = false;
          ptr.didPaint = false;
          ptr.isTrackingLinerPath = false;
          ptr.activeLinerPath = null;
          ptr.linerBaseArtSnapshot = null;
          ptr.isTrackingGradient = false;
          ptr.gradientBaseArtSnapshot = null;
          ptr.activeFinger = -1;
          ptr.draggingCharmId = null;
          ptr.draggingCharmFinger = -1;
          ptr.undoPushedThisStroke = false;
        }

        performUndo({ silent: false, source: 'keyboard' });
      };

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerUp);
      canvas.addEventListener('pointerleave', onPointerLeave);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('contextmenu', onContextMenu);
      window.addEventListener('keydown', onKeyDown);

      // Animation loop
      let rafId = 0;
      let lastTs = performance.now();

      // Parametric Cubic Bézier Ease-Out curve — cubic-bezier(0.16, 1, 0.3, 1) —
      // drives silky 300ms requestAnimationFrame pan & exponential zoom transitions between Full Hand & Single Finger views.
      const easeOutBezier = createCubicBezierEaseOut(0.16, 1, 0.3, 1);

      const frame = (now: number) => {
        const rawDt = (now - lastTs) / 1000;
        lastTs = now;
        const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
        const timeSec = now / 1000;

        // 1. Update deterministic 300ms eased viewport camera target
        // Full Hand View uses HUD-safe vertical framing so fingertips & wrist bracelets sit cleanly between top and bottom bars.
        const focused = propsRef.current.focusedFinger;
        const poseFingers = getPoseFingers(propsRef.current.handPose);
        const fullHandCam = computeFullHandCamera(propsRef.current.handPose);
        let targetX = fullHandCam.x;
        let targetY = fullHandCam.y;
        let targetZoom = fullHandCam.zoom;
        let targetRot = fullHandCam.rot;
        let targetAnchorY = fullHandCam.anchorY;

        if (focused !== null && poseFingers[focused]) {
          const f = poseFingers[focused];
          targetX = f.nailCenterX;
          targetY = f.nailCenterY;
          targetZoom = propsRef.current.macroUltra ? 4.65 : 3.15;
          targetRot = -f.angleRad;
          targetAnchorY = 0.44;
        }

        // Gently absorb/dissolve cream emulsion trails ONLY when active cream smudges exist
        let creamFading = false;
        if (creamCanvasRef.current && creamFadeRemainingRef.current > 0) {
          creamFadeRemainingRef.current = Math.max(0, creamFadeRemainingRef.current - dt);
          const cCtx = creamCanvasRef.current.getContext('2d')!;
          if (creamFadeRemainingRef.current <= 0) {
            cCtx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
          } else {
            cCtx.save();
            cCtx.globalCompositeOperation = 'destination-out';
            cCtx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.18, dt * 1.45)})`;
            cCtx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
            cCtx.restore();
          }
          creamFading = true;
        }

        const cam = camRef.current;
        const anim = camTransitionRef.current;
        const pinchLive = pinchRef.current;

        let camMoving = false;
        if (pinchLive.active) {
          // Live elastic zoom preview under the user's two fingers while pinching
          const minElasticZoom = fullHandCam.zoom * 0.84;
          const maxElasticZoom = 5.15;
          const desiredElasticZoom = Math.min(
            maxElasticZoom,
            Math.max(minElasticZoom, pinchLive.startCamZoom * Math.pow(pinchLive.scale, 0.72))
          );
          cam.zoom += (desiredElasticZoom - cam.zoom) * Math.min(1, dt * 22);
          camMoving = true;
        } else {
          // Detect whenever the camera target changes (e.g., setFocusedFinger, macro toggle, or hand pose switch)
          // and launch a crisp, deterministic 300ms viewport pan/zoom/rotation glide from the current live pose!
          const targetChanged =
            Math.abs(anim.toX - targetX) > 0.01 ||
            Math.abs(anim.toY - targetY) > 0.01 ||
            Math.abs(anim.toZoom - targetZoom) > 0.0005 ||
            Math.abs(anim.toAnchorY - targetAnchorY) > 0.0005 ||
            Math.abs(Math.atan2(Math.sin(targetRot - anim.toRot), Math.cos(targetRot - anim.toRot))) > 0.0005;

          if (targetChanged) {
            let rotDelta = targetRot - cam.rot;
            while (rotDelta > Math.PI) rotDelta -= Math.PI * 2;
            while (rotDelta < -Math.PI) rotDelta += Math.PI * 2;
            anim.active = true;
            anim.startMs = now;
            anim.durationMs = 300;
            anim.fromX = cam.x;
            anim.fromY = cam.y;
            anim.fromZoom = cam.zoom;
            anim.fromRot = cam.rot;
            anim.fromAnchorY = cam.anchorY;
            anim.toX = targetX;
            anim.toY = targetY;
            anim.toZoom = targetZoom;
            anim.toRot = cam.rot + rotDelta;
            anim.toAnchorY = targetAnchorY;
            needsRenderRef.current = true;
          }

          if (anim.active) {
            const rawT = Math.min(1, Math.max(0, (now - anim.startMs) / anim.durationMs));
            const eased = easeOutBezier(rawT);
            cam.x = anim.fromX + (anim.toX - anim.fromX) * eased;
            cam.y = anim.fromY + (anim.toY - anim.fromY) * eased;
            // Geometric zoom interpolation paired with Cubic Bézier Ease-Out delivers perceptually constant deceleration across 4x zoom spans
            cam.zoom =
              anim.fromZoom > 0 && anim.toZoom > 0
                ? anim.fromZoom * Math.pow(anim.toZoom / anim.fromZoom, eased)
                : anim.fromZoom + (anim.toZoom - anim.fromZoom) * eased;
            cam.rot = anim.fromRot + (anim.toRot - anim.fromRot) * eased;
            cam.anchorY = anim.fromAnchorY + (anim.toAnchorY - anim.fromAnchorY) * eased;

            if (rawT >= 1) {
              cam.x = anim.toX;
              cam.y = anim.toY;
              cam.zoom = anim.toZoom;
              cam.rot = targetRot;
              cam.anchorY = anim.toAnchorY;
              anim.toRot = targetRot;
              anim.active = false;
              needsRenderRef.current = true;
            } else {
              camMoving = true;
            }
          }
        }

        // Keep live pointer world coords synced ONLY while the camera is actually moving
        const ptrLive = pointerRef.current;
        if (camMoving && ptrLive.inside) {
          const liveWorld = screenToWorld(ptrLive.screenX, ptrLive.screenY);
          ptrLive.worldX = liveWorld.wx;
          ptrLive.worldY = liveWorld.wy;
          if (!ptrLive.down && !propsRef.current.paused && !uvRef.current.active) {
            ptrLive.hoverFinger =
              propsRef.current.activeTool === 'oil'
                ? hitTestNail(liveWorld.wx, liveWorld.wy, 1.45)
                : hitTestNailForFocus(liveWorld.wx, liveWorld.wy);
          }
        }

        // Continuous pneumatic hold-to-spray mist buildup when trigger is held on a nail
        let airbrushSprayingActive = false;
        if (
          propsRef.current.activeTool === 'airbrush' &&
          ptrLive.down &&
          ptrLive.didPaint &&
          ptrLive.activeFinger !== -1 &&
          !propsRef.current.paused &&
          !uvRef.current.active &&
          !pinchLive.active &&
          !ptrLive.switchingFocus &&
          !ptrLive.longPressTriggered
        ) {
          airbrushSprayingActive = true;
          ptrLive.airbrushCarry += dt * 18;
          if (ptrLive.airbrushCarry >= 1) {
            const puffs = Math.min(2, Math.floor(ptrLive.airbrushCarry));
            ptrLive.airbrushCarry -= puffs;
            const dyn = getAirbrushDynamics();
            for (let p = 0; p < puffs; p++) {
              const jitterR = dyn.spreadRadTex * 0.06;
              const jx = ptrLive.lastTexX + (Math.random() - 0.5) * jitterR;
              const jy = ptrLive.lastTexY + (Math.random() - 0.5) * jitterR;
              sprayAirbrushPuff(ptrLive.activeFinger, jx, jy, 0.52);
            }
            const mistIntensity = Math.min(
              1,
              (0.24 + dyn.density * 0.76) * (dyn.pressureActive ? 0.35 + dyn.pNorm * 0.65 : 1)
            );
            salonAudio.playAirbrushMist(mistIntensity);
            if (Math.random() < 0.25) {
              spawnParticles(
                ptrLive.worldX,
                ptrLive.worldY,
                1,
                [propsRef.current.activeColorHex, '#FFFFFF'],
                'dot',
                18 + dyn.spread * 20
              );
            }
          }
        }

        // 1.5 Fixed Nail-Space Studio Light (`fixedLightSource` cache):
        // Completely stationary — never follows mouse movement, never reacts to brushing,
        // and remains 100% locked in nail-plate space even during 300ms viewport pan/zoom transitions!
        if (fixedLightSourceRef.current.pose !== propsRef.current.handPose) {
          fixedLightSourceRef.current = fixedLightSourceCacheRef.current[propsRef.current.handPose];
        }

        // 2. Update UV curing sweep, beam-following streaming particles ("流光粒子"), and edge-to-center converging motes
        const uv = uvRef.current;
        const uvFocusX = viewW * 0.5;
        const uvFocusY = viewH * cam.anchorY;
        const uvMaxR = Math.hypot(Math.max(uvFocusX, viewW - uvFocusX), Math.max(uvFocusY, viewH - uvFocusY));
        const uvT = uv.active ? Math.min(1, uv.elapsed / uv.duration) : 0;
        const uvSweepSmooth = 0.5 - 0.5 * Math.cos(Math.PI * uvT);
        const uvSweepY = viewH * (0.1 + 0.72 * uvSweepSmooth);
        const uvBeamVelY = ((viewH * 0.72 * Math.PI) / (2 * uv.duration)) * Math.sin(Math.PI * uvT);

        if (uv.active) {
          uv.elapsed += dt;

          // Opening ceremony ring of edge-to-center converging light motes right when UV lamp activates
          if (uv.seedPending) {
            uv.seedPending = false;
            const initialCount = 18;
            for (let k = 0; k < initialCount; k++) {
              const ang = (k / initialCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
              const startR = uvMaxR * (0.72 + Math.random() * 0.26);
              const sx = uvFocusX + Math.cos(ang) * startR;
              const sy = uvFocusY + Math.sin(ang) * startR;
              const inwardSpeed = (startR / Math.max(0.75, uv.duration * 0.85)) * (0.55 + Math.random() * 0.35);
              const swirl = (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 22);
              const vx = -Math.cos(ang) * inwardSpeed - Math.sin(ang) * swirl;
              const vy = -Math.sin(ang) * inwardSpeed + Math.cos(ang) * swirl;
              spawnUvStreamParticle('converge', sx, sy, vx, vy, 2.2 + Math.random() * 2.6, 0.72 + Math.random() * 0.45);
            }
          }

          // Continuous beam-following shimmer particles riding along the moving UV light wave
          const archStrength = Math.sin(uvT * Math.PI);
          uv.beamSpawnCarry += dt * (28 + 38 * archStrength);
          while (uv.beamSpawnCarry >= 1) {
            uv.beamSpawnCarry -= 1;
            // Bias horizontally toward the illuminated hand/nail center while softly reaching across viewport
            const spreadBias = (Math.random() + Math.random()) * 0.5;
            const px = viewW * (0.08 + spreadBias * 0.84);
            const py = uvSweepY + (Math.random() - 0.5) * 26;
            const pvx = (Math.random() - 0.5) * 46;
            const pvy = uvBeamVelY * (0.42 + Math.random() * 0.48) + (Math.random() - 0.5) * 28;
            spawnUvStreamParticle('beam', px, py, pvx, pvy, 1.8 + Math.random() * 3.0, 0.42 + Math.random() * 0.42);
          }

          // Continuous edge-to-center converging motes sweeping inward with the radial filter
          if (uvT < 0.82) {
            uv.convergeSpawnCarry += dt * (18 + 24 * archStrength);
            while (uv.convergeSpawnCarry >= 1) {
              uv.convergeSpawnCarry -= 1;
              const ang = Math.random() * Math.PI * 2;
              const waveR = uvMaxR * (0.98 - 0.55 * easeOutBezier(Math.min(1, uvT * 1.15)));
              const startR = Math.max(90, waveR * (0.85 + Math.random() * 0.28));
              const sx = uvFocusX + Math.cos(ang) * startR;
              const sy = uvFocusY + Math.sin(ang) * startR;
              const speed = (140 + startR * 0.65) * (0.65 + Math.random() * 0.45);
              const swirl = (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 20);
              const vx = -Math.cos(ang) * speed - Math.sin(ang) * swirl;
              const vy = -Math.sin(ang) * speed + Math.cos(ang) * swirl;
              spawnUvStreamParticle('converge', sx, sy, vx, vy, 1.9 + Math.random() * 2.5, 0.55 + Math.random() * 0.45);
            }
          }

          if (Math.random() < 0.55) {
            const fIdx = focused !== null ? focused : Math.floor(Math.random() * 5);
            const f = poseFingers[fIdx];
            spawnParticles(
              f.nailCenterX + (Math.random() - 0.5) * 40,
              f.nailCenterY + (Math.random() - 0.5) * 40,
              1,
              ['#F3DEFF', '#FFFFFF', '#E2C9FF', '#FFEBF5'],
              'star',
              28
            );
          }

          if (uv.elapsed >= uv.duration) {
            uv.active = false;
            propsRef.current.onUvStateChange(false);

            // Activate Nail-Edge Brightening on every nail that has exfoliating scrub cream applied!
            const curCare = handCareRef.current;
            const newlyBrightenedIndices: number[] = [];
            for (let i = 0; i < 5; i++) {
              if (curCare.exfoliatedNails[i] && !curCare.brightenedNails[i]) {
                newlyBrightenedIndices.push(i);
              }
            }
            if (newlyBrightenedIndices.length > 0) {
              const nextBrightened = [...curCare.brightenedNails];
              for (const i of newlyBrightenedIndices) {
                nextBrightened[i] = true;
              }
              const nextCompleted =
                curCare.creamProgress >= 100 &&
                curCare.cuticleOiled.every(Boolean) &&
                nextBrightened.every(Boolean);
              const nextCare: HandCareState = {
                creamProgress: curCare.creamProgress,
                cuticleOiled: curCare.cuticleOiled,
                exfoliatedNails: curCare.exfoliatedNails,
                brightenedNails: nextBrightened,
                yogaStep: curCare.yogaStep,
                yogaCompleted: curCare.yogaCompleted,
                completed: nextCompleted,
              };
              handCareRef.current = nextCare;
              needsRenderRef.current = true;
              propsRef.current.onHandCareChange(nextCare);

              for (const idx of newlyBrightenedIndices) {
                const fBright = poseFingers[idx];
                if (fBright) {
                  spawnParticles(
                    fBright.nailCenterX,
                    fBright.nailCenterY - 8,
                    14,
                    ['#FFFFFF', '#E6F5FF', '#FFF3FA', '#DDF7F3'],
                    'star',
                    58
                  );
                  spawnParticles(fBright.nailCenterX, fBright.nailCenterY - 4, 1, ['#CBE9FF'], 'ring', 0);
                }
              }
            }

            // Completion shimmer burst across cured nails + subtle golden-pearlescent halo release
            const burstTargets = focused !== null ? [focused] : [0, 1, 2, 3, 4];
            for (const i of burstTargets) {
              const f = poseFingers[i];
              spawnParticles(f.nailCenterX, f.nailCenterY, 10, ['#FFFFFF', '#FCE3EC', '#F2D08B'], 'star', 52);
            }
            for (let k = 0; k < 14; k++) {
              const ang = (k / 14) * Math.PI * 2 + Math.random() * 0.25;
              const rad = 24 + Math.random() * 36;
              const outSpd = 68 + Math.random() * 84;
              spawnUvStreamParticle(
                'beam',
                uvFocusX + Math.cos(ang) * rad,
                uvFocusY + Math.sin(ang) * rad,
                Math.cos(ang) * outSpd,
                Math.sin(ang) * outSpd - 18,
                2.4 + Math.random() * 2.4,
                0.38 + Math.random() * 0.28
              );
            }
          }
        }

        // 3. Update world-space pooled particles
        const pool = particlesRef.current;
        let hasActiveParticles = false;
        for (let i = 0; i < pool.length; i++) {
          const p = pool[i];
          if (!p.active) continue;
          hasActiveParticles = true;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
        }

        // 3.2 Update screen-space UV "流光粒子" (Streaming Light Particles) with beam-follow & radial convergence physics
        const uvPool = uvStreamParticlesRef.current;
        let hasActiveUvStreamParticles = false;
        for (let i = 0; i < uvPool.length; i++) {
          const p = uvPool[i];
          if (!p.active) continue;
          hasActiveUvStreamParticles = true;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            continue;
          }
          p.prevX = p.x;
          p.prevY = p.y;

          if (p.mode === 'converge') {
            const dx = uvFocusX - p.x;
            const dy = uvFocusY - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 22) {
              // Dissolve softly once converged at focal center
              p.life = Math.max(p.life, p.maxLife * 0.88);
              p.vx *= 0.82;
              p.vy *= 0.82;
            } else {
              const invD = 1 / dist;
              const pullAccel = 260;
              p.vx += dx * invD * pullAccel * dt;
              p.vy += dy * invD * pullAccel * dt;
              p.vx *= 0.965;
              p.vy *= 0.965;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
          } else {
            // 'beam': silky ribbon drift that gently trails the moving UV curing wave
            const sway = Math.sin(timeSec * 5.2 + p.phase) * 24;
            p.x += (p.vx + sway) * dt;
            p.y += p.vy * dt;
            p.vx *= 0.955;
            p.vy *= 0.96;
          }
        }

        // 3.5 Update brief focus-switch click ripple timer
        const ripple = focusRippleRef.current;
        let rippleActive = false;
        let rippleRawT = 1;
        if (ripple.active) {
          rippleRawT = Math.min(1, Math.max(0, (now - ripple.startMs) / ripple.durationMs));
          if (rippleRawT >= 1) {
            ripple.active = false;
            needsRenderRef.current = true;
          } else {
            rippleActive = true;
          }
        }

        // 3.6 Update transient Bounding-Box click debug visual feedback timer
        const dbgClick = debugClickRef.current;
        let dbgClickActive = false;
        let dbgClickRawT = 1;
        if (dbgClick.active) {
          dbgClickRawT = Math.min(1, Math.max(0, (now - dbgClick.startMs) / dbgClick.durationMs));
          if (dbgClickRawT >= 1) {
            dbgClick.active = false;
            needsRenderRef.current = true;
          } else {
            dbgClickActive = true;
          }
        }

        // 3.7 Update Touch Gesture visual timers (blank-area long-press ring & post-undo confirmation flash)
        const lpState = longPressRef.current;
        const lpElapsed = lpState.pending ? Math.max(0, now - lpState.startMs) : 0;
        const lpVisualProgress =
          lpState.pending && lpElapsed >= lpState.revealAfterMs
            ? Math.min(1, (lpElapsed - lpState.revealAfterMs) / Math.max(1, lpState.delayMs - lpState.revealAfterMs))
            : 0;
        let lpFlashActive = false;
        let lpFlashT = 1;
        if (lpState.flashActive) {
          lpFlashT = Math.min(1, Math.max(0, (now - lpState.flashStartMs) / lpState.flashDurationMs));
          if (lpFlashT >= 1) {
            lpState.flashActive = false;
            needsRenderRef.current = true;
          } else {
            lpFlashActive = true;
          }
        }
        const gestureOverlayActive = pinchLive.active || lpState.pending || lpFlashActive;

        // 3.8 Update First-Time Onboarding Pulsing Guide lifecycle
        const ob = onboardingRef.current;
        if (ob.stage === 'complete' && now - ob.stageStartMs >= 1450) {
          ob.stage = 'done';
          setOnboardingStage('done');
          needsRenderRef.current = true;
        }
        const guideActive =
          firstFrameRenderedRef.current &&
          !propsRef.current.paused &&
          !uv.active &&
          (ob.stage === 'brush' || ob.stage === 'switch' || ob.stage === 'complete');

        const weatherAnimActive =
          firstFrameRenderedRef.current &&
          !propsRef.current.paused &&
          !uv.active &&
          !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

        const ysLive = yogaStretchRef.current;
        if (ysLive.active && now - ysLive.startMs >= ysLive.durationMs) {
          ysLive.active = false;
          needsRenderRef.current = true;
        }
        const yogaOrPoseAnimActive =
          firstFrameRenderedRef.current &&
          !propsRef.current.paused &&
          !uv.active &&
          (propsRef.current.activeTool === 'yoga' ||
            ysLive.active ||
            ((propsRef.current.handPose === 'lotus' || propsRef.current.handPose === 'swan') &&
              focused === null));

        // IDLE GATE: When there is no user interaction, camera motion, focus ripple, gesture overlay, debug flash, UV curing, particles, cream fade, active onboarding pulse, yoga guide, or live weather ambiance,
        // stop ALL canvas redraws completely!
        if (
          !needsRenderRef.current &&
          !camMoving &&
          !rippleActive &&
          !gestureOverlayActive &&
          !dbgClickActive &&
          !uv.active &&
          !hasActiveParticles &&
          !hasActiveUvStreamParticles &&
          !creamFading &&
          !guideActive &&
          !weatherAnimActive &&
          !airbrushSprayingActive &&
          !yogaOrPoseAnimActive
        ) {
          rafId = requestAnimationFrame(frame);
          return;
        }
        needsRenderRef.current = false;

        // 4. Render Canvas
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#F5EFE9';
        ctx.fillRect(0, 0, viewW, viewH);

        // Apply camera transform (full-bleed cover in Full Hand view so studio photo fills viewport cleanly)
        const baseScale = Math.max(viewW / WORLD_WIDTH, viewH / WORLD_HEIGHT);
        const totalScale = baseScale * cam.zoom;
        const screenAnchorX = viewW * 0.5;
        const screenAnchorY = viewH * cam.anchorY;

        ctx.save();
        ctx.translate(screenAnchorX, screenAnchorY);
        ctx.scale(totalScale, totalScale);
        ctx.rotate(cam.rot);
        ctx.translate(-cam.x, -cam.y);

        const macroDetail = Math.max(0, Math.min(1, (cam.zoom - 1.45) / 1.9));
        const renderedFullScene = renderWorldScene(
          ctx,
          timeSec,
          !uv.active && !propsRef.current.paused,
          macroDetail
        );

        // Render world-space particles
        for (let i = 0; i < pool.length; i++) {
          const p = pool[i];
          if (!p.active) continue;
          const progress = p.life / p.maxLife;
          const alpha = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.translate(p.x, p.y);
          if (p.kind === 'ring') {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2 / cam.zoom;
            ctx.beginPath();
            ctx.arc(0, 0, p.size + progress * 38, 0, Math.PI * 2);
            ctx.stroke();
          } else if (p.kind === 'star') {
            const s = (p.size * (1 - progress * 0.35)) / Math.sqrt(cam.zoom);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            for (let k = 0; k < 8; k++) {
              const a = (k * Math.PI) / 4;
              const r = k % 2 === 0 ? s * 1.4 : s * 0.38;
              if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
              else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(0, 0, (p.size * 0.6) / Math.sqrt(cam.zoom), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // 4.4 Compact Nail-Plate Bounding Box Debug Visual Overlay (OBB outlines + click-to-index verification)
        const drawNailObbDebug = (
          fSpec: FingerSpec,
          shape: NailShape,
          strokeColor: string,
          alpha: number,
          showLabel: boolean
        ) => {
          const bbox = computeNailBoundingBox(fSpec, shape, 1.04);
          const invScale = 1 / Math.max(0.5, totalScale);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1.25 * invScale;
          ctx.setLineDash([4 * invScale, 3 * invScale]);
          ctx.beginPath();
          ctx.moveTo(bbox.corners[0].x, bbox.corners[0].y);
          for (let c = 1; c < 4; c++) {
            ctx.lineTo(bbox.corners[c].x, bbox.corners[c].y);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);

          // Crisp corner bracket ticks on all 4 OBB corners
          ctx.lineWidth = 1.8 * invScale;
          for (let c = 0; c < 4; c++) {
            const curr = bbox.corners[c];
            const prevPt = bbox.corners[(c + 3) % 4];
            const nextPt = bbox.corners[(c + 1) % 4];
            const t1 = 0.22;
            ctx.beginPath();
            ctx.moveTo(curr.x + (prevPt.x - curr.x) * t1, curr.y + (prevPt.y - curr.y) * t1);
            ctx.lineTo(curr.x, curr.y);
            ctx.lineTo(curr.x + (nextPt.x - curr.x) * t1, curr.y + (nextPt.y - curr.y) * t1);
            ctx.stroke();
          }

          if (showLabel) {
            const label = `#${fSpec.index}`;
            const fontSize = Math.max(9.5, 10.5) * invScale;
            ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            const tw = ctx.measureText(label).width;
            const padX = 4 * invScale;
            const padY = 2.5 * invScale;
            const lx = bbox.corners[0].x;
            const ly = bbox.corners[0].y - 5 * invScale;
            ctx.fillStyle = strokeColor;
            ctx.beginPath();
            ctx.roundRect(lx - padX * 0.5, ly - fontSize - padY, tw + padX, fontSize + padY * 1.4, 3 * invScale);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(label, lx, ly - padY * 0.7);
          }
          ctx.restore();
        };

        if (debugBBoxVisibleRef.current) {
          for (const fSpec of poseFingers) {
            const isHighlighted = fSpec.index === focused || (dbgClickActive && dbgClick.hitIndex === fSpec.index);
            drawNailObbDebug(
              fSpec,
              nailsRef.current[fSpec.index].shape,
              isHighlighted ? '#059669' : '#C7496C',
              isHighlighted ? 0.9 : 0.58,
              true
            );
          }
        }

        if (dbgClickActive && dbgClickRawT < 1) {
          const dbgFade = Math.min(1, (1 - dbgClickRawT) * 2.4);
          const invScale = 1 / Math.max(0.5, totalScale);
          const isHit = dbgClick.hitIndex !== -1 && Boolean(poseFingers[dbgClick.hitIndex]);

          if (isHit && !debugBBoxVisibleRef.current) {
            const fHit = poseFingers[dbgClick.hitIndex];
            drawNailObbDebug(fHit, nailsRef.current[fHit.index].shape, '#059669', 0.88 * dbgFade, false);
          }

          // Micro click crosshair + coordinate-to-index tag right beside clicked world coordinate
          ctx.save();
          ctx.globalAlpha = 0.92 * dbgFade;
          const accent = isHit ? '#059669' : '#8B736B';
          const crossR = 4.5 * invScale;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.4 * invScale;
          ctx.beginPath();
          ctx.moveTo(dbgClick.wx - crossR, dbgClick.wy);
          ctx.lineTo(dbgClick.wx + crossR, dbgClick.wy);
          ctx.moveTo(dbgClick.wx, dbgClick.wy - crossR);
          ctx.lineTo(dbgClick.wx, dbgClick.wy + crossR);
          ctx.stroke();

          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(dbgClick.wx, dbgClick.wy, 2 * invScale, 0, Math.PI * 2);
          ctx.fill();

          const tagText = isHit
            ? `#${dbgClick.hitIndex} ${dbgClick.fingerName} (${Math.round(dbgClick.wx)},${Math.round(dbgClick.wy)})`
            : `MISS (${Math.round(dbgClick.wx)},${Math.round(dbgClick.wy)})`;
          const fontSize = 10.5 * invScale;
          ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          const tw = ctx.measureText(tagText).width;
          const bx = dbgClick.wx + 8 * invScale;
          const by = dbgClick.wy - 8 * invScale;
          const padX = 5 * invScale;
          const padY = 3 * invScale;

          ctx.fillStyle = isHit ? 'rgba(6, 78, 59, 0.88)' : 'rgba(66, 52, 48, 0.82)';
          ctx.beginPath();
          ctx.roundRect(bx, by - fontSize - padY, tw + padX * 2, fontSize + padY * 1.8, 4 * invScale);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(tagText, bx + padX, by - padY * 0.5);
          ctx.restore();
        }

        // 4.45 Live Directional Vector Guide while actively dragging a "渐变叠加" stroke
        if (pointerRef.current.isTrackingGradient) {
          const ptrGrad = pointerRef.current;
          const invScale = 1 / Math.max(0.5, totalScale);
          const x0 = ptrGrad.gradientStartWorldX;
          const y0 = ptrGrad.gradientStartWorldY;
          const x1 = ptrGrad.gradientEndWorldX;
          const y1 = ptrGrad.gradientEndWorldY;
          const vecDist = Math.hypot(x1 - x0, y1 - y0);

          ctx.save();
          // Soft translucent dark halo under vector line for contrast on light and dark polishes
          ctx.lineCap = 'round';
          if (propsRef.current.gradientStyle === 'radial' && vecDist > 2 * invScale) {
            ctx.strokeStyle = 'rgba(46, 34, 32, 0.28)';
            ctx.lineWidth = 1.6 * invScale;
            ctx.setLineDash([4 * invScale, 4 * invScale]);
            ctx.beginPath();
            ctx.arc(x0, y0, vecDist, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(255, 253, 250, 0.78)';
            ctx.lineWidth = 1.0 * invScale;
            ctx.beginPath();
            ctx.arc(x0, y0, vecDist, 0, Math.PI * 2);
            ctx.stroke();
          }

          if (vecDist > 1.5 * invScale) {
            ctx.setLineDash([5 * invScale, 4 * invScale]);
            ctx.strokeStyle = 'rgba(46, 34, 32, 0.36)';
            ctx.lineWidth = 2.2 * invScale;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(255, 253, 250, 0.92)';
            ctx.lineWidth = 1.2 * invScale;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Start color swatch handle (Color A)
          const dotR = 5 * invScale;
          ctx.fillStyle = propsRef.current.gradientColorStartHex;
          ctx.strokeStyle = '#FFFDFB';
          ctx.lineWidth = 1.8 * invScale;
          ctx.beginPath();
          ctx.arc(x0, y0, dotR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // End color swatch handle (Color B)
          ctx.fillStyle = propsRef.current.gradientColorEndHex;
          ctx.beginPath();
          ctx.arc(x1, y1, dotR * 0.92, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // 4.48 Interactive Finger Yoga Guided Stretching Beacons (world-space)
        if (
          propsRef.current.activeTool === 'yoga' &&
          !propsRef.current.paused &&
          !uv.active &&
          firstFrameRenderedRef.current
        ) {
          const yTargets = getYogaTargetPoints(propsRef.current.handPose);
          const curStep = handCareRef.current.yogaStep ?? 0;
          const yogaDone = Boolean(handCareRef.current.yogaCompleted);
          const invScale = 1 / Math.max(0.55, totalScale);

          ctx.save();
          // Connecting rose-gold silk arc through completed targets
          if (curStep > 0) {
            ctx.save();
            ctx.strokeStyle = 'rgba(218, 165, 96, 0.55)';
            ctx.lineWidth = 2.2 * invScale;
            ctx.setLineDash([5 * invScale, 4 * invScale]);
            ctx.beginPath();
            const count = Math.min(curStep, yTargets.length);
            ctx.moveTo(yTargets[0].x, yTargets[0].y);
            for (let idx = 1; idx < count; idx++) {
              ctx.lineTo(yTargets[idx].x, yTargets[idx].y);
            }
            ctx.stroke();
            ctx.restore();
          }

          // Completed checkpoints (subtle warm gold pearl markers)
          for (let i = 0; i < Math.min(curStep, yTargets.length); i++) {
            const pt = yTargets[i];
            ctx.save();
            ctx.fillStyle = 'rgba(218, 165, 96, 0.92)';
            ctx.strokeStyle = '#FFFDFB';
            ctx.lineWidth = 1.8 * invScale;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 10 * invScale, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Crisp mini checkmark
            ctx.strokeStyle = '#FFFDFB';
            ctx.lineWidth = 1.8 * invScale;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(pt.x - 4 * invScale, pt.y + 0.2 * invScale);
            ctx.lineTo(pt.x - 1 * invScale, pt.y + 3.4 * invScale);
            ctx.lineTo(pt.x + 4.5 * invScale, pt.y - 3.2 * invScale);
            ctx.stroke();
            ctx.restore();
          }

          // Active breathing guidance beacon for current step
          if (!yogaDone && curStep < yTargets.length) {
            const activePt = yTargets[curStep];
            const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4.4);
            const outerR = (26 + pulse * 14) * invScale;
            const midR = (17 + pulse * 4) * invScale;

            // Expanding soft rose halo
            ctx.save();
            ctx.strokeStyle = `rgba(199, 73, 108, ${(0.52 - pulse * 0.28).toFixed(3)})`;
            ctx.lineWidth = 2.4 * invScale;
            ctx.beginPath();
            ctx.arc(activePt.x, activePt.y, outerR, 0, Math.PI * 2);
            ctx.stroke();

            // Glowing frosted-cream inner circle
            ctx.fillStyle = 'rgba(255, 248, 244, 0.88)';
            ctx.strokeStyle = '#C7496C';
            ctx.lineWidth = 2.4 * invScale;
            ctx.beginPath();
            ctx.arc(activePt.x, activePt.y, midR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Directional stretch chevron indicating finger extension flow
            const chevDist = (28 + pulse * 6) * invScale;
            const cx2 = activePt.x + activePt.dirX * chevDist;
            const cy2 = activePt.y + activePt.dirY * chevDist;
            const ang = Math.atan2(activePt.dirY, activePt.dirX);
            ctx.save();
            ctx.translate(cx2, cy2);
            ctx.rotate(ang);
            ctx.strokeStyle = '#C7496C';
            ctx.lineWidth = 2.2 * invScale;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(-5 * invScale, -6 * invScale);
            ctx.lineTo(2 * invScale, 0);
            ctx.lineTo(-5 * invScale, 6 * invScale);
            ctx.stroke();
            ctx.restore();

            // Crisp step counter inside beacon
            ctx.fillStyle = '#C7496C';
            ctx.font = `700 ${11.5 * invScale}px system-ui, -apple-system, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${curStep + 1}/5`, activePt.x, activePt.y + 0.5 * invScale);

            // Clean floating instruction badge below/beside beacon
            const badgeText = `轻点 · ${activePt.title}`;
            ctx.font = `600 ${11.5 * invScale}px system-ui, -apple-system, sans-serif`;
            const textW = ctx.measureText(badgeText).width;
            const padX = 9 * invScale;
            const boxH = 22 * invScale;
            const boxW = textW + padX * 2;
            const bx = activePt.x - boxW * 0.5;
            const by = activePt.y + (curStep === 4 ? 30 : -46) * invScale;
            ctx.fillStyle = 'rgba(46, 34, 32, 0.9)';
            ctx.beginPath();
            ctx.roundRect(bx, by - boxH * 0.5, boxW, boxH, 7 * invScale);
            ctx.fill();
            ctx.fillStyle = '#FFFDFB';
            ctx.fillText(badgeText, activePt.x, by + 0.5 * invScale);
            ctx.restore();
          }

          ctx.restore();
        }

        ctx.restore(); // end camera transform

        // 4.45 Seasonal Weather Filter Atmospheric Backdrop & Ambient Lighting Layer (晴天 / 阴天 / 雨天)
        if (firstFrameRenderedRef.current) {
          const wEnv = propsRef.current.weatherEnv;
          const wOpt = wEnv.optics;
          const weatherKind = wOpt.weather;
          const macroDamp = 1 - macroDetail * 0.42;

          ctx.save();
          // A. Soft atmospheric color-temperature ambient wash across viewport
          const washGrad = ctx.createLinearGradient(0, 0, viewW * 0.25, viewH);
          washGrad.addColorStop(0, wOpt.backdropTopRgba);
          washGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
          washGrad.addColorStop(1, wOpt.backdropBottomRgba);
          ctx.fillStyle = washGrad;
          ctx.fillRect(0, 0, viewW, viewH);

          // B. Peripheral studio mood vignette (keeps central hand & nails crisp & unobstructed)
          const moodVig = ctx.createRadialGradient(
            viewW * 0.5,
            viewH * 0.46,
            Math.min(viewW, viewH) * 0.26,
            viewW * 0.5,
            viewH * 0.5,
            Math.max(viewW, viewH) * 0.78
          );
          moodVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
          moodVig.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
          moodVig.addColorStop(1, wOpt.vignetteRgba);
          ctx.fillStyle = moodVig;
          ctx.fillRect(0, 0, viewW, viewH);

          if (weatherKind === 'sunny') {
            // Warm diagonal seasonal window sunbeams streaming softly from top-left
            const sunBreath = 0.88 + 0.12 * Math.sin(timeSec * 0.55);
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            for (let b = 0; b < 3; b++) {
              const bx = viewW * (0.08 + b * 0.24) + Math.sin(timeSec * 0.22 + b * 1.4) * 14;
              const beamW = viewW * (0.14 + (b === 1 ? 0.06 : 0));
              const beamGrad = ctx.createLinearGradient(bx, 0, bx + viewW * 0.26, viewH * 0.85);
              const baseA = (b === 1 ? 0.14 : 0.095) * sunBreath * macroDamp;
              beamGrad.addColorStop(0, `rgba(${wOpt.atmosphereAccentRgb}, ${baseA.toFixed(3)})`);
              beamGrad.addColorStop(0.52, `rgba(${wOpt.atmosphereAccentRgb}, ${(baseA * 0.48).toFixed(3)})`);
              beamGrad.addColorStop(1, `rgba(${wOpt.atmosphereAccentRgb}, 0)`);
              ctx.fillStyle = beamGrad;
              ctx.beginPath();
              ctx.moveTo(bx - beamW * 0.5, 0);
              ctx.lineTo(bx + beamW * 0.5, 0);
              ctx.lineTo(bx + viewW * 0.28 + beamW * 0.75, viewH);
              ctx.lineTo(bx + viewW * 0.28 - beamW * 0.55, viewH);
              ctx.closePath();
              ctx.fill();
            }

            // Gentle sunlit floating golden dust motes drifting across the studio sunbeams
            for (let m = 0; m < 18; m++) {
              const seedA = (m * 37.13) % 1;
              const seedB = (m * 19.71) % 1;
              const mx = ((seedA * viewW + timeSec * (4 + (m % 4) * 2.2) + Math.sin(timeSec * 0.6 + m) * 18) % (viewW + 40)) - 20;
              const my = ((seedB * viewH - timeSec * (2.5 + (m % 3) * 1.6)) % (viewH + 40) + (viewH + 40)) % (viewH + 40) - 20;
              // Keep center nail workspace airy & distraction-free
              const distCenter = Math.hypot((mx - viewW * 0.5) / (viewW * 0.36), (my - viewH * 0.48) / (viewH * 0.36));
              const centerFade = Math.min(1, Math.max(0.22, (distCenter - 0.35) * 1.2));
              const twinkle = 0.45 + 0.55 * Math.sin(timeSec * (1.2 + (m % 5) * 0.35) + m * 2.1);
              const r = 1.6 + (m % 3) * 1.1;
              const mAlpha = 0.34 * twinkle * centerFade * macroDamp;
              const mg = ctx.createRadialGradient(mx, my, 0, mx, my, r * 2.4);
              mg.addColorStop(0, `rgba(255, 250, 234, ${mAlpha.toFixed(3)})`);
              mg.addColorStop(1, 'rgba(255, 245, 214, 0)');
              ctx.fillStyle = mg;
              ctx.beginPath();
              ctx.arc(mx, my, r * 2.4, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          } else if (weatherKind === 'rainy') {
            // Delicate out-of-focus studio window rain streaks & cool peripheral bokeh droplets
            ctx.save();
            const streakCount = 34;
            ctx.lineCap = 'round';
            for (let i = 0; i < streakCount; i++) {
              const sX = (i * 0.6180339887) % 1;
              const sY = (i * 0.3819660113) % 1;
              const speed = 230 + (i % 5) * 58;
              const len = 18 + (i % 4) * 9;
              const slant = -0.18;
              const rawY = (sY * (viewH + 140) + timeSec * speed) % (viewH + 140) - 70;
              const rawX = ((sX * (viewW + 160) + rawY * slant) % (viewW + 160) + (viewW + 160)) % (viewW + 160) - 80;

              // Gently feather streaks in the central hand area so painting stays crystal clear
              const nx = (rawX - viewW * 0.5) / (viewW * 0.42);
              const ny = (rawY - viewH * 0.48) / (viewH * 0.42);
              const edgeWeight = Math.min(1, Math.max(0.16, (Math.hypot(nx, ny) - 0.38) * 1.25));
              const alpha = (0.14 + (i % 3) * 0.045) * edgeWeight * macroDamp;

              ctx.strokeStyle = `rgba(214, 232, 248, ${alpha.toFixed(3)})`;
              ctx.lineWidth = i % 3 === 0 ? 1.35 : 0.9;
              ctx.beginPath();
              ctx.moveTo(rawX, rawY);
              ctx.lineTo(rawX + len * slant, rawY + len);
              ctx.stroke();
            }

            // Soft out-of-focus window raindrop bokeh orbs along outer left & right margins
            ctx.globalCompositeOperation = 'screen';
            for (let k = 0; k < 10; k++) {
              const side = k % 2 === 0 ? 0.07 + ((k * 0.073) % 0.14) : 0.8 + ((k * 0.067) % 0.14);
              const bx = viewW * side;
              const by = ((viewH * ((k * 0.29) % 1) + timeSec * (6 + (k % 3) * 2.5)) % (viewH + 60)) - 30;
              const br = 8 + (k % 4) * 5.5;
              const pulse = 0.72 + 0.28 * Math.sin(timeSec * 0.9 + k * 1.7);
              const bg = ctx.createRadialGradient(bx - br * 0.22, by - br * 0.22, 1, bx, by, br);
              bg.addColorStop(0, `rgba(232, 245, 255, ${(0.15 * pulse * macroDamp).toFixed(3)})`);
              bg.addColorStop(0.65, `rgba(182, 212, 238, ${(0.08 * pulse * macroDamp).toFixed(3)})`);
              bg.addColorStop(1, 'rgba(182, 212, 238, 0)');
              ctx.fillStyle = bg;
              ctx.beginPath();
              ctx.arc(bx, by, br, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          } else {
            // 'cloudy': calm drifting gallery skylight mist bands
            ctx.save();
            for (let c = 0; c < 3; c++) {
              const driftX = ((timeSec * (8 + c * 3.5) + c * viewW * 0.42) % (viewW * 1.45)) - viewW * 0.22;
              const cy = viewH * (0.14 + c * 0.28);
              const rx = viewW * (0.28 + c * 0.06);
              const ry = viewH * 0.16;
              const cg = ctx.createRadialGradient(driftX, cy, 10, driftX, cy, rx);
              cg.addColorStop(0, `rgba(${wOpt.atmosphereAccentRgb}, ${(0.12 * macroDamp).toFixed(3)})`);
              cg.addColorStop(1, `rgba(${wOpt.atmosphereAccentRgb}, 0)`);
              ctx.fillStyle = cg;
              ctx.beginPath();
              ctx.ellipse(driftX, cy, rx, ry, -0.08, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          ctx.restore();
        }

        // 4.5 Screen-space Macro Loupe Optical Focus Effect (subtle so adjacent clickable fingers stay crystal-clear!)
        if (macroDetail > 0.04) {
          const loupeR = Math.min(viewW, viewH) * (propsRef.current.macroUltra ? 0.345 : 0.32);
          const vigScale = propsRef.current.macroUltra ? 1.0 : 0.52;

          // Soft warm studio depth-of-field edge vignette (keeps neighboring nails bright & inviting to click)
          const dofVig = ctx.createRadialGradient(
            screenAnchorX,
            screenAnchorY,
            loupeR * 0.88,
            screenAnchorX,
            screenAnchorY,
            Math.max(viewW, viewH) * 0.72
          );
          dofVig.addColorStop(0, 'rgba(40, 26, 23, 0)');
          dofVig.addColorStop(0.58, `rgba(40, 26, 23, ${0.07 * macroDetail * vigScale})`);
          dofVig.addColorStop(1, `rgba(34, 22, 20, ${0.2 * macroDetail * vigScale})`);
          ctx.fillStyle = dofVig;
          ctx.fillRect(0, 0, viewW, viewH);

          // Subtle boutique optical loupe ring & glass specular rim
          ctx.save();
          ctx.translate(screenAnchorX, screenAnchorY);

          // Luminous inner optical halo
          const halo = ctx.createRadialGradient(0, 0, loupeR * 0.9, 0, 0, loupeR * 1.04);
          halo.addColorStop(0, 'rgba(255, 253, 250, 0)');
          halo.addColorStop(0.55, `rgba(255, 252, 248, ${0.26 * macroDetail})`);
          halo.addColorStop(1, 'rgba(255, 252, 248, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, loupeR * 1.04, 0, Math.PI * 2);
          ctx.fill();

          // Champagne-gold outer hairline bezel
          ctx.strokeStyle = `rgba(205, 165, 102, ${0.52 * macroDetail})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, loupeR, 0, Math.PI * 2);
          ctx.stroke();

          // Fine porcelain inner optical rim
          ctx.strokeStyle = `rgba(255, 253, 250, ${0.48 * macroDetail})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(0, 0, loupeR - 4.5, 0, Math.PI * 2);
          ctx.stroke();

          // 4 minimal cardinal precision ticks outside loupe ring
          ctx.strokeStyle = `rgba(205, 165, 102, ${0.65 * macroDetail})`;
          ctx.lineWidth = 1.2;
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * (loupeR + 3), Math.sin(a) * (loupeR + 3));
            ctx.lineTo(Math.cos(a) * (loupeR + 11), Math.sin(a) * (loupeR + 11));
            ctx.stroke();
          }

          // Fixed curved optical lens glass reflection arc (locked to studio light, zero cursor drift)
          ctx.strokeStyle = `rgba(255, 254, 252, ${0.38 * macroDetail})`;
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, loupeR - 9, -Math.PI * 0.78, -Math.PI * 0.54);
          ctx.stroke();

          ctx.restore();
        }

        // 4.6 Brief Center Click-Ripple Micro-Interaction ("点击波纹") on Nail Focus Switch
        if (rippleActive && rippleRawT < 1) {
          const easedR = easeOutBezier(rippleRawT);
          const fade = Math.min(1, rippleRawT * 6) * (1 - easedR);
          const maxRadius = ripple.toFullHand ? 62 : 78;
          const outerR = 16 + easedR * (maxRadius - 16);

          ctx.save();
          ctx.translate(screenAnchorX, screenAnchorY);

          // Ultra-soft translucent radial mist core at focal center
          const mistGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, outerR * 0.92);
          mistGrad.addColorStop(0, `rgba(255, 248, 250, ${(0.18 * fade).toFixed(3)})`);
          mistGrad.addColorStop(0.55, `rgba(232, 168, 186, ${(0.09 * fade).toFixed(3)})`);
          mistGrad.addColorStop(1, 'rgba(232, 168, 186, 0)');
          ctx.fillStyle = mistGrad;
          ctx.beginPath();
          ctx.arc(0, 0, outerR * 0.92, 0, Math.PI * 2);
          ctx.fill();

          // Primary champagne-rose outer click ripple ring
          ctx.strokeStyle = `rgba(199, 73, 108, ${(0.48 * fade).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.75, 1.85 * (1 - easedR * 0.45));
          ctx.beginPath();
          ctx.arc(0, 0, outerR, 0, Math.PI * 2);
          ctx.stroke();

          // Secondary delayed warm champagne-gold echo ring for silky depth
          if (rippleRawT > 0.12) {
            const subT = Math.min(1, (rippleRawT - 0.12) / 0.88);
            const subEased = easeOutBezier(subT);
            const subFade = Math.min(1, subT * 5) * (1 - subEased);
            const innerR = 10 + subEased * (maxRadius * 0.66 - 10);
            ctx.strokeStyle = `rgba(210, 168, 104, ${(0.42 * subFade).toFixed(3)})`;
            ctx.lineWidth = Math.max(0.65, 1.25 * (1 - subEased * 0.4));
            ctx.beginPath();
            ctx.arc(0, 0, innerR, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.restore();
        }

        // 5. Screen-space UV Lamp Curing Ritual:
        // (a) Edge-to-Center Converging Radial Mask Filter + Optical Rays + Luminous UV Scan Wave
        if (uv.active) {
          const t = Math.min(1, uv.elapsed / uv.duration);
          const archAlpha = Math.sin(t * Math.PI);
          const convergeCurve = easeOutBezier(Math.min(1, t / 0.82));
          const releaseLift = t > 0.82 ? (t - 0.82) / 0.18 : 0;
          const minDim = Math.min(viewW, viewH);
          const cx = screenAnchorX;
          const cy = screenAnchorY;
          const maxR = Math.hypot(Math.max(cx, viewW - cx), Math.max(cy, viewH - cy));

          // Iris-like radial vignette mask contracting from the edges toward the central nail focal window
          const clearWindowR =
            minDim * (0.64 - 0.4 * convergeCurve + 0.22 * releaseLift);
          const haloRimR = Math.max(clearWindowR + 36, clearWindowR * 1.48);
          const outerEdgeR = Math.max(haloRimR + 48, maxR * (1.06 - 0.14 * convergeCurve));

          const radialMask = ctx.createRadialGradient(cx, cy, clearWindowR * 0.55, cx, cy, outerEdgeR);
          radialMask.addColorStop(0, 'rgba(255, 250, 255, 0)');
          radialMask.addColorStop(
            Math.min(0.62, clearWindowR / Math.max(1, outerEdgeR)),
            `rgba(196, 158, 255, ${(0.08 * archAlpha).toFixed(3)})`
          );
          radialMask.addColorStop(
            Math.min(0.84, haloRimR / Math.max(1, outerEdgeR)),
            `rgba(74, 46, 118, ${(0.28 * archAlpha).toFixed(3)})`
          );
          radialMask.addColorStop(1, `rgba(26, 15, 48, ${(0.56 * archAlpha).toFixed(3)})`);
          ctx.fillStyle = radialMask;
          ctx.fillRect(0, 0, viewW, viewH);

          // Soft UV phototherapy ambient aura illuminating the central nails
          const uvGlow = ctx.createRadialGradient(cx, cy, 16, cx, cy, minDim * 0.54);
          uvGlow.addColorStop(0, `rgba(208, 178, 255, ${(0.24 * archAlpha).toFixed(3)})`);
          uvGlow.addColorStop(0.55, `rgba(186, 146, 255, ${(0.12 * archAlpha).toFixed(3)})`);
          uvGlow.addColorStop(1, 'rgba(182, 148, 255, 0)');
          ctx.fillStyle = uvGlow;
          ctx.fillRect(0, 0, viewW, viewH);

          // Converging radial light filaments + inward-contracting pearlescent convergence wave ring
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(cx, cy);

          const convergeRingR = Math.max(
            minDim * 0.16,
            maxR * (1.02 - 0.82 * easeOutBezier(Math.min(1, t * 1.12)))
          );

          // 12 ultra-delicate radial rays converging from viewport edges toward the center
          const rayCount = 12;
          const rotOffset = t * 0.16;
          for (let rIdx = 0; rIdx < rayCount; rIdx++) {
            const ang = (rIdx / rayCount) * Math.PI * 2 + rotOffset;
            const innerPt = Math.max(minDim * 0.14, convergeRingR * 0.52);
            const outerPt = maxR * 1.05;
            const x0 = Math.cos(ang) * outerPt;
            const y0 = Math.sin(ang) * outerPt;
            const x1 = Math.cos(ang) * innerPt;
            const y1 = Math.sin(ang) * innerPt;
            const rayGrad = ctx.createLinearGradient(x0, y0, x1, y1);
            rayGrad.addColorStop(0, 'rgba(196, 160, 255, 0)');
            rayGrad.addColorStop(0.58, `rgba(222, 194, 255, ${(0.11 * archAlpha).toFixed(3)})`);
            rayGrad.addColorStop(1, 'rgba(255, 248, 255, 0)');
            ctx.strokeStyle = rayGrad;
            ctx.lineWidth = rIdx % 2 === 0 ? 2.2 : 1.2;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }

          // Inward-sweeping pearlescent convergence ring
          const ringFade = archAlpha * (1 - releaseLift * 0.7);
          const ringGrad = ctx.createRadialGradient(
            0,
            0,
            Math.max(1, convergeRingR - 22),
            0,
            0,
            convergeRingR + 22
          );
          ringGrad.addColorStop(0, 'rgba(230, 204, 255, 0)');
          ringGrad.addColorStop(0.5, `rgba(244, 228, 255, ${(0.32 * ringFade).toFixed(3)})`);
          ringGrad.addColorStop(1, 'rgba(202, 162, 255, 0)');
          ctx.strokeStyle = ringGrad;
          ctx.lineWidth = 34;
          ctx.beginPath();
          ctx.arc(0, 0, convergeRingR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 248, 255, ${(0.38 * ringFade).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, convergeRingR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Luminous horizontal UV curing scan beam with crisp pearlescent core ribbon
          const sweepY = uvSweepY;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const beam = ctx.createLinearGradient(0, sweepY - 46, 0, sweepY + 46);
          beam.addColorStop(0, 'rgba(202, 168, 255, 0)');
          beam.addColorStop(0.32, `rgba(214, 184, 255, ${(0.22 * archAlpha).toFixed(3)})`);
          beam.addColorStop(0.5, `rgba(250, 242, 255, ${(0.64 * archAlpha).toFixed(3)})`);
          beam.addColorStop(0.68, `rgba(214, 184, 255, ${(0.22 * archAlpha).toFixed(3)})`);
          beam.addColorStop(1, 'rgba(202, 168, 255, 0)');
          ctx.fillStyle = beam;
          ctx.fillRect(0, sweepY - 46, viewW, 92);

          // Fine pearlescent center scan hairline
          const lineGrad = ctx.createLinearGradient(viewW * 0.06, sweepY, viewW * 0.94, sweepY);
          lineGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          lineGrad.addColorStop(0.25, `rgba(246, 232, 255, ${(0.55 * archAlpha).toFixed(3)})`);
          lineGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.85 * archAlpha).toFixed(3)})`);
          lineGrad.addColorStop(0.75, `rgba(246, 232, 255, ${(0.55 * archAlpha).toFixed(3)})`);
          lineGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.strokeStyle = lineGrad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(viewW * 0.06, sweepY);
          ctx.lineTo(viewW * 0.94, sweepY);
          ctx.stroke();
          ctx.restore();
        }

        // (b) Screen-space UV "流光粒子" (Streaming Light Particles) rendered cleanly above the scene & mask
        if (hasActiveUvStreamParticles) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < uvPool.length; i++) {
            const p = uvPool[i];
            if (!p.active) continue;
            const prog = p.life / p.maxLife;
            const env = prog < 0.18 ? prog / 0.18 : 1 - (prog - 0.18) / 0.82;
            const twinkle = 0.65 + 0.35 * Math.sin(timeSec * p.twinkleSpeed + p.phase);
            const alpha = Math.max(0, Math.min(1, env * twinkle));
            if (alpha <= 0.01) continue;

            // Silky luminous streaming comet tail
            const trailDx = p.x - p.prevX;
            const trailDy = p.y - p.prevY;
            const tailLen = Math.hypot(trailDx, trailDy);
            if (tailLen > 0.6) {
              const tailScale = p.mode === 'converge' ? 3.8 : 2.9;
              const tx = p.x - trailDx * tailScale;
              const ty = p.y - trailDy * tailScale;
              const tGrad = ctx.createLinearGradient(p.x, p.y, tx, ty);
              tGrad.addColorStop(0, p.color);
              tGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
              ctx.globalAlpha = alpha * 0.72;
              ctx.strokeStyle = tGrad;
              ctx.lineWidth = Math.max(0.9, p.size * 0.56);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(tx, ty);
              ctx.stroke();
            }

            // Soft pearlescent micro-halo
            const haloR = p.size * 2.6;
            const haloGrad = ctx.createRadialGradient(p.x, p.y, 0.2, p.x, p.y, haloR);
            haloGrad.addColorStop(0, p.coreColor);
            haloGrad.addColorStop(0.42, p.color);
            haloGrad.addColorStop(1, 'rgba(220, 190, 255, 0)');
            ctx.globalAlpha = alpha * 0.82;
            ctx.fillStyle = haloGrad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, haloR, 0, Math.PI * 2);
            ctx.fill();

            // Crisp 4-point diamond glimmer star core
            const s = p.size * (0.85 + 0.3 * twinkle);
            ctx.globalAlpha = alpha * 0.96;
            ctx.fillStyle = p.coreColor;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y - s * 1.65);
            ctx.lineTo(p.x + s * 0.34, p.y - s * 0.34);
            ctx.lineTo(p.x + s * 1.65, p.y);
            ctx.lineTo(p.x + s * 0.34, p.y + s * 0.34);
            ctx.lineTo(p.x, p.y + s * 1.65);
            ctx.lineTo(p.x - s * 0.34, p.y + s * 0.34);
            ctx.lineTo(p.x - s * 1.65, p.y);
            ctx.lineTo(p.x - s * 0.34, p.y - s * 0.34);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // 5.5 Touch Gesture Screen-Space Micro-Feedback Overlays:
        // (a) Two-finger Pinch-to-Zoom live visual handles & scale indicator
        if (pinchLive.active) {
          ctx.save();
          // Connecting subtle champagne-rose hairline between the two fingers
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = 'rgba(199, 73, 108, 0.48)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(pinchLive.p1x, pinchLive.p1y);
          ctx.lineTo(pinchLive.p2x, pinchLive.p2y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Soft translucent rings around both touch contacts
          for (const [fx, fy] of [
            [pinchLive.p1x, pinchLive.p1y],
            [pinchLive.p2x, pinchLive.p2y],
          ]) {
            ctx.fillStyle = 'rgba(255, 250, 248, 0.34)';
            ctx.strokeStyle = 'rgba(199, 73, 108, 0.68)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(fx, fy, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Compact gesture readout chip above midpoint
          const label = `${pinchLive.feedbackLabel} · ${Math.round(pinchLive.scale * 100)}%`;
          ctx.font = '600 11px system-ui, -apple-system, sans-serif';
          const tw = ctx.measureText(label).width;
          const bw = tw + 18;
          const bh = 24;
          const bx = pinchLive.midSx - bw * 0.5;
          const by = Math.max(18, pinchLive.midSy - 42);
          ctx.fillStyle = 'rgba(46, 34, 32, 0.84)';
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 12);
          ctx.fill();
          ctx.fillStyle = '#FFFDFB';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, pinchLive.midSx, by + bh * 0.5 + 0.5);
          ctx.restore();
        }

        // (b) Blank-Area Long-Press Radial Progress Ring ("长按空白处触发撤销")
        if (lpVisualProgress > 0) {
          const easedP = Math.min(1, lpVisualProgress);
          const ringR = 24;
          ctx.save();
          ctx.translate(lpState.sx, lpState.sy);

          // Warm translucent porcelain disc backing
          ctx.fillStyle = `rgba(255, 252, 249, ${(0.76 * Math.min(1, easedP * 3)).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.fill();

          // Track ring
          ctx.strokeStyle = 'rgba(218, 198, 188, 0.72)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.stroke();

          // Rose-gold active progress arc
          ctx.strokeStyle = '#C7496C';
          ctx.lineWidth = 3.0;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * easedP);
          ctx.stroke();

          // Minimal counter-clockwise undo arrow glyph in center
          ctx.strokeStyle = '#4A3834';
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.arc(0, 1, 7, -Math.PI * 0.78, Math.PI * 0.58, false);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-6.8, -4.6);
          ctx.lineTo(-9.2, -1.6);
          ctx.lineTo(-5.2, -1.2);
          ctx.stroke();

          // Subtle micro caption underneath ring
          ctx.font = '600 10.5px system-ui, -apple-system, sans-serif';
          ctx.fillStyle = 'rgba(66, 50, 46, 0.88)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText('长按撤销', 0, ringR + 7);
          ctx.restore();
        }

        // (c) Post-Long-Press Undo Confirmation Ripple Flash
        if (lpFlashActive && lpFlashT < 1) {
          const easedF = easeOutBezier(lpFlashT);
          const fade = 1 - easedF;
          const r = 22 + easedF * 34;
          ctx.save();
          ctx.translate(lpState.flashSx, lpState.flashSy);
          ctx.strokeStyle = lpState.flashSucceeded
            ? `rgba(199, 73, 108, ${(0.62 * fade).toFixed(3)})`
            : `rgba(148, 126, 118, ${(0.45 * fade).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.8, 2.4 * (1 - easedF * 0.5));
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 5.9 First-Time Post-Load Interactive Canvas Pulsing Guide ("涂刷" -> "切换指甲")
        if (guideActive) {
          const obElapsedSec = Math.max(0, (now - ob.stageStartMs) / 1000);
          const fadeIn = Math.min(1, obElapsedSec / 0.32);

          const drawPulsingCircle = (
            cx: number,
            cy: number,
            baseR: number,
            spreadR: number,
            accentRgb: string,
            alphaScale: number
          ) => {
            ctx.save();
            ctx.translate(cx, cy);

            // Soft breathing translucent core halo
            const breath = 0.5 + 0.5 * Math.sin(obElapsedSec * 3.6);
            const coreR = baseR * (0.94 + breath * 0.14);
            const coreGrad = ctx.createRadialGradient(0, 0, coreR * 0.12, 0, 0, coreR * 1.45);
            coreGrad.addColorStop(0, `rgba(${accentRgb}, ${(0.24 * alphaScale).toFixed(3)})`);
            coreGrad.addColorStop(0.58, `rgba(${accentRgb}, ${(0.1 * alphaScale).toFixed(3)})`);
            coreGrad.addColorStop(1, `rgba(${accentRgb}, 0)`);
            ctx.fillStyle = coreGrad;
            ctx.beginPath();
            ctx.arc(0, 0, coreR * 1.45, 0, Math.PI * 2);
            ctx.fill();

            // Two staggered concentric expanding translucent pulse rings
            for (let k = 0; k < 2; k++) {
              const rawPhase = (obElapsedSec * 0.68 + k * 0.5) % 1;
              const eased = easeOutBezier(rawPhase);
              const r = baseR * 0.62 + eased * spreadR;
              const env = rawPhase < 0.12 ? rawPhase / 0.12 : 1 - (rawPhase - 0.12) / 0.88;
              const ringAlpha = Math.max(0, Math.min(1, env)) * 0.58 * alphaScale;

              ctx.strokeStyle = `rgba(${accentRgb}, ${ringAlpha.toFixed(3)})`;
              ctx.lineWidth = Math.max(1.2, 2.5 - eased * 1.1);
              ctx.beginPath();
              ctx.arc(0, 0, r, 0, Math.PI * 2);
              ctx.stroke();

              // Delicate pearlescent inner rim for contrast against dark or light nail polish
              ctx.strokeStyle = `rgba(255, 252, 249, ${(ringAlpha * 0.65).toFixed(3)})`;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.arc(0, 0, Math.max(2, r - 1.6), 0, Math.PI * 2);
              ctx.stroke();
            }

            // Crisp translucent anchor circle in center
            ctx.fillStyle = `rgba(255, 252, 249, ${(0.42 * alphaScale).toFixed(3)})`;
            ctx.strokeStyle = `rgba(${accentRgb}, ${(0.82 * alphaScale).toFixed(3)})`;
            ctx.lineWidth = 1.65;
            ctx.beginPath();
            ctx.arc(0, 0, Math.max(5.5, baseR * 0.28 + breath * 1.5), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.restore();
          };

          const drawGuideCallout = (
            anchorX: number,
            anchorY: number,
            title: string,
            subtitle: string,
            alphaScale: number,
            preferLeft = false
          ) => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, alphaScale));
            ctx.font = '600 12px system-ui, -apple-system, sans-serif';
            const titleW = ctx.measureText(title).width;
            ctx.font = '400 10.5px system-ui, -apple-system, sans-serif';
            const subW = ctx.measureText(subtitle).width;
            const padX = 12;
            const boxW = Math.max(titleW, subW) + padX * 2;
            const boxH = 44;

            const offsetX = 40;
            let bx = preferLeft ? anchorX - offsetX - boxW : anchorX + offsetX;
            if (!preferLeft && bx + boxW > viewW - 18) {
              bx = anchorX - offsetX - boxW;
            } else if (preferLeft && bx < 18) {
              bx = anchorX + offsetX;
            }
            bx = Math.max(16, Math.min(viewW - boxW - 16, bx));
            const by = Math.max(76, Math.min(viewH - 144 - boxH, anchorY - boxH * 0.5));

            ctx.shadowColor = 'rgba(36, 24, 22, 0.16)';
            ctx.shadowBlur = 12;
            ctx.shadowOffsetY = 4;
            ctx.fillStyle = 'rgba(46, 34, 32, 0.86)';
            ctx.beginPath();
            ctx.roundRect(bx, by, boxW, boxH, 11);
            ctx.fill();

            ctx.shadowColor = 'transparent';
            ctx.strokeStyle = 'rgba(255, 246, 240, 0.2)';
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.font = '600 12px system-ui, -apple-system, sans-serif';
            ctx.fillStyle = '#FFFDFB';
            ctx.fillText(title, bx + padX, by + 8);

            ctx.font = '400 10.5px system-ui, -apple-system, sans-serif';
            ctx.fillStyle = 'rgba(255, 244, 238, 0.82)';
            ctx.fillText(subtitle, bx + padX, by + 25);
            ctx.restore();
          };

          if (ob.stage === 'brush') {
            const targetIdx = focused !== null ? focused : ob.paintedFinger;
            const f = poseFingers[targetIdx] ?? poseFingers[2];
            const centerScreen = worldToScreen(f.nailCenterX, f.nailCenterY);
            const isZoomedOnNail = focused !== null;

            if (isZoomedOnNail) {
              // Zoomed single-finger view: pulsing circle + smooth animated cuticle-to-tip brush stroke path
              const cosA = Math.cos(f.angleRad);
              const sinA = Math.sin(f.angleRad);
              const sxN = f.nailScaleX ?? 1;
              const syN = f.nailScaleY ?? 1;
              const localToWorldPt = (lx: number, ly: number) => ({
                wx: f.nailCenterX + (lx * sxN * cosA - ly * syN * sinA),
                wy: f.nailCenterY + (lx * sxN * sinA + ly * syN * cosA),
              });
              const startW = localToWorldPt(0, f.nailHeight * 0.34);
              const endW = localToWorldPt(0, -f.nailHeight * 0.34);
              const startS = worldToScreen(startW.wx, startW.wy);
              const endS = worldToScreen(endW.wx, endW.wy);

              // Subtle animated swipe loop (0 -> 0.72 glide, 0.72 -> 1.0 gentle reset pause)
              const cycleT = (obElapsedSec * 0.62) % 1;
              const swipeProgress = cycleT < 0.72 ? easeOutBezier(cycleT / 0.72) : 1;
              const swipeAlpha =
                cycleT < 0.1
                  ? cycleT / 0.1
                  : cycleT < 0.72
                    ? 1
                    : Math.max(0, 1 - (cycleT - 0.72) / 0.24);
              const curX = startS.sx + (endS.sx - startS.sx) * swipeProgress;
              const curY = startS.sy + (endS.sy - startS.sy) * swipeProgress;

              // Draw gentle vertical stroke guide line & trailing translucent ribbon
              ctx.save();
              ctx.strokeStyle = `rgba(199, 73, 108, ${(0.24 * fadeIn).toFixed(3)})`;
              ctx.lineWidth = 2;
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(startS.sx, startS.sy);
              ctx.lineTo(endS.sx, endS.sy);
              ctx.stroke();
              ctx.setLineDash([]);

              const trailGrad = ctx.createLinearGradient(startS.sx, startS.sy, curX, curY);
              trailGrad.addColorStop(0, 'rgba(199, 73, 108, 0)');
              trailGrad.addColorStop(1, `rgba(199, 73, 108, ${(0.44 * swipeAlpha * fadeIn).toFixed(3)})`);
              ctx.strokeStyle = trailGrad;
              ctx.lineWidth = 8;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(startS.sx, startS.sy);
              ctx.lineTo(curX, curY);
              ctx.stroke();
              ctx.restore();

              // Pulsing circle riding gently with the brush swipe bead
              drawPulsingCircle(curX, curY, 20, 34, '199, 73, 108', fadeIn * (0.45 + 0.55 * swipeAlpha));
              drawGuideCallout(
                centerScreen.sx + 26,
                centerScreen.sy - 10,
                '步骤 1/2 · 涂刷甲面',
                '按住并沿甲面上下拖动，均匀涂上甲油',
                fadeIn,
                false
              );
            } else {
              // Full-hand view: pulsing circle directly on the target nail inviting tap-to-brush
              drawPulsingCircle(centerScreen.sx, centerScreen.sy, 17, 30, '199, 73, 108', fadeIn);
              drawGuideCallout(
                centerScreen.sx,
                centerScreen.sy - 6,
                '步骤 1/2 · 涂刷指甲',
                `点击脉冲处的${f.name}放大并开始涂刷`,
                fadeIn,
                false
              );
            }
          } else if (ob.stage === 'switch') {
            const targetIdx = ob.switchTargetFinger;
            const targetF = poseFingers[targetIdx] ?? poseFingers[3];
            const fromF = poseFingers[ob.paintedFinger] ?? poseFingers[2];
            const rawTargetS = worldToScreen(targetF.nailCenterX, targetF.nailCenterY);
            const fromS = worldToScreen(fromF.nailCenterX, fromF.nailCenterY);

            const safeMinX = 54;
            const safeMaxX = viewW - 54;
            const safeMinY = 86;
            const safeMaxY = viewH - 134;
            const isTargetVisible =
              rawTargetS.sx >= safeMinX &&
              rawTargetS.sx <= safeMaxX &&
              rawTargetS.sy >= safeMinY &&
              rawTargetS.sy <= safeMaxY;

            const pulseX = Math.max(safeMinX, Math.min(safeMaxX, rawTargetS.sx));
            const pulseY = Math.max(safeMinY, Math.min(safeMaxY, rawTargetS.sy));

            // Dynamic curved dashed flow arc connecting previous painted nail -> target next nail
            const midX = (fromS.sx + pulseX) * 0.5;
            const midY = Math.min(fromS.sy, pulseY) - 36;
            ctx.save();
            ctx.strokeStyle = `rgba(199, 73, 108, ${(0.34 * fadeIn).toFixed(3)})`;
            ctx.lineWidth = 1.6;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(fromS.sx, fromS.sy);
            ctx.quadraticCurveTo(midX, midY, pulseX, pulseY);
            ctx.stroke();
            ctx.setLineDash([]);

            // Traveling luminous dot gliding along the quadratic curve toward the target nail
            const arcT = easeOutBezier((obElapsedSec * 0.72) % 1);
            const invT = 1 - arcT;
            const dotX = invT * invT * fromS.sx + 2 * invT * arcT * midX + arcT * arcT * pulseX;
            const dotY = invT * invT * fromS.sy + 2 * invT * arcT * midY + arcT * arcT * pulseY;
            ctx.fillStyle = `rgba(199, 73, 108, ${(0.78 * fadeIn).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(dotX, dotY, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = `rgba(255, 252, 249, ${(0.9 * fadeIn).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(dotX, dotY, 1.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            drawPulsingCircle(pulseX, pulseY, 19, 34, '199, 73, 108', fadeIn);
            drawGuideCallout(
              pulseX,
              pulseY,
              '步骤 2/2 · 切换指甲',
              isTargetVisible
                ? `点击脉冲处的${targetF.name}，快速切换下一指`
                : `点顶部手指栏切换${targetF.name}，或点空白处返回全手`,
              fadeIn,
              pulseX > viewW * 0.58
            );
          } else if (ob.stage === 'complete') {
            const compT = Math.min(1, (now - ob.stageStartMs) / 1450);
            const compFade = compT < 0.16 ? compT / 0.16 : Math.max(0, 1 - (compT - 0.45) / 0.55);
            const compF = poseFingers[ob.completedFinger] ?? poseFingers[3];
            const compS = worldToScreen(compF.nailCenterX, compF.nailCenterY);
            drawPulsingCircle(compS.sx, compS.sy, 22, 42, '46, 152, 104', compFade);
            drawGuideCallout(
              compS.sx,
              compS.sy - 8,
              '上手引导完成',
              '已掌握涂刷与切指，开始你的专属美甲创作吧',
              compFade,
              compS.sx > viewW * 0.58
            );
          }
        }

        // 6. Custom tactile salon tool cursor (hidden when initializing, paused, curing, pinching, or holding blank undo)
        const ptr = pointerRef.current;
        if (
          ptr.inside &&
          firstFrameRenderedRef.current &&
          !propsRef.current.paused &&
          !uv.active &&
          !pinchLive.active &&
          lpVisualProgress <= 0
        ) {
          const isGradientTool = propsRef.current.activeTool === 'gradient';
          const isAirbrushTool = propsRef.current.activeTool === 'airbrush';
          let airbrushCursorOpts:
            | {
                spreadRadiusPx: number;
                density: number;
                pressure: number;
                hasHardwarePressure: boolean;
              }
            | undefined;
          if (isAirbrushTool) {
            const dyn = getAirbrushDynamics();
            const refFingerIdx =
              propsRef.current.focusedFinger ?? (ptr.hoverFinger !== -1 ? ptr.hoverFinger : 2);
            const refFinger = poseFingers[refFingerIdx] ?? poseFingers[2];
            const nailWorldW = refFinger ? refFinger.nailWidth * 1.12 : 42;
            const spreadScreenPx = (dyn.spreadRadTex / NAIL_TEX_W) * nailWorldW * totalScale;
            airbrushCursorOpts = {
              spreadRadiusPx: spreadScreenPx,
              density: dyn.density,
              pressure: dyn.pressureActive ? dyn.pNorm : 1,
              hasHardwarePressure: dyn.pressureActive,
            };
          }
          drawToolCursor(
            ctx,
            ptr.screenX,
            ptr.screenY,
            propsRef.current.activeTool,
            isGradientTool ? propsRef.current.gradientColorStartHex : propsRef.current.activeColorHex,
            propsRef.current.activeCharm,
            ptr.tiltRad,
            ptr.down,
            isGradientTool ? propsRef.current.gradientColorEndHex : undefined,
            airbrushCursorOpts
          );
        }

        ctx.restore();

        // Reveal initial salon UI only after all hand models & textures have downloaded, decoded,
        // and completed at least one full WebGL + Canvas paint pass.
        if (assetsReadyRef.current && renderedFullScene && !firstFrameRenderedRef.current) {
          firstFrameRenderedRef.current = true;
          if (onboardingRef.current.stage === 'idle') {
            onboardingRef.current.stage = 'brush';
            onboardingRef.current.stageStartMs = performance.now();
            onboardingRef.current.paintedFinger = propsRef.current.focusedFinger ?? 2;
            setOnboardingStage('brush');
          }
          requestAnimationFrame(() => {
            setLoadingProgress(100);
            setIsLoading(false);
            propsRef.current.onReadyChange?.(true);
          });
        }

        rafId = requestAnimationFrame(frame);
      };

      rafId = requestAnimationFrame(frame);

      return () => {
        cancelAnimationFrame(rafId);
        cancelLongPress();
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(0);
          } catch {
            // ignore
          }
        }
        window.removeEventListener('resize', resize);
        window.removeEventListener('keydown', onKeyDown);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('contextmenu', onContextMenu);
      };
    }, []);

    return (
      <div className="fixed inset-0 w-full h-full overflow-hidden bg-[#F5EFE9]">
        <canvas
          ref={canvasRef}
          className={`block w-full h-full cursor-none touch-none transition-[transform,opacity] duration-300 ease-out will-change-transform ${
            focusGliding ? 'scale-[1.008]' : 'scale-100'
          } ${isLoading ? 'opacity-0' : 'opacity-100'}`}
          aria-label="美甲工坊画布"
        />
        {/* Full-scene Initialization Loading Gate until all hand models & textures finish decoding and first paint */}
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="fixed inset-0 z-40 flex items-center justify-center bg-[#F5EFE9]"
          >
            <div className="w-[248px] flex flex-col items-center gap-3 px-5 py-5 rounded-2xl bg-[#FFFDFB]/90 border border-[#E5D7CC] shadow-sm">
              <span className="w-7 h-7 rounded-full border-2 border-[#E6D6CC] border-t-[#C7496C] animate-spin" />
              <div className="text-center space-y-1">
                <p className="text-xs font-semibold text-[#2E2220] tracking-wide">
                  {loadingStage === 'assets' ? '正在加载手部模型与贴图...' : '正在渲染工坊初始画面...'}
                </p>
                <p className="text-[11px] text-[#8A746D] tabular-nums">{loadingProgress}%</p>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#EFE5DC] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#C7496C] transition-[width] duration-200 ease-out"
                  style={{ width: `${Math.max(8, loadingProgress)}%` }}
                />
              </div>
            </div>
          </div>
        )}
        {/* Coordinated 300ms CSS focus-glide soft lens veil */}
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 transition-opacity duration-300 ease-out bg-[radial-gradient(circle_at_50%_44%,transparent_38%,rgba(245,235,227,0.22)_100%)] ${
            focusGliding ? 'opacity-100' : 'opacity-0'
          }`}
        />
        {/* Compact Nail Bounding-Box Debug Readout & Persistent OBB Overlay Toggle */}
        {!isLoading && (
          <button
            type="button"
            onClick={() => {
              const next = !debugBBoxVisibleRef.current;
              debugBBoxVisibleRef.current = next;
              setDebugBBoxVisible(next);
              needsRenderRef.current = true;
            }}
            title="切换指甲包围盒（Bounding Box）定位调试显示"
            className={`fixed left-3 bottom-3 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer select-none ${
              debugBBoxVisible
                ? 'bg-[#1D2F2A]/90 border-[#10B981]/70 text-[#D1FAE5]'
                : 'bg-[#FFFDFB]/85 border-[#E2D4C9] text-[#6E5953] hover:bg-[#FAF4EE]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                debugClickReadout
                  ? debugClickReadout.hitIndex !== -1
                    ? 'bg-[#10B981]'
                    : 'bg-[#B99E96]'
                  : debugBBoxVisible
                    ? 'bg-[#10B981]'
                    : 'bg-[#C7496C]/70'
              }`}
            />
            <span>BBox</span>
            {debugClickReadout && (
              <span className="opacity-85">
                {debugClickReadout.hitIndex !== -1
                  ? `#${debugClickReadout.hitIndex} ${debugClickReadout.fingerName} (${debugClickReadout.wx},${debugClickReadout.wy})`
                  : `MISS (${debugClickReadout.wx},${debugClickReadout.wy})`}
              </span>
            )}
          </button>
        )}
        {/* Minimal non-intrusive Skip Onboarding trigger while first-time Canvas pulsing guide is active */}
        {!isLoading && (onboardingStage === 'brush' || onboardingStage === 'switch') && (
          <button
            type="button"
            onClick={skipOnboardingGuide}
            className="fixed right-3 bottom-3 z-30 px-2.5 py-1 rounded-lg border border-[#E2D4C9] bg-[#FFFDFB]/88 text-[11px] font-medium text-[#6B5650] hover:bg-[#FAF2EB] hover:text-[#2E2220] transition-colors cursor-pointer select-none whitespace-nowrap"
          >
            跳过新手引导
          </button>
        )}
      </div>
    );
  }
);
