import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  FlaskConical,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { COLOR_LAB_MOODS } from '../game/colorLab';
import { ColorLabMoodId, ColorLabPalette, CustomSessionSwatch } from '../game/types';

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface HSV {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return { r: Number.isNaN(r) ? 232 : r, g: Number.isNaN(g) ? 130 : g, b: Number.isNaN(b) ? 156 : b };
  }
  if (clean.length !== 6) {
    return { r: 232, g: 130, b: 156 };
  }
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return { r: 232, g: 130, b: 156 };
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const rr = clampByte(r).toString(16).padStart(2, '0');
  const gg = clampByte(g).toString(16).padStart(2, '0');
  const bb = clampByte(b).toString(16).padStart(2, '0');
  return `#${rr}${gg}${bb}`.toUpperCase();
}

function rgbToHsv(r: number, g: number, b: number, fallbackHue = 340): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = fallbackHue;
  if (delta > 0.0001) {
    if (max === rn) {
      h = 60 * (((gn - bn) / delta) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / delta + 2);
    } else {
      h = 60 * ((rn - gn) / delta + 4);
    }
    if (h < 0) h += 360;
  }

  const s = max <= 0.0001 ? 0 : delta / max;
  const v = max;
  return { h, s, v };
}

function hsvToRgb(h: number, s: number, v: number): RGB {
  const hh = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;

  let rn = 0;
  let gn = 0;
  let bn = 0;

  if (hh < 60) {
    rn = c;
    gn = x;
  } else if (hh < 120) {
    rn = x;
    gn = c;
  } else if (hh < 180) {
    gn = c;
    bn = x;
  } else if (hh < 240) {
    gn = x;
    bn = c;
  } else if (hh < 300) {
    rn = x;
    bn = c;
  } else {
    rn = c;
    bn = x;
  }

  return {
    r: clampByte((rn + m) * 255),
    g: clampByte((gn + m) * 255),
    b: clampByte((bn + m) * 255),
  };
}

export type PaletteDrawerTab = 'picker' | 'lab';

interface FreeColorPaletteProps {
  liveHex: string;
  activeColorId: string;
  customSwatches: CustomSessionSwatch[];
  activeTab: PaletteDrawerTab;
  onChangeTab: (tab: PaletteDrawerTab) => void;
  colorLabPalette: ColorLabPalette;
  onSelectMood: (moodId: ColorLabMoodId) => void;
  onRemixMoodPalette: () => void;
  onToggleLabSwatchLock: (fingerIndex: number) => void;
  onPickLabSwatch: (hex: string, name: string) => void;
  onApplyLabToFiveFingers: () => void;
  onSaveLabPalette: () => void;
  onChangeLiveColor: (hex: string) => void;
  onSaveSwatch: (swatch: { r: number; g: number; b: number; hex: string }) => void;
  onSelectSwatch: (id: string) => void;
  onDeleteSwatch: (id: string) => void;
  onClose: () => void;
}

const MATRIX_W = 288;
const MATRIX_H = 148;
const HUE_W = 288;
const HUE_H = 16;

