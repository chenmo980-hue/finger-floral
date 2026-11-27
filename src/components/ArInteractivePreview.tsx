import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Hand, RotateCw, Scan } from 'lucide-react';
import { salonAudio } from '../game/audio';
import { FINISH_TYPES, getFinishLabel, getSkinToneById } from '../game/catalog';
import {
  NAIL_TEX_H,
  NAIL_TEX_W,
  NailRenderData,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  drawNailPlate,
  drawSculptedLadyHandAndNails,
  getPoseFingers,
  traceNailPath,
  worldToNailLocal,
} from '../game/nailGeometry';
import { FinishType, HandAccessories, NailShape, PlacedCharm } from '../game/types';

interface ShowcaseFingerPreset {
  fingerIndex: number;
  shortName: string;
  fullName: string;
  lookTitle: string;
  baseHex: string;
  accentHex: string;
  shape: NailShape;
  defaultFinish: FinishType;
  styleKind: 'french' | 'cateye' | 'blush-dew' | 'aurora-ombre' | 'velvet-crackle';
  charms: PlacedCharm[];
}

const SHOWCASE_PRESETS: ShowcaseFingerPreset[] = [
  {
    fingerIndex: 0,
    shortName: '大拇',
    fullName: '大拇指',
    lookTitle: '初春樱雪',
    baseHex: '#F5C4D0',
    accentHex: '#FFF7F1',
    shape: 'almond',
    defaultFinish: 'gloss',
    styleKind: 'french',
    charms: [{ id: 'ar-0', type: 'pearl', nx: 0, ny: 0.24, scale: 0.92, rotation: 0 }],
  },
  {
    fingerIndex: 1,
    shortName: '食指',
    fullName: '食指',
    lookTitle: '星河猫眼',
    baseHex: '#7A466B',
    accentHex: '#3D2548',
    shape: 'almond',
    defaultFinish: 'cateye',
    styleKind: 'cateye',
    charms: [{ id: 'ar-1', type: 'crystal', nx: 0, ny: 0.2, scale: 0.9, rotation: 0 }],
  },
  {
    fingerIndex: 2,
    shortName: '中指',
    fullName: '中指',
    lookTitle: '蜜桃晨露',
    baseHex: '#FAF2EB',
    accentHex: '#EF969D',
    shape: 'almond',
    defaultFinish: 'dewdrop',
    styleKind: 'blush-dew',
    charms: [{ id: 'ar-2', type: 'sakura', nx: 0.04, ny: 0.14, scale: 0.96, rotation: -0.1 }],
  },
  {
    fingerIndex: 3,
    shortName: '无名',
    fullName: '无名指',
    lookTitle: '香槟极光',
    baseHex: '#F3DFCC',
    accentHex: '#D896A6',
    shape: 'almond',
    defaultFinish: 'pearl',
    styleKind: 'aurora-ombre',
    charms: [
      { id: 'ar-3a', type: 'goldfoil', nx: -0.1, ny: -0.1, scale: 0.85, rotation: 0.2 },
      { id: 'ar-3b', type: 'pearl', nx: 0.02, ny: 0.25, scale: 0.82, rotation: 0 },
    ],
  },
  {
    fingerIndex: 4,
    shortName: '小拇',
    fullName: '小拇指',
    lookTitle: '浆果釉裂',
    baseHex: '#B84B69',
    accentHex: '#F3C8D4',
    shape: 'almond',
    defaultFinish: 'crackle',
    styleKind: 'velvet-crackle',
    charms: [{ id: 'ar-4', type: 'bow', nx: 0, ny: 0.22, scale: 0.82, rotation: 0 }],
  },
];

const AR_ACCESSORIES: HandAccessories = {
  bracelet: 'akoya-pearl',
  rings: { 3: 'solitaire' },
};

function makeOffscreen(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = NAIL_TEX_W;
  c.height = NAIL_TEX_H;
  return c;
}