export const FreeColorPalette: React.FC<FreeColorPaletteProps> = ({
  liveHex,
  activeColorId,
  customSwatches,
  activeTab,
  onChangeTab,
  colorLabPalette,
  onSelectMood,
  onRemixMoodPalette,
  onToggleLabSwatchLock,
  onPickLabSwatch,
  onApplyLabToFiveFingers,
  onSaveLabPalette,
  onChangeLiveColor,
  onSaveSwatch,
  onSelectSwatch,
  onDeleteSwatch,
  onClose,
}) => {
  const matrixCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hueCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const initialRgb = hexToRgb(liveHex);
  const initialHsv = rgbToHsv(initialRgb.r, initialRgb.g, initialRgb.b, 345);

  const [rgb, setRgb] = useState<RGB>(initialRgb);
  const [hsv, setHsv] = useState<HSV>(initialHsv);
  const huePreserveRef = useRef<number>(initialHsv.h);
  const lastEmittedHexRef = useRef<string>(rgbToHex(initialRgb.r, initialRgb.g, initialRgb.b));

  // Sync internal RGB/HSV only when liveHex changes externally (e.g., clicking a preset or saved swatch)
  useEffect(() => {
    const incoming = liveHex.toUpperCase();
    if (incoming === lastEmittedHexRef.current) return;
    lastEmittedHexRef.current = incoming;
    const nextRgb = hexToRgb(incoming);
    const nextHsv = rgbToHsv(nextRgb.r, nextRgb.g, nextRgb.b, huePreserveRef.current);
    if (nextHsv.s > 0.01 && nextHsv.v > 0.01) {
      huePreserveRef.current = nextHsv.h;
    }
    setRgb(nextRgb);
    setHsv(nextHsv);
  }, [liveHex]);

  // Render 2D HSV Saturation × Value Color Matrix onto <canvas>
  useEffect(() => {
    if (activeTab !== 'picker') return;
    const canvas = matrixCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(MATRIX_W * dpr);
    const targetH = Math.round(MATRIX_H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, MATRIX_W, MATRIX_H);

    // Base pure hue fill
    const pureHue = hsvToRgb(hsv.h, 1, 1);
    ctx.fillStyle = rgbToHex(pureHue.r, pureHue.g, pureHue.b);
    ctx.fillRect(0, 0, MATRIX_W, MATRIX_H);

    // Horizontal saturation gradient: white -> transparent
    const satGrad = ctx.createLinearGradient(0, 0, MATRIX_W, 0);
    satGrad.addColorStop(0, 'rgba(255,255,255,1)');
    satGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = satGrad;
    ctx.fillRect(0, 0, MATRIX_W, MATRIX_H);

    // Vertical value gradient: transparent -> black
    const valGrad = ctx.createLinearGradient(0, 0, 0, MATRIX_H);
    valGrad.addColorStop(0, 'rgba(0,0,0,0)');
    valGrad.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = valGrad;
    ctx.fillRect(0, 0, MATRIX_W, MATRIX_H);

    // Draw crisp dual-ring selector reticle at (s, 1 - v)
    const cx = Math.max(6, Math.min(MATRIX_W - 6, hsv.s * MATRIX_W));
    const cy = Math.max(6, Math.min(MATRIX_H - 6, (1 - hsv.v) * MATRIX_H));

    ctx.beginPath();
    ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = rgbToHex(rgb.r, rgb.g, rgb.b);
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 8.8, 0, Math.PI * 2);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(46, 34, 32, 0.72)';
    ctx.stroke();

    ctx.restore();
  }, [hsv, rgb, activeTab]);

  // Render full 360° Hue Spectrum bar onto <canvas>
  useEffect(() => {
    if (activeTab !== 'picker') return;
    const canvas = hueCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(HUE_W * dpr);
    const targetH = Math.round(HUE_H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, HUE_W, HUE_H);

    const grad = ctx.createLinearGradient(0, 0, HUE_W, 0);
    grad.addColorStop(0, '#FF0000');
    grad.addColorStop(1 / 6, '#FFFF00');
    grad.addColorStop(2 / 6, '#00FF00');
    grad.addColorStop(3 / 6, '#00FFFF');
    grad.addColorStop(4 / 6, '#0000FF');
    grad.addColorStop(5 / 6, '#FF00FF');
    grad.addColorStop(1, '#FF0000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, HUE_W, HUE_H);

    // Hue thumb indicator
    const tx = Math.max(5, Math.min(HUE_W - 5, (hsv.h / 360) * HUE_W));
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = 'rgba(46, 34, 32, 0.78)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(tx - 4, 1.5, 8, HUE_H - 3, 3);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }, [hsv.h, activeTab]);

  const applyHsv = useCallback(
    (nextHsv: HSV) => {
      huePreserveRef.current = nextHsv.h;
      const nextRgb = hsvToRgb(nextHsv.h, nextHsv.s, nextHsv.v);
      const nextHex = rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b);
      lastEmittedHexRef.current = nextHex;
      setHsv(nextHsv);
      setRgb(nextRgb);
      onChangeLiveColor(nextHex);
    },
    [onChangeLiveColor]
  );

  const applyRgbChannel = useCallback(
    (channel: keyof RGB, rawValue: number) => {
      const val = clampByte(rawValue);
      const nextRgb: RGB = { ...rgb, [channel]: val };
      const nextHsv = rgbToHsv(nextRgb.r, nextRgb.g, nextRgb.b, huePreserveRef.current);
      if (nextHsv.s > 0.01 && nextHsv.v > 0.01) {
        huePreserveRef.current = nextHsv.h;
      }
      const nextHex = rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b);
      lastEmittedHexRef.current = nextHex;
      setRgb(nextRgb);
      setHsv(nextHsv);
      onChangeLiveColor(nextHex);
    },
    [rgb, onChangeLiveColor]
  );

  const pickMatrixAt = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = matrixCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const ny = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
      applyHsv({ h: huePreserveRef.current, s: nx, v: 1 - ny });
    },
    [applyHsv]
  );

  const pickHueAt = useCallback(
    (clientX: number) => {
      const canvas = hueCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const nextHue = nx * 360;
      applyHsv({ h: nextHue, s: hsv.s, v: hsv.v });
    },
    [applyHsv, hsv.s, hsv.v]
  );

  const handleMatrixPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pickMatrixAt(e.clientX, e.clientY);
  };

  const handleMatrixPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    pickMatrixAt(e.clientX, e.clientY);
  };

  const handleMatrixPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleHuePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pickHueAt(e.clientX);
  };

  const handleHuePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    pickHueAt(e.clientX);
  };

  const handleHuePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const currentHex = rgbToHex(rgb.r, rgb.g, rgb.b);
  const alreadySaved = customSwatches.some((s) => s.hex.toUpperCase() === currentHex);

  const sliderConfigs: {
    key: keyof RGB;
    label: string;
    value: number;
    trackBg: string;
    accentText: string;
  }[] = [
    {
      key: 'r',
      label: 'R',
      value: rgb.r,
      trackBg: `linear-gradient(to right, rgb(0, ${rgb.g}, ${rgb.b}), rgb(255, ${rgb.g}, ${rgb.b}))`,
      accentText: 'text-[#B4384E]',
    },
    {
      key: 'g',
      label: 'G',
      value: rgb.g,
      trackBg: `linear-gradient(to right, rgb(${rgb.r}, 0, ${rgb.b}), rgb(${rgb.r}, 255, ${rgb.b}))`,
      accentText: 'text-[#2E7D55]',
    },
    {
      key: 'b',
      label: 'B',
      value: rgb.b,
      trackBg: `linear-gradient(to right, rgb(${rgb.r}, ${rgb.g}, 0), rgb(${rgb.r}, ${rgb.g}, 255))`,
      accentText: 'text-[#3B62A8]',
    },
  ];

  const allLabSaved = colorLabPalette.swatches.every((sw) =>
    customSwatches.some((cs) => cs.hex.toUpperCase() === sw.hex.toUpperCase())
  );

  return (
    <div
      className="pointer-events-auto bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl shadow-md w-[328px] max-w-[calc(100vw-24px)] overflow-hidden"
      role="dialog"
      aria-label={activeTab === 'lab' ? '配色实验室' : '自由调色板'}
    >
      {/* Panel Header with Mode Switcher */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#F0E6DE]">
        <div
          className="flex items-center gap-1 bg-[#F5EDE6] p-0.5 rounded-lg"
          role="tablist"
          aria-label="调色模式切换"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'picker'}
            onClick={() => onChangeTab('picker')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'picker'
                ? 'bg-[#FFFDFB] text-[#2E2220] shadow-xs font-semibold'
                : 'text-[#77625C] hover:text-[#2E2220]'
            }`}
          >
            <Palette className="w-3.5 h-3.5 text-[#C7496C]" />
            <span>自由调色</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'lab'}
            onClick={() => onChangeTab('lab')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'lab'
                ? 'bg-[#FFFDFB] text-[#2E2220] shadow-xs font-semibold'
                : 'text-[#77625C] hover:text-[#2E2220]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5 text-[#C7496C]" />
            <span>配色实验室</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="收回调色板"
          aria-label="收回调色板"
          className="p-1 rounded-md text-[#7B6660] hover:bg-[#F5ECE5] hover:text-[#2E2220] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Body */}
      {activeTab === 'lab' ? (
        <div className="p-3.5 space-y-3">
          {/* Mood Selector (3x2 grid) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#7A655F]">
              <span className="font-semibold text-[#3C2C28]">选择心情主题</span>
              <span>点击生成五指和谐调色盘</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="心情主题选择">
              {COLOR_LAB_MOODS.map((mood) => {
                const selected = mood.id === colorLabPalette.moodId;
                return (
                  <button
                    key={mood.id}
                    type="button"
                    onClick={() => onSelectMood(mood.id)}
                    className={`flex flex-col items-start gap-1 px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#C7496C] bg-[#FDF3F6] text-[#2E2220]'
                        : 'border-[#EAE0D7] bg-white text-[#5B4843] hover:border-[#D4BEB2] hover:bg-[#FAF5F0]'
                    }`}
                  >
                    <span className="text-[11px] font-semibold whitespace-nowrap leading-tight">
                      {mood.name}
                    </span>
                    <span className="flex items-center w-full h-1.5 rounded-full overflow-hidden border border-black/10">
                      {mood.previewHexes.map((hex, i) => (
                        <span
                          key={i}
                          className="flex-1 h-full"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mood Tagline & Harmony Rule (clean unboxed metadata) */}
          <div className="pt-2 border-t border-[#F0E6DE] space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#2E2220] whitespace-nowrap">
                {colorLabPalette.moodName} · 五色和谐方案
              </span>
              <span className="text-[11px] text-[#8B7670] tabular-nums whitespace-nowrap">
                {colorLabPalette.variationSeed === 0
                  ? '经典配方'
                  : `灵感 #${colorLabPalette.variationSeed + 1}`}
              </span>
            </div>
            <p className="text-[11px] text-[#78635D] leading-relaxed">
              {colorLabPalette.harmonyNote}
            </p>
          </div>

          {/* 5-Color Harmonious Swatch Strip (mapped to Thumb -> Pinky) */}
          <div className="grid grid-cols-5 gap-1.5">
            {colorLabPalette.swatches.map((swatch) => {
              const isPicked = currentHex === swatch.hex.toUpperCase();
              return (
                <div
                  key={swatch.fingerIndex}
                  className={`flex flex-col rounded-lg border overflow-hidden transition-colors ${
                    isPicked
                      ? 'border-[#C7496C] ring-1 ring-[#C7496C]/35 bg-[#FDF5F7]'
                      : 'border-[#E6D9CF] bg-white hover:border-[#D2BDB0]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onPickLabSwatch(swatch.hex, `${colorLabPalette.moodName}·${swatch.name}`)}
                    title={`${swatch.fingerLabel}（${swatch.roleLabel}）· ${swatch.name} ${swatch.hex}，点击取色`}
                    className="relative w-full h-14 cursor-pointer focus-visible:outline-none group"
                    style={{ backgroundColor: swatch.hex }}
                  >
                    <span className="sr-only">
                      选择{swatch.fingerLabel}配色 {swatch.name} {swatch.hex}
                    </span>
                    {isPicked && (
                      <span className="absolute inset-x-0 bottom-1 mx-auto w-4 h-4 rounded-full bg-white/90 text-[#C7496C] flex items-center justify-center shadow-xs">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </button>

                  <div className="px-1 py-1.5 flex flex-col items-center gap-0.5 text-center">
                    <div className="flex items-center justify-between w-full px-0.5">
                      <span className="text-[10px] font-semibold text-[#3C2C28] whitespace-nowrap">
                        {swatch.fingerLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleLabSwatchLock(swatch.fingerIndex)}
                        title={swatch.locked ? '解锁此色（换一组时同步更新）' : '锁定此色（换一组时保留）'}
                        aria-label={swatch.locked ? `解锁${swatch.fingerLabel}颜色` : `锁定${swatch.fingerLabel}颜色`}
                        className={`p-0.5 rounded transition-colors cursor-pointer ${
                          swatch.locked
                            ? 'text-[#C7496C] bg-[#FCEBF0]'
                            : 'text-[#A08B84] hover:text-[#4F3C37]'
                        }`}
                      >
                        {swatch.locked ? (
                          <Lock className="w-2.5 h-2.5" />
                        ) : (
                          <Unlock className="w-2.5 h-2.5" />
                        )}
                      </button>
                    </div>
                    <span className="text-[10px] text-[#7F6A63] truncate w-full">
                      {swatch.roleLabel}
                    </span>
                    <span className="text-[9px] font-mono text-[#96817A] tabular-nums">
                      {swatch.hex.slice(1)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-[#8A756E] leading-relaxed">
            点击任意色块直接蘸取并可切回“自由调色”微调，或锁定心仪单色后重新生成其余配色。
          </p>

          {/* Action Bar: Remix + Save 5 Swatches + One-Click Apply to 5 Fingers */}
          <div className="pt-2 border-t border-[#F0E6DE] space-y-2">
            <button
              type="button"
              onClick={onApplyLabToFiveFingers}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>一键五指和谐试色</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onRemixMoodPalette}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5D7CC] bg-white hover:bg-[#FAF4EE] text-[#3C2C28] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#8A716A]" />
                <span>换一组灵感</span>
              </button>
              <button
                type="button"
                onClick={onSaveLabPalette}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5D7CC] bg-white hover:bg-[#FAF4EE] text-[#3C2C28] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                {allLabSaved ? (
                  <Check className="w-3.5 h-3.5 text-[#2E7D55]" />
                ) : (
                  <Plus className="w-3.5 h-3.5 text-[#C7496C]" />
                )}
                <span>{allLabSaved ? '已存入色卡' : '整组存色卡'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-3.5 space-y-3">
          {/* <canvas> 2D Color Matrix */}
          <div className="space-y-2">
          <canvas
            ref={matrixCanvasRef}
            onPointerDown={handleMatrixPointerDown}
            onPointerMove={handleMatrixPointerMove}
            onPointerUp={handleMatrixPointerUp}
            onPointerCancel={handleMatrixPointerUp}
            aria-label="色彩矩阵取色画布"
            className="w-full h-[148px] rounded-lg border border-[#DECFC4] cursor-crosshair touch-none block"
          />
          {/* <canvas> Hue Spectrum Strip */}
          <canvas
            ref={hueCanvasRef}
            onPointerDown={handleHuePointerDown}
            onPointerMove={handleHuePointerMove}
            onPointerUp={handleHuePointerUp}
            onPointerCancel={handleHuePointerUp}
            aria-label="色相光谱条"
            className="w-full h-4 rounded-md border border-[#DECFC4] cursor-ew-resize touch-none block"
          />
        </div>

        {/* RGB Precision Sliders */}
        <div className="space-y-2">
          {sliderConfigs.map((ch) => (
            <div key={ch.key} className="flex items-center gap-2.5">
              <span className={`w-4 text-xs font-semibold font-mono ${ch.accentText} shrink-0`}>
                {ch.label}
              </span>
              <div className="relative flex-1 flex items-center h-5">
                <div
                  className="absolute inset-x-0 h-2 rounded-full border border-black/10 pointer-events-none"
                  style={{ background: ch.trackBg }}
                />
                <input
                  type="range"
                  min={0}
                  max={255}
                  step={1}
                  value={ch.value}
                  onChange={(e) => applyRgbChannel(ch.key, Number(e.target.value))}
                  aria-label={`${ch.label} 通道数值`}
                  className="relative w-full h-4 bg-transparent appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#FFFDFB] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#2E2220] [&::-webkit-slider-thumb]:shadow-xs [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[#FFFDFB] [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#2E2220]"
                />
              </div>
              <span className="w-8 text-right text-xs font-mono font-medium text-[#2E2220] tabular-nums shrink-0">
                {ch.value}
              </span>
            </div>
          ))}
        </div>

        {/* Live Color Preview + Save to Session Swatches */}
        <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-[#F0E6DE]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-9 h-9 rounded-lg border border-black/15 shadow-inner shrink-0"
              style={{ backgroundColor: currentHex }}
            />
            <div className="min-w-0">
              <div className="text-xs font-mono font-semibold text-[#2E2220] tabular-nums">
                {currentHex}
              </div>
              <div className="text-[11px] font-mono text-[#846F68] tabular-nums">
                RGB({rgb.r}, {rgb.g}, {rgb.b})
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSaveSwatch({ r: rgb.r, g: rgb.g, b: rgb.b, hex: currentHex })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {alreadySaved ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{alreadySaved ? '已存色卡' : '保存临时色卡'}</span>
          </button>
        </div>

        {/* Session Temporary Swatches Tray */}
        <div className="pt-2 border-t border-[#F0E6DE] space-y-2">
          <div className="flex items-center justify-between text-[11px] text-[#7A655F]">
            <span className="font-medium text-[#4E3B36]">本次会话色卡</span>
            <span className="tabular-nums">{customSwatches.length} / 16</span>
          </div>

          {customSwatches.length === 0 ? (
            <p className="text-[11px] text-[#8E7972] leading-relaxed">
              点击或拖动色盘与 RGB 滑块调配专属甲油色，保存后可随时一键取色。
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 max-h-[96px] overflow-y-auto salon-scroll pr-0.5">
              {customSwatches.map((swatch) => {
                const isSelected = activeColorId === swatch.id;
                return (
                  <div
                    key={swatch.id}
                    className={`group relative flex items-center gap-1.5 px-1.5 py-1 rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-[#C7496C] bg-[#FDF3F6]'
                        : 'border-[#EAE0D7] bg-white hover:border-[#D4BEB2]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSwatch(swatch.id)}
                      title={`${swatch.name} · ${swatch.hex}`}
                      className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <span className="text-[10px] font-mono text-[#4B3A36] truncate tabular-nums">
                        {swatch.hex.slice(1)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSwatch(swatch.id);
                      }}
                      title={`移除 ${swatch.name}`}
                      aria-label={`移除 ${swatch.name}`}
                      className="opacity-60 group-hover:opacity-100 p-0.5 rounded text-[#8E7770] hover:text-[#A93858] transition-opacity cursor-pointer shrink-0"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
};