function buildShowcaseNails(): NailRenderData[] {
  return SHOWCASE_PRESETS.map((preset) => {
    const polishCanvas = makeOffscreen();
    const artCanvas = makeOffscreen();
    const glitterCanvas = makeOffscreen();

    const pCtx = polishCanvas.getContext('2d')!;
    const aCtx = artCanvas.getContext('2d')!;
    const gCtx = glitterCanvas.getContext('2d')!;

    if (preset.styleKind === 'french') {
      const baseG = pCtx.createLinearGradient(0, 0, 0, NAIL_TEX_H);
      baseG.addColorStop(0, '#F7CCD7');
      baseG.addColorStop(0.55, preset.baseHex);
      baseG.addColorStop(1, '#F9DFE6');
      pCtx.fillStyle = baseG;
      pCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);

      // Soft sculpted French smile tip
      aCtx.save();
      aCtx.beginPath();
      aCtx.moveTo(0, 0);
      aCtx.lineTo(NAIL_TEX_W, 0);
      aCtx.lineTo(NAIL_TEX_W, NAIL_TEX_H * 0.34);
      aCtx.quadraticCurveTo(NAIL_TEX_W * 0.5, NAIL_TEX_H * 0.46, 0, NAIL_TEX_H * 0.34);
      aCtx.closePath();
      aCtx.fillStyle = preset.accentHex;
      aCtx.globalAlpha = 0.92;
      aCtx.fill();
      aCtx.restore();
    } else if (preset.styleKind === 'cateye') {
      const baseG = pCtx.createLinearGradient(0, 0, NAIL_TEX_W, NAIL_TEX_H);
      baseG.addColorStop(0, '#462952');
      baseG.addColorStop(0.5, preset.baseHex);
      baseG.addColorStop(1, '#583150');
      pCtx.fillStyle = baseG;
      pCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);

      // Fine galaxy shimmer dust
      for (let i = 0; i < 64; i++) {
        const sx = ((i * 73.1 + 19) % 100) * 0.01 * NAIL_TEX_W;
        const sy = ((i * 41.7 + 11) % 100) * 0.01 * NAIL_TEX_H;
        const r = 1.1 + (i % 3) * 0.9;
        gCtx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 250, 0.72)' : 'rgba(218, 198, 255, 0.65)';
        gCtx.beginPath();
        gCtx.arc(sx, sy, r, 0, Math.PI * 2);
        gCtx.fill();
      }
    } else if (preset.styleKind === 'blush-dew') {
      pCtx.fillStyle = preset.baseHex;
      pCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);

      // Centered Korean peach blush aura
      const blushG = aCtx.createRadialGradient(
        NAIL_TEX_W * 0.5,
        NAIL_TEX_H * 0.52,
        14,
        NAIL_TEX_W * 0.5,
        NAIL_TEX_H * 0.52,
        NAIL_TEX_W * 0.48
      );
      blushG.addColorStop(0, 'rgba(239, 134, 148, 0.85)');
      blushG.addColorStop(0.5, 'rgba(244, 166, 174, 0.44)');
      blushG.addColorStop(1, 'rgba(244, 166, 174, 0)');
      aCtx.fillStyle = blushG;
      aCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
    } else if (preset.styleKind === 'aurora-ombre') {
      const baseG = pCtx.createLinearGradient(0, 0, 0, NAIL_TEX_H);
      baseG.addColorStop(0, preset.accentHex);
      baseG.addColorStop(0.45, '#F0C7CF');
      baseG.addColorStop(1, preset.baseHex);
      pCtx.fillStyle = baseG;
      pCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);

      for (let i = 0; i < 42; i++) {
        const sx = ((i * 59.3 + 23) % 100) * 0.01 * NAIL_TEX_W;
        const sy = ((i * 37.9 + 5) % 60) * 0.01 * NAIL_TEX_H;
        gCtx.fillStyle = i % 3 === 0 ? 'rgba(255, 232, 184, 0.78)' : 'rgba(255, 250, 244, 0.72)';
        gCtx.beginPath();
        gCtx.arc(sx, sy, 1.3 + (i % 3) * 0.75, 0, Math.PI * 2);
        gCtx.fill();
      }
    } else {
      const baseG = pCtx.createLinearGradient(0, 0, 0, NAIL_TEX_H);
      baseG.addColorStop(0, '#A53D5A');
      baseG.addColorStop(0.55, preset.baseHex);
      baseG.addColorStop(1, '#CE6F8A');
      pCtx.fillStyle = baseG;
      pCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);

      const mist = aCtx.createRadialGradient(
        NAIL_TEX_W * 0.5,
        NAIL_TEX_H * 0.25,
        10,
        NAIL_TEX_W * 0.5,
        NAIL_TEX_H * 0.25,
        NAIL_TEX_W * 0.56
      );
      mist.addColorStop(0, 'rgba(255, 224, 234, 0.34)');
      mist.addColorStop(1, 'rgba(255, 224, 234, 0)');
      aCtx.fillStyle = mist;
      aCtx.fillRect(0, 0, NAIL_TEX_W, NAIL_TEX_H);
    }

    return {
      shape: preset.shape,
      finish: preset.defaultFinish,
      cured: true,
      polishCanvas,
      artCanvas,
      glitterCanvas,
      charms: preset.charms,
      coverage: 96,
    };
  });
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const ArInteractivePreview: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nailsRef = useRef<NailRenderData[] | null>(null);

  const [selectedFinger, setSelectedFinger] = useState<number | null>(null);
  const [hoverFinger, setHoverFinger] = useState<number | null>(null);
  const [activeFinish, setActiveFinish] = useState<FinishType>('gloss');
  const [angleReadout, setAngleReadout] = useState<{ yawDeg: number; pitchDeg: number }>({
    yawDeg: 0,
    pitchDeg: 0,
  });

  const skin = useMemo(() => getSkinToneById('porcelain'), []);
  const poseFingers = useMemo(() => getPoseFingers('open'), []);

  // Live animation state kept inside a single ref for crisp 60fps canvas rendering
  const animRef = useRef({
    selectedFinger: null as number | null,
    hoverFinger: null as number | null,
    activeFinish: 'gloss' as FinishType,
    /** 0 = full AR hand, 1 = macro 3D close-up */
    closeupBlend: 0,
    /** Dynamic 360-degree flip demonstration animation */
    flipActive: false,
    flipStartMs: 0,
    flipDurationMs: 1750,
    /** Live 3D Euler angles (radians) in close-up view */
    yaw: 0,
    pitch: 0,
    /** Interactive pointer drag state in close-up view */
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragBaseYaw: 0,
    dragBasePitch: 0,
    manualYaw: 0,
    manualPitch: 0,
    manualOverrideUntilMs: 0,
    /** Subtle AR hand parallax from cursor hover */
    pointerNormX: 0,
    pointerNormY: 0,
    lastReadoutMs: 0,
  });

  const triggerFingerCloseup = useCallback((fingerIdx: number) => {
    const preset = SHOWCASE_PRESETS[fingerIdx] ?? SHOWCASE_PRESETS[2];
    const nails = nailsRef.current;
    const finishToUse = nails?.[fingerIdx]?.finish ?? preset.defaultFinish;

    setSelectedFinger(fingerIdx);
    setActiveFinish(finishToUse);

    const a = animRef.current;
    a.selectedFinger = fingerIdx;
    a.activeFinish = finishToUse;
    a.flipActive = true;
    a.flipStartMs = performance.now();
    a.flipDurationMs = 1750;
    a.manualOverrideUntilMs = 0;
    a.manualYaw = 0;
    a.manualPitch = 0;

    salonAudio.playCharmPlace();
  }, []);

  const triggerReplayFlip = useCallback(() => {
    const a = animRef.current;
    if (a.selectedFinger === null) {
      triggerFingerCloseup(2);
      return;
    }
    a.flipActive = true;
    a.flipStartMs = performance.now();
    a.flipDurationMs = 1750;
    a.manualOverrideUntilMs = 0;
    a.manualYaw = 0;
    a.manualPitch = 0;
    salonAudio.playClick(1.12);
  }, [triggerFingerCloseup]);

  const handleReturnFullHand = useCallback(() => {
    setSelectedFinger(null);
    const a = animRef.current;
    a.selectedFinger = null;
    a.flipActive = false;
    a.dragging = false;
    salonAudio.playClick(0.94);
  }, []);

  const handleSwitchFinish = useCallback((nextFinish: FinishType) => {
    setActiveFinish(nextFinish);
    const a = animRef.current;
    a.activeFinish = nextFinish;
    if (a.selectedFinger !== null && nailsRef.current?.[a.selectedFinger]) {
      nailsRef.current[a.selectedFinger].finish = nextFinish;
    }
    // Replay a subtle optical flip sweep so the new finish's light refraction is immediately showcased
    a.flipActive = true;
    a.flipStartMs = performance.now();
    a.flipDurationMs = 1350;
    a.manualOverrideUntilMs = 0;
    salonAudio.playClick(1.06);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && animRef.current.selectedFinger !== null) {
        e.preventDefault();
        handleReturnFullHand();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReturnFullHand]);

  // Main 60fps virtualized AR canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!nailsRef.current) {
      nailsRef.current = buildShowcaseNails();
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTs = performance.now();

    // Helper: compute world -> screen transform for Full Hand AR view
    const getHandViewTransform = (vw: number, vh: number) => {
      const scale = Math.min(vw / (WORLD_WIDTH * 0.54), vh / (WORLD_HEIGHT * 0.94));
      return {
        scale,
        anchorX: vw * 0.5,
        anchorY: vh * 0.57,
        camX: WORLD_WIDTH * 0.5,
        camY: WORLD_HEIGHT * 0.51,
      };
    };

    const drawMacroNail3DFlip = (
      ctx: CanvasRenderingContext2D,
      vw: number,
      vh: number,
      fingerIdx: number,
      yawRad: number,
      pitchRad: number,
      blendAlpha: number,
      nowSec: number
    ) => {
      const nails = nailsRef.current;
      if (!nails || !nails[fingerIdx]) return;
      const nail = nails[fingerIdx];
      const finger = poseFingers[fingerIdx] ?? poseFingers[2];
      const preset = SHOWCASE_PRESETS[fingerIdx] ?? SHOWCASE_PRESETS[2];

      const cx = vw * 0.5;
      const cy = vh * 0.49;
      const macroScale = Math.min(vw, vh) * 0.0068;

      const cosYaw = Math.cos(yawRad);
      const sinYaw = Math.sin(yawRad);
      const cosPitch = Math.cos(pitchRad);
      const sinPitch = Math.sin(pitchRad);
      const isFront = cosYaw >= 0;
      const absCosYaw = Math.max(0.055, Math.abs(cosYaw));

      ctx.save();
      ctx.globalAlpha = blendAlpha;

      // Soft AR optical studio halo behind the macro nail
      const stageHalo = ctx.createRadialGradient(
        cx - sinYaw * 32,
        cy - 20 - sinPitch * 22,
        12,
        cx,
        cy,
        Math.min(vw, vh) * 0.46
      );
      stageHalo.addColorStop(0, 'rgba(255, 252, 248, 0.95)');
      stageHalo.addColorStop(0.55, 'rgba(247, 236, 229, 0.72)');
      stageHalo.addColorStop(1, 'rgba(242, 229, 220, 0)');
      ctx.fillStyle = stageHalo;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(vw, vh) * 0.46, 0, Math.PI * 2);
      ctx.fill();

      // Delicate orbital axis reference ellipse
      ctx.save();
      ctx.translate(cx, cy + 92 * (macroScale / 2.6));
      ctx.strokeStyle = 'rgba(197, 152, 88, 0.28)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 96, 18, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Soft dynamic ground shadow reacting to 3D yaw & pitch
      const shadowRx = 44 + absCosYaw * 34;
      const shadowRy = 10 + Math.abs(sinPitch) * 6;
      const shG = ctx.createRadialGradient(
        sinYaw * 16,
        0,
        4,
        sinYaw * 16,
        0,
        shadowRx
      );
      shG.addColorStop(0, 'rgba(72, 46, 42, 0.2)');
      shG.addColorStop(1, 'rgba(72, 46, 42, 0)');
      ctx.fillStyle = shG;
      ctx.beginPath();
      ctx.ellipse(sinYaw * 16, 0, shadowRx, shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Create an upright virtual macro finger geometry centered at (0, 0)
      const nailW = finger.nailWidth * 1.08;
      const nailH = finger.nailHeight * 1.08;
      const virtualFinger = {
        ...finger,
        nailCenterX: 0,
        nailCenterY: 0,
        angleRad: 0,
        nailWidth: nailW,
        nailHeight: nailH,
        nailScaleX: 1,
        nailScaleY: 1,
      };

      const extrudeX = -sinYaw * 14 * (macroScale / 2.6);
      const extrudeY = sinPitch * 8 * (macroScale / 2.6);
      const skewY = sinYaw * sinPitch * 0.24;
      const skewX = -sinYaw * 0.08;

      ctx.save();
      ctx.translate(cx, cy);
      // Slight gentle levitation float in AR mode
      const floatY = reducedMotion ? 0 : Math.sin(nowSec * 1.9) * 3.5;
      ctx.translate(0, floatY);

      // 1) Sculpted 3D Gel Sidewall Extrusion Layer (visible whenever tilted)
      const edgeThickness = Math.abs(sinYaw);
      if (edgeThickness > 0.06) {
        const layers = 7;
        for (let k = layers; k >= 1; k--) {
          const frac = k / layers;
          ctx.save();
          ctx.translate(extrudeX * frac, extrudeY * frac);
          ctx.scale(macroScale, macroScale);
          ctx.transform(absCosYaw, skewY, skewX, cosPitch, 0, 0);
          traceNailPath(ctx, nail.shape, nailW, nailH);
          const rimL = k === layers ? 0.55 : 0.78;
          ctx.fillStyle = isFront
            ? `rgba(232, 206, 198, ${(0.28 + rimL * 0.22).toFixed(2)})`
            : `rgba(246, 224, 214, ${(0.3 + rimL * 0.22).toFixed(2)})`;
          ctx.fill();
          if (k === layers) {
            ctx.strokeStyle = 'rgba(255, 250, 245, 0.72)';
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 2) Main Projected 3D Nail Face (Front Coated Gel Surface OR Back Translucent Underside)
      ctx.save();
      ctx.scale(macroScale, macroScale);
      ctx.transform(absCosYaw, skewY, skewX, cosPitch, 0, 0);

      if (isFront) {
        // Subtle fingertip cushion silhouette tucked behind cuticle so nail feels natural
        ctx.save();
        const padGrad = ctx.createRadialGradient(0, nailH * 0.22, nailW * 0.1, 0, nailH * 0.28, nailW * 0.92);
        padGrad.addColorStop(0, skin.highlight);
        padGrad.addColorStop(0.62, skin.base);
        padGrad.addColorStop(1, skin.shadow);
        ctx.fillStyle = padGrad;
        ctx.beginPath();
        ctx.ellipse(0, nailH * 0.34, nailW * 0.66, nailH * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(164, 118, 102, 0.22)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();

        // Real photorealistic nail plate + coating texture + live sweeping specular light!
        const liveLightX = Math.max(-0.92, Math.min(0.92, -0.25 + sinYaw * 0.92));
        const liveLightY = Math.max(-0.85, Math.min(0.85, -0.32 + sinPitch * 0.65));

        drawNailPlate(
          ctx,
          virtualFinger,
          skin,
          nail.shape,
          nail.finish,
          true,
          nail.polishCanvas,
          nail.artCanvas,
          nail.glitterCanvas,
          nail.charms,
          sinYaw * 0.95,
          false,
          true,
          1.0,
          96,
          true,
          0.9,
          liveLightX * 0.65,
          liveLightY * 0.65,
          liveLightX,
          liveLightY,
          0.18
        );

        // Live Dynamic Studio Specular Ribbon sweeping across C-curve as angle rotates
        ctx.save();
        traceNailPath(ctx, nail.shape, nailW, nailH);
        ctx.clip();
        const sweepX = sinYaw * nailW * 0.78;
        const ribbonW = nailW * (nail.finish === 'matte' ? 0.55 : 0.34);
        const ribbonAlpha =
          nail.finish === 'matte'
            ? 0.14
            : nail.finish === 'cateye'
              ? 0.42
              : nail.finish === 'gloss' || nail.finish === 'dewdrop'
                ? 0.5
                : 0.36;
        const sweepG = ctx.createLinearGradient(
          sweepX - ribbonW,
          -nailH * 0.5,
          sweepX + ribbonW,
          nailH * 0.5
        );
        sweepG.addColorStop(0, 'rgba(255, 253, 250, 0)');
        sweepG.addColorStop(0.42, `rgba(255, 252, 248, ${(ribbonAlpha * 0.55).toFixed(3)})`);
        sweepG.addColorStop(0.5, `rgba(255, 255, 255, ${ribbonAlpha.toFixed(3)})`);
        sweepG.addColorStop(0.58, `rgba(255, 246, 238, ${(ribbonAlpha * 0.45).toFixed(3)})`);
        sweepG.addColorStop(1, 'rgba(255, 253, 250, 0)');
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = sweepG;
        ctx.fillRect(-nailW, -nailH, nailW * 2, nailH * 2);

        // Edge Fresnel rim glint when sharply angled
        const fresnelAlpha = Math.pow(1 - absCosYaw, 1.5) * 0.45;
        if (fresnelAlpha > 0.03) {
          ctx.globalCompositeOperation = 'source-over';
          traceNailPath(ctx, nail.shape, nailW, nailH);
          ctx.strokeStyle = `rgba(255, 252, 246, ${fresnelAlpha.toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // Back Face during 360° Flip: Sculpted Translucent Gel Underside & Fingertip Pad
        ctx.save();
        traceNailPath(ctx, nail.shape, nailW, nailH);
        const underG = ctx.createLinearGradient(0, -nailH * 0.55, 0, nailH * 0.55);
        underG.addColorStop(0, '#FFF6F0');
        underG.addColorStop(0.38, '#F6DFD5');
        underG.addColorStop(0.72, '#E9C5B9');
        underG.addColorStop(1, '#DDB3A4');
        ctx.fillStyle = underG;
        ctx.fill();

        // Subtle backlit jelly color transmission through the translucent free edge
        ctx.save();
        ctx.clip();
        const transG = ctx.createRadialGradient(
          -sinYaw * nailW * 0.25,
          -nailH * 0.2,
          2,
          0,
          -nailH * 0.1,
          nailH * 0.65
        );
        transG.addColorStop(0, `${preset.baseHex}88`);
        transG.addColorStop(0.6, `${preset.accentHex}38`);
        transG.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = transG;
        ctx.fillRect(-nailW, -nailH, nailW * 2, nailH * 2);

        // Inner C-curve arch concave shadow on nail underside
        const archShadow = ctx.createLinearGradient(-nailW * 0.5, 0, nailW * 0.5, 0);
        archShadow.addColorStop(0, 'rgba(128, 86, 74, 0.24)');
        archShadow.addColorStop(0.5, 'rgba(255, 250, 246, 0.22)');
        archShadow.addColorStop(1, 'rgba(128, 86, 74, 0.24)');
        ctx.fillStyle = archShadow;
        ctx.fillRect(-nailW, -nailH, nailW * 2, nailH * 2);

        // Soft hyponychium / fingertip pad contour tucked on lower underside
        const padUnder = ctx.createRadialGradient(0, nailH * 0.26, 2, 0, nailH * 0.3, nailW * 0.52);
        padUnder.addColorStop(0, skin.highlight);
        padUnder.addColorStop(0.7, skin.base);
        padUnder.addColorStop(1, 'rgba(218, 174, 158, 0)');
        ctx.fillStyle = padUnder;
        ctx.beginPath();
        ctx.ellipse(0, nailH * 0.26, nailW * 0.44, nailH * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        traceNailPath(ctx, nail.shape, nailW, nailH);
        ctx.strokeStyle = 'rgba(255, 250, 245, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();
      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const nowSec = now / 1000;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const vw = Math.max(260, rect.width);
      const vh = Math.max(280, rect.height);
      const targetW = Math.round(vw * dpr);
      const targetH = Math.round(vh * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(frame);
        return;
      }

      const a = animRef.current;
      const targetBlend = a.selectedFinger !== null ? 1 : 0;
      a.closeupBlend += (targetBlend - a.closeupBlend) * Math.min(1, dt * 11);
      if (Math.abs(a.closeupBlend - targetBlend) < 0.004) {
        a.closeupBlend = targetBlend;
      }

      // Compute live 3D yaw & pitch for close-up dynamic flip demonstration
      if (a.selectedFinger !== null) {
        let desiredYaw = 0;
        let desiredPitch = 0;

        if (a.dragging) {
          desiredYaw = a.manualYaw;
          desiredPitch = a.manualPitch;
        } else if (a.flipActive && !reducedMotion) {
          const rawT = (now - a.flipStartMs) / a.flipDurationMs;
          if (rawT >= 1) {
            a.flipActive = false;
            desiredYaw = Math.sin(nowSec * 1.15) * 0.62;
            desiredPitch = Math.cos(nowSec * 0.85) * 0.22;
          } else {
            // Smooth 360-degree dynamic exhibition flip with graceful pitch arc
            const eased = easeInOutCubic(rawT);
            desiredYaw = eased * Math.PI * 2;
            desiredPitch = Math.sin(eased * Math.PI * 2) * 0.28;
          }
        } else if (now < a.manualOverrideUntilMs) {
          desiredYaw = a.manualYaw;
          desiredPitch = a.manualPitch;
        } else if (!reducedMotion) {
          // Gentle continuous studio lighting sway revealing C-curve gloss & cat-eye sweep
          desiredYaw = Math.sin(nowSec * 1.15) * 0.62;
          desiredPitch = Math.cos(nowSec * 0.85) * 0.22;
        }

        if (a.flipActive && !a.dragging) {
          a.yaw = desiredYaw;
          a.pitch = desiredPitch;
        } else {
          a.yaw += (desiredYaw - a.yaw) * Math.min(1, dt * 12);
          a.pitch += (desiredPitch - a.pitch) * Math.min(1, dt * 12);
        }

        if (now - a.lastReadoutMs > 90) {
          a.lastReadoutMs = now;
          const normYaw = ((((a.yaw * 180) / Math.PI) % 360) + 540) % 360 - 180;
          const pitchDeg = Math.round((a.pitch * 180) / Math.PI);
          setAngleReadout({ yawDeg: Math.round(normYaw), pitchDeg });
        }
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      // Soft virtual AR studio mirror backdrop
      const bgGrad = ctx.createRadialGradient(
        vw * (0.48 + a.pointerNormX * 0.06),
        vh * (0.4 + a.pointerNormY * 0.05),
        20,
        vw * 0.5,
        vh * 0.5,
        Math.max(vw, vh) * 0.72
      );
      bgGrad.addColorStop(0, 'rgba(255, 253, 250, 0.94)');
      bgGrad.addColorStop(0.65, 'rgba(248, 240, 234, 0.88)');
      bgGrad.addColorStop(1, 'rgba(238, 226, 218, 0.86)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, vw, vh);

      // 1) Render Full Hand AR View (fades smoothly out when zooming into 3D close-up)
      if (a.closeupBlend < 0.98 && nailsRef.current) {
        const handAlpha = 1 - a.closeupBlend;
        const { scale, anchorX, anchorY, camX, camY } = getHandViewTransform(vw, vh);
        const parallaxX = reducedMotion ? 0 : a.pointerNormX * 8;
        const parallaxY = reducedMotion ? 0 : a.pointerNormY * 6;
        const zoomOutScale = scale * (1 + a.closeupBlend * 0.25);

        ctx.save();
        ctx.globalAlpha = handAlpha;
        ctx.translate(anchorX + parallaxX, anchorY + parallaxY);
        ctx.scale(zoomOutScale, zoomOutScale);
        ctx.translate(-camX, -camY);

        drawSculptedLadyHandAndNails(
          ctx,
          'open',
          skin,
          nailsRef.current,
          AR_ACCESSORIES,
          null,
          a.hoverFinger,
          nowSec,
          a.pointerNormX * 0.55,
          0.35,
          null,
          undefined,
          null,
          0.9,
          null,
          -0.32 + a.pointerNormX * 0.22,
          -0.38 + a.pointerNormY * 0.16,
          -0.32 + a.pointerNormX * 0.45,
          -0.34 + a.pointerNormY * 0.28,
          0.1
        );

        // Delicate AR optical target rings over the 5 clickable fingernails
        poseFingers.forEach((f, idx) => {
          const isHover = a.hoverFinger === idx;
          const isFeatured = idx === 2 && a.hoverFinger === null;
          const pulse = reducedMotion ? 0.5 : (Math.sin(nowSec * 2.6 + idx * 0.7) + 1) * 0.5;
          const ringR = Math.max(f.nailWidth, f.nailHeight) * (isHover ? 0.66 : 0.56);

          ctx.save();
          ctx.translate(f.nailCenterX, f.nailCenterY);
          ctx.strokeStyle = isHover
            ? 'rgba(199, 73, 108, 0.92)'
            : isFeatured
              ? `rgba(199, 73, 108, ${(0.34 + pulse * 0.34).toFixed(2)})`
              : 'rgba(197, 152, 88, 0.44)';
          ctx.lineWidth = isHover ? 2.6 : 1.7;
          ctx.setLineDash(isHover ? [] : [5, 5]);
          ctx.beginPath();
          ctx.arc(0, 0, ringR + (isFeatured ? pulse * 5 : 0), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          if (isHover) {
            // Subtle crisp corner ticks around hovered nail
            const tickR = ringR + 8;
            ctx.strokeStyle = 'rgba(199, 73, 108, 0.85)';
            ctx.lineWidth = 2.2;
            for (let k = 0; k < 4; k++) {
              const ang = (k * Math.PI) / 2 + Math.PI / 4;
              ctx.beginPath();
              ctx.moveTo(Math.cos(ang) * (tickR - 4), Math.sin(ang) * (tickR - 4));
              ctx.lineTo(Math.cos(ang) * (tickR + 4), Math.sin(ang) * (tickR + 4));
              ctx.stroke();
            }
          }
          ctx.restore();
        });

        ctx.restore();
      }

      // 2) Render Macro 3D Dynamic Flip Nail Showcase
      if (a.closeupBlend > 0.02 && a.selectedFinger !== null) {
        drawMacroNail3DFlip(
          ctx,
          vw,
          vh,
          a.selectedFinger,
          a.yaw,
          a.pitch,
          a.closeupBlend,
          nowSec
        );
      }

      // 3) Minimal architectural AR viewfinder registration brackets (subtle champagne hairlines)
      ctx.save();
      const pad = 14;
      const arm = 16;
      ctx.strokeStyle = 'rgba(194, 150, 96, 0.48)';
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      // Top-left
      ctx.beginPath();
      ctx.moveTo(pad, pad + arm);
      ctx.lineTo(pad, pad);
      ctx.lineTo(pad + arm, pad);
      // Top-right
      ctx.moveTo(vw - pad - arm, pad);
      ctx.lineTo(vw - pad, pad);
      ctx.lineTo(vw - pad, pad + arm);
      // Bottom-left
      ctx.moveTo(pad, vh - pad - arm);
      ctx.lineTo(pad, vh - pad);
      ctx.lineTo(pad + arm, vh - pad);
      // Bottom-right
      ctx.moveTo(vw - pad - arm, vh - pad);
      ctx.lineTo(vw - pad, vh - pad);
      ctx.lineTo(vw - pad, vh - pad - arm);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [poseFingers, skin]);

  // Hit-testing helper for Full Hand AR view
  const hitTestHandFinger = useCallback(
    (clientX: number, clientY: number): number | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const vw = Math.max(260, rect.width);
      const vh = Math.max(280, rect.height);
      const scale = Math.min(vw / (WORLD_WIDTH * 0.54), vh / (WORLD_HEIGHT * 0.94));
      const anchorX = vw * 0.5;
      const anchorY = vh * 0.57;
      const camX = WORLD_WIDTH * 0.5;
      const camY = WORLD_HEIGHT * 0.51;

      const wx = (sx - anchorX) / scale + camX;
      const wy = (sy - anchorY) / scale + camY;

      let bestIdx: number | null = null;
      let bestDist = Infinity;
      poseFingers.forEach((f, idx) => {
        const local = worldToNailLocal(f, wx, wy);
        // Generous hit radius around each nail & fingertip for effortless clicking
        const d = Math.hypot(local.nx / 0.85, (local.ny + 0.04) / 0.85);
        if (d <= 1.0 && d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      return bestIdx;
    },
    [poseFingers]
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    const a = animRef.current;
    a.pointerNormX = Math.max(-1, Math.min(1, nx));
    a.pointerNormY = Math.max(-1, Math.min(1, ny));

    if (a.selectedFinger !== null) {
      if (a.dragging) {
        const dx = e.clientX - a.dragStartX;
        const dy = e.clientY - a.dragStartY;
        a.manualYaw = a.dragBaseYaw + dx * 0.015;
        a.manualPitch = Math.max(-0.62, Math.min(0.62, a.dragBasePitch + dy * 0.01));
        a.manualOverrideUntilMs = performance.now() + 2600;
      }
      return;
    }

    const hit = hitTestHandFinger(e.clientX, e.clientY);
    if (hit !== a.hoverFinger) {
      a.hoverFinger = hit;
      setHoverFinger(hit);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const a = animRef.current;
    if (a.selectedFinger !== null) {
      e.currentTarget.setPointerCapture(e.pointerId);
      a.dragging = true;
      a.flipActive = false;
      a.dragStartX = e.clientX;
      a.dragStartY = e.clientY;
      a.dragBaseYaw = a.yaw;
      a.dragBasePitch = a.pitch;
      a.manualYaw = a.yaw;
      a.manualPitch = a.pitch;
      a.manualOverrideUntilMs = performance.now() + 3000;
      return;
    }

    const hit = hitTestHandFinger(e.clientX, e.clientY);
    if (hit !== null) {
      triggerFingerCloseup(hit);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const a = animRef.current;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (a.dragging) {
      const moved = Math.hypot(e.clientX - a.dragStartX, e.clientY - a.dragStartY);
      a.dragging = false;
      // A clean click on the close-up nail triggers a fresh 360° dynamic flip showcase!
      if (moved < 6) {
        triggerReplayFlip();
      }
    }
  };

  const handlePointerLeave = () => {
    const a = animRef.current;
    a.pointerNormX = 0;
    a.pointerNormY = 0;
    if (a.hoverFinger !== null) {
      a.hoverFinger = null;
      setHoverFinger(null);
    }
  };

  const activePreset =
    selectedFinger !== null ? SHOWCASE_PRESETS[selectedFinger] ?? SHOWCASE_PRESETS[2] : null;
  const hoveredPreset =
    hoverFinger !== null ? SHOWCASE_PRESETS[hoverFinger] ?? null : null;

  return (
    <section
      aria-label="AR 互动预览模型"
      className="w-full max-w-[460px] xl:max-w-[500px] bg-[#FFFDFB]/92 backdrop-blur-md border border-[#E5D7CC] rounded-2xl shadow-sm overflow-hidden flex flex-col"
    >
      {/* Clean Single-Line Header (zero static pill capsules) */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#EFE5DC]">
        <div className="flex items-center gap-2 min-w-0">
          <Scan className="w-4 h-4 text-[#C7496C] shrink-0" />
          <span className="text-xs font-semibold text-[#2E2220] whitespace-nowrap">
            AR 互动预览
          </span>
          <span className="text-[11px] text-[#857069] truncate">
            {activePreset
              ? `${activePreset.fullName} · ${activePreset.lookTitle} · ${getFinishLabel(activeFinish)}`
              : hoveredPreset
                ? `点击「${hoveredPreset.fullName}」查看 ${hoveredPreset.lookTitle} 翻转特写`
                : '虚拟光学镜面 · 点击手指触发特写翻转'}
          </span>
        </div>

        {selectedFinger !== null ? (
          <button
            type="button"
            onClick={handleReturnFullHand}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#E5D7CC] bg-white hover:bg-[#FAF4EE] text-[#4E3B36] text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>返回全手</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => triggerFingerCloseup(2)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#E5D7CC] bg-white hover:bg-[#FAF4EE] text-[#9E3554] text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCw className="w-3 h-3" />
            <span>特写演示</span>
          </button>
        )}
      </div>

      {/* Interactive Virtualized AR Viewport Canvas */}
      <div className="relative w-full h-[300px] sm:h-[340px] lg:h-[380px]">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          aria-label={
            activePreset
              ? `${activePreset.fullName}指甲特写动态翻转演示画布，可拖拽旋转角度`
              : 'AR 虚拟手部模型，点击任意手指进入指甲特写翻转演示'
          }
          className={`w-full h-full block touch-none ${
            selectedFinger !== null
              ? 'cursor-grab active:cursor-grabbing'
              : hoverFinger !== null
                ? 'cursor-pointer'
                : 'cursor-default'
          }`}
        />

        {/* Quiet unboxed bottom-center optical cue inside canvas */}
        <div className="pointer-events-none absolute bottom-3 inset-x-4 flex items-center justify-between text-[11px] text-[#7A645D]">
          {selectedFinger !== null ? (
            <>
              <span>点击或左右拖拽翻转 · 细察光影折射</span>
              <span className="font-mono tabular-nums text-[#8D7770]">
                偏航 {angleReadout.yawDeg >= 0 ? `+${angleReadout.yawDeg}` : angleReadout.yawDeg}° · 俯仰{' '}
                {angleReadout.pitchDeg >= 0 ? `+${angleReadout.pitchDeg}` : angleReadout.pitchDeg}°
              </span>
            </>
          ) : (
            <>
              <span>点击任意指尖 · 触发 3D 动态翻转特写</span>
              <span className="text-[#968079]">五指五款沙龙封层</span>
            </>
          )}
        </div>
      </div>

      {/* Bottom Interactive Controls: 5-Finger Selector + Finish Switcher (in close-up) */}
      <div className="px-3.5 py-2.5 border-t border-[#EFE5DC] bg-[#FDF9F6] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 flex-1 min-w-0" role="group" aria-label="选择预览手指">
            <button
              type="button"
              onClick={handleReturnFullHand}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedFinger === null
                  ? 'bg-[#2E2220] text-[#FFFDFB]'
                  : 'bg-[#F4EBE4] text-[#5C4944] hover:bg-[#EAE0D7]'
              }`}
            >
              <Hand className="w-3 h-3" />
              <span>全手</span>
            </button>
            {SHOWCASE_PRESETS.map((preset) => {
              const active = selectedFinger === preset.fingerIndex;
              return (
                <button
                  key={preset.fingerIndex}
                  type="button"
                  onClick={() => triggerFingerCloseup(preset.fingerIndex)}
                  title={`${preset.fullName} · ${preset.lookTitle}`}
                  className={`flex-1 inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
                    active
                      ? 'bg-[#C7496C] text-[#FFFDFB]'
                      : 'bg-white border border-[#E8DCD3] text-[#5B4843] hover:bg-[#F7EFE8]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: preset.baseHex }}
                  />
                  <span>{preset.shortName}</span>
                </button>
              );
            })}
          </div>

          {selectedFinger !== null && (
            <button
              type="button"
              onClick={triggerReplayFlip}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2E2220] hover:bg-[#433330] text-[#FFFDFB] text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCw className="w-3 h-3" />
              <span>翻转演示</span>
            </button>
          )}
        </div>

        {/* Live Coating Finish Comparison Bar when inspecting Close-Up Nail */}
        {selectedFinger !== null && (
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#EFE5DC]">
            <span className="text-[11px] text-[#7D6760] whitespace-nowrap shrink-0">涂层质感</span>
            <div className="flex items-center gap-1 overflow-x-auto salon-scroll">
              {FINISH_TYPES.map((f) => {
                const isSelected = activeFinish === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleSwitchFinish(f.id)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#FDF1F4] text-[#B3395B] border border-[#C7496C]/60 font-semibold'
                        : 'text-[#6A5650] hover:bg-[#F2E8E0] border border-transparent'
                    }`}
                  >
                    {f.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
