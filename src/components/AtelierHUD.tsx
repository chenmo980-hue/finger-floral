import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Blend,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudRain,
  Coins,
  Copy,
  Droplets,
  Eraser,
  FlaskConical,
  Gauge,
  Gem,
  Gift,
  Hand,
  Layers,
  Lock,
  MapPin,
  Paintbrush,
  Palette,
  PenTool,
  Plus,
  RefreshCw,
  Scissors,
  Settings,
  SlidersHorizontal,
  Sparkles,
  SprayCan,
  Store,
  Sun,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FreeColorPalette, PaletteDrawerTab } from './FreeColorPalette';
import { CAREER_ASSETS } from '../game/careerData';
import { CareerOrder, CareerRequirementCheck } from '../game/careerTypes';
import { COLOR_LAB_MOODS } from '../game/colorLab';
import {
  ALL_SEASONAL_STICKERS,
  BRACELET_CATALOG,
  CHARM_CATALOG,
  COLOR_COLLECTIONS,
  FINGER_NAMES,
  FINGER_YOGA_STEPS,
  FINISH_TYPES,
  GLITTER_COLORS,
  HAND_POSES,
  NAIL_SHAPES,
  POLISH_COLORS,
  POLISH_OVERLAY_TEXTURES,
  RING_CATALOG,
  SEASONAL_STICKER_PACKS,
  SKIN_TONES,
  getCharmLabel,
  getColorById,
  getFinishLabel,
  getShapeLabel,
} from '../game/catalog';
import {
  BraceletId,
  CharmType,
  ColorCollectionId,
  ColorLabMoodId,
  ColorLabPalette,
  CustomSessionSwatch,
  FestivalEventConfig,
  FinishType,
  GameMode,
  GradientScope,
  GradientStyle,
  HandAccessories,
  HandCareState,
  HandPose,
  MeteorologicalSeason,
  NailShape,
  NailSummary,
  PolishOverlayType,
  RingStyleId,
  SalonOrder,
  SeasonalDropResult,
  SeasonalStickerCollection,
  SeasonalStickerPack,
  SeasonId,
  SkinToneId,
  ToolType,
  WeatherKind,
  WeatherRegionId,
} from '../game/types';
import {
  SEASON_OPTIONS,
  WEATHER_OPTIONS,
  WEATHER_REGIONS,
  WeatherEnvironment,
} from '../game/weatherSystem';

type DockPanel = 'care' | 'shape' | 'finish' | Exclude<ToolType, 'cream' | 'oil' | 'exfoliate' | 'yoga'>;

const SHAPE_PREVIEW_NOTES: Record<NailShape, { tipStyle: string; silhouetteNote: string }> = {
  almond: {
    tipStyle: '柔弧收窄',
    silhouetteNote: '两侧向指尖自然收拢，柔和修饰并拉长手型比例',
  },
  coffin: {
    tipStyle: '平直梯尖',
    silhouetteNote: '侧缘内收搭配平切甲尖，法式微笑线与饰品空间充裕',
  },
  squoval: {
    tipStyle: '圆角平缘',
    silhouetteNote: '方甲轮廓搭配柔润磨圆边角，稳固耐看、日常百搭',
  },
  round: {
    tipStyle: '贴肤圆弧',
    silhouetteNote: '顺应指腹自然弧度修剪短缘，轻盈甜美不易勾折',
  },
  stiletto: {
    tipStyle: '锐利尖弧',
    silhouetteNote: '大幅收尖延伸自由缘轮廓，打造纤细张扬的舞台气场',
  },
};

const SHAPE_PREVIEW_POPOVER_W = 296;

interface AtelierHUDProps {
  mode: GameMode;
  order: SalonOrder | null;
  orderIndex: number;
  totalOrders: number;
  coins: number;
  skinToneId: SkinToneId;
  onChangeSkinTone: (id: SkinToneId) => void;
  handPose: HandPose;
  onChangeHandPose: (pose: HandPose) => void;
  yogaPosesUnlocked: boolean;
  onRestartYoga: () => void;
  accessories: HandAccessories;
  onChangeBracelet: (id: BraceletId) => void;
  onChangeRing: (fingerIndex: number, style: RingStyleId) => void;
  handCare: HandCareState;
  textureIntensity: number;
  onChangeTextureIntensity: (value: number) => void;
  weatherEnv: WeatherEnvironment;
  onChangeWeatherRegion: (regionId: WeatherRegionId) => void;
  onChangeWeather: (weather: WeatherKind | null) => void;
  onChangeSeason: (season: MeteorologicalSeason | null) => void;
  activeFestivalEvent: FestivalEventConfig;
  onOpenFestivalPrompt: () => void;
  onOpenFestivalDrop: (season: MeteorologicalSeason) => void;
  openFestivalAlbumSignal?: number;
  macroUltra: boolean;
  onToggleMacroUltra: () => void;
  focusedFinger: number | null;
  onFocusFinger: (idx: number | null) => void;
  summaries: NailSummary[];
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  activeColorId: string;
  activeColorHex: string;
  activeColorName: string;
  onSelectColorId: (id: string) => void;
  activePolishOverlay: PolishOverlayType;
  onSelectPolishOverlay: (overlay: PolishOverlayType) => void;
  onApplyPolishOverlay: (applyAll: boolean) => void;
  gradientColorAId: string;
  gradientColorAHex: string;
  gradientColorAName: string;
  gradientColorBId: string;
  gradientColorBHex: string;
  gradientColorBName: string;
  gradientActiveSlot: 'a' | 'b';
  onSelectGradientSlot: (slot: 'a' | 'b') => void;
  onSwapGradientColors: () => void;
  gradientStyle: GradientStyle;
  onChangeGradientStyle: (style: GradientStyle) => void;
  gradientScope: GradientScope;
  onChangeGradientScope: (scope: GradientScope) => void;
  customSwatches: CustomSessionSwatch[];
  customLiveHex: string;
  onChangeCustomLiveColor: (hex: string) => void;
  onSaveCustomSwatch: (swatch: { r: number; g: number; b: number; hex: string }) => void;
  onDeleteCustomSwatch: (id: string) => void;
  colorLabPalette: ColorLabPalette;
  onSelectColorLabMood: (moodId: ColorLabMoodId) => void;
  onRemixColorLab: () => void;
  onToggleColorLabLock: (fingerIndex: number) => void;
  onPickColorLabSwatch: (hex: string, name: string) => void;
  onApplyColorLabToFiveFingers: () => void;
  onSaveColorLabPalette: () => void;
  activeGlitterId: string;
  onSelectGlitterId: (id: string) => void;
  activeCharm: CharmType;
  onSelectCharm: (charm: CharmType) => void;
  currentSeasonPack: SeasonalStickerPack;
  seasonalCollection: SeasonalStickerCollection;
  latestSeasonalDrop: SeasonalDropResult | null;
  onOpenSeasonalPack: (packId: SeasonId) => void;
  brushSize: 'sm' | 'md' | 'lg';
  onChangeBrushSize: (size: 'sm' | 'md' | 'lg') => void;
  airbrushSpread: number;
  onChangeAirbrushSpread: (value: number) => void;
  airbrushDensity: number;
  onChangeAirbrushDensity: (value: number) => void;
  airbrushPressureEnabled: boolean;
  onToggleAirbrushPressure: () => void;
  hardwarePressureDetected: boolean;
  onApplyShape: (shape: NailShape, applyAll: boolean) => void;
  onRenderShapePreview?: (
    canvas: HTMLCanvasElement,
    fingerIndex: number,
    candidateShape: NailShape
  ) => void;
  onApplyFinish: (finish: FinishType, applyAll: boolean) => void;
  onQuickFill: (applyAll: boolean) => void;
  onCloneToAll: () => void;
  onClearFinger: (fingerIndex: number | null) => void;
  onUndo: () => void;
  undoCount?: number;
  onUvCure: () => void;
  isUvCuring: boolean;
  onFinishOrder: () => void;
  onExportPhoto: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  toastText: string | null;
  careerOrder?: CareerOrder | null;
  careerChecks?: CareerRequirementCheck[];
  careerReputation?: number;
  careerDay?: number;
  careerShopLevel?: number;
  onBackToLobby?: () => void;
}

function PoseMiniIcon({ pose, active }: { pose: HandPose; active: boolean }) {
  const stroke = active ? '#FFFDFB' : '#5D4944';
  const fill = active ? 'rgba(255,253,251,0.22)' : 'rgba(227,209,198,0.28)';
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      {pose === 'open' && (
        <path
          d="M6.5 14 L5 9.5 M9 11.5 L8.2 5.2 M12 11 L12 4.2 M15 11.5 L15.8 5.4 M17.5 13 L19 8.2 M6.5 14 C6.5 18 9 20 12 20 C15.5 20 17.8 17.8 17.5 13"
          fill="none"
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {pose === 'fist' && (
        <path
          d="M7 11 C7 8.5 17 8.5 17 11 L17 15 C17 18.2 14.8 20 12 20 C9.2 20 7 18.2 7 15 Z M9.5 10.5 L9.5 13.5 M12 10 L12 13.5 M14.5 10.5 L14.5 13.5 M6.5 14 C5.2 13.4 5.5 11.2 7.2 11.2"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {pose === 'heart' && (
        <>
          <path
            d="M12 10.2 C10.4 7.8 7.5 8.5 7.8 10.8 C8 12.6 10.5 14 12 15.2 C13.5 14 16 12.6 16.2 10.8 C16.5 8.5 13.6 7.8 12 10.2 Z"
            fill={active ? '#FFE2EC' : '#F3C7D5'}
            stroke={stroke}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M9 16.2 L12 19.5 L15 16.2"
            fill="none"
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {pose === 'lotus' && (
        <>
          <path
            d="M12 5 C10 8.5 9.6 12 12 15.5 C14.4 12 14 8.5 12 5 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M12 15.5 C8.4 14.4 6.2 11.4 5.5 8.2 C7.8 9.2 9.8 11.2 11.2 14.2 M12 15.5 C15.6 14.4 17.8 11.4 18.5 8.2 C16.2 9.2 14.2 11.2 12.8 14.2 M7.5 18.5 Q12 16.4 16.5 18.5"
            fill="none"
            stroke={stroke}
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {pose === 'swan' && (
        <>
          <path
            d="M6.5 17.5 C8.2 14 10.5 13.4 13.5 13.8 C15.8 14.1 17.6 12.4 17.2 9.8 C16.8 7.5 14.4 6.2 12.5 7.4 C11.4 8.1 11.5 9.6 12.8 10.2"
            fill="none"
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5.5 18.8 Q11.5 16.8 18.5 18.6"
            fill="none"
            stroke={stroke}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

function RingMiniIcon({ style, active }: { style: RingStyleId; active: boolean }) {
  const stroke = active ? '#FFFDFB' : '#8A6752';
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      {style === 'none' && (
        <>
          <circle cx="12" cy="12" r="7" fill="none" stroke={stroke} strokeWidth="1.4" strokeDasharray="2.5 2.5" />
          <path d="M7.5 16.5 L16.5 7.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {style === 'solitaire' && (
        <>
          <circle cx="12" cy="14" r="6" fill="none" stroke={active ? '#FFE6C4' : '#CFA063'} strokeWidth="1.7" />
          <polygon points="12,3.5 15.2,7 12,10 8.8,7" fill={active ? '#FFFFFF' : '#EBF5FF'} stroke={stroke} strokeWidth="1" />
        </>
      )}
      {style === 'pearl-crown' && (
        <>
          <circle cx="12" cy="14" r="6" fill="none" stroke={active ? '#FFE6C4' : '#D5A76B'} strokeWidth="1.5" />
          <circle cx="12" cy="7.5" r="3.4" fill="#FAF2EC" stroke="#C8B0A0" strokeWidth="1" />
          <circle cx="11" cy="6.6" r="1" fill="#FFFFFF" />
        </>
      )}
      {style === 'ruby-bow' && (
        <>
          <circle cx="12" cy="14.5" r="5.6" fill="none" stroke={active ? '#FFE6C4' : '#D29B7B'} strokeWidth="1.5" />
          <path
            d="M12 8.5 C9.2 6.2 6.8 7.5 7.2 9.4 C7.5 10.8 9.8 10.2 12 9.3 C14.2 10.2 16.5 10.8 16.8 9.4 C17.2 7.5 14.8 6.2 12 8.5 Z"
            fill="#E3597E"
            stroke={active ? '#FFFDFB' : '#B5385A'}
            strokeWidth="0.9"
          />
        </>
      )}
      {style === 'jade-gold' && (
        <>
          <circle cx="12" cy="14" r="6" fill="none" stroke={active ? '#FFE6C4' : '#CCA04E'} strokeWidth="1.6" />
          <ellipse cx="12" cy="7.8" rx="4" ry="2.8" fill="#BFE2CD" stroke="#7AA58A" strokeWidth="1" />
        </>
      )}
      {style === 'eternity' && (
        <>
          <circle cx="12" cy="12.5" r="6.4" fill="none" stroke={active ? '#FFFDFB' : '#A9B4C4'} strokeWidth="2.4" />
          <circle cx="8" cy="7.8" r="1.2" fill="#FFFFFF" />
          <circle cx="12" cy="6.2" r="1.3" fill="#FFFFFF" />
          <circle cx="16" cy="7.8" r="1.2" fill="#FFFFFF" />
        </>
      )}
    </svg>
  );
}

function BraceletMiniIcon({ id, active }: { id: BraceletId; active: boolean }) {
  const stroke = active ? '#FFFDFB' : '#8A6752';
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      {id === 'none' && (
        <>
          <ellipse cx="12" cy="12" rx="8" ry="5" fill="none" stroke={stroke} strokeWidth="1.4" strokeDasharray="2.5 2.5" />
          <path d="M6.5 16.5 L17.5 7.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {id === 'akoya-pearl' && (
        <>
          <ellipse cx="12" cy="12" rx="8.2" ry="4.6" fill="none" stroke={active ? '#FFE8CC' : '#D2B088'} strokeWidth="1" />
          {[5.5, 8.7, 12, 15.3, 18.5].map((cx, idx) => (
            <circle
              key={cx}
              cx={cx}
              cy={idx === 2 ? 16.4 : idx === 1 || idx === 3 ? 15.6 : 13.8}
              r="2"
              fill="#FAF3ED"
              stroke="#C5AFA1"
              strokeWidth="0.7"
            />
          ))}
        </>
      )}
      {id === 'jade-bangle' && (
        <ellipse
          cx="12"
          cy="12"
          rx="8"
          ry="5.2"
          fill="none"
          stroke={active ? '#D9F4E3' : '#96CAA8'}
          strokeWidth="3.4"
        />
      )}
      {id === 'rose-clover' && (
        <>
          <path d="M4.2 12 Q12 17 19.8 12" fill="none" stroke={active ? '#FFE1CA' : '#CF9476'} strokeWidth="1.5" />
          <g transform="translate(12, 13.5)">
            <circle cx="-2.2" cy="0" r="2.1" fill="#FBF5EE" stroke="#CF9476" strokeWidth="0.8" />
            <circle cx="2.2" cy="0" r="2.1" fill="#FBF5EE" stroke="#CF9476" strokeWidth="0.8" />
            <circle cx="0" cy="-2.2" r="2.1" fill="#FBF5EE" stroke="#CF9476" strokeWidth="0.8" />
            <circle cx="0" cy="2.2" r="2.1" fill="#FBF5EE" stroke="#CF9476" strokeWidth="0.8" />
          </g>
        </>
      )}
      {id === 'diamond-tennis' && (
        <>
          <path d="M4 12 Q12 17.2 20 12" fill="none" stroke={active ? '#FFFFFF' : '#B5BFCE'} strokeWidth="2.5" strokeLinecap="round" />
          {[6.5, 9.2, 12, 14.8, 17.5].map((cx, idx) => (
            <circle
              key={cx}
              cx={cx}
              cy={idx === 2 ? 14.6 : idx === 1 || idx === 3 ? 14.2 : 13.2}
              r="1.3"
              fill="#FFFFFF"
              stroke="#97A8BE"
              strokeWidth="0.5"
            />
          ))}
        </>
      )}
    </svg>
  );
}

function ShapeMiniIcon({ shape, active }: { shape: NailShape; active: boolean }) {
  const stroke = active ? '#FFFDFB' : '#5E4B47';
  const fill = active ? 'rgba(255,253,251,0.22)' : 'rgba(227,209,198,0.35)';
  return (
    <svg viewBox="0 0 24 32" className="w-4 h-5 shrink-0" aria-hidden="true">
      {shape === 'almond' && (
        <path
          d="M5 24 C4 14 7 6 12 3 C17 6 20 14 19 24 C18 28 6 28 5 24 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
        />
      )}
      {shape === 'coffin' && (
        <path
          d="M5 24 L8 4 L16 4 L19 24 C18 28 6 28 5 24 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      )}
      {shape === 'squoval' && (
        <path
          d="M5 24 L5 7 Q5 4 9 4 L15 4 Q19 4 19 7 L19 24 C18 28 6 28 5 24 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
        />
      )}
      {shape === 'round' && (
        <path
          d="M5 24 L5 13 C5 6 19 6 19 13 L19 24 C18 28 6 28 5 24 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
        />
      )}
      {shape === 'stiletto' && (
        <path
          d="M5 24 C5 15 9 7 12 2 C15 7 19 15 19 24 C18 28 6 28 5 24 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
        />
      )}
    </svg>
  );
}

function FinishMiniIcon({ finish, active }: { finish: FinishType; active: boolean }) {
  const stroke = active ? '#FFFDFB' : '#7B615A';
  const fill = active ? 'rgba(255,253,251,0.22)' : '#F6ECE4';
  return (
    <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
      <circle cx="10" cy="10" r="8" fill={fill} stroke={stroke} strokeWidth="1.4" />
      {finish === 'gloss' && (
        <path
          d="M6.4 6.5 Q8.2 4.8 11.4 5.2"
          fill="none"
          stroke={active ? '#FFFDFB' : '#C7496C'}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
      {finish === 'pearl' && (
        <>
          <circle cx="8" cy="8" r="2.2" fill={active ? '#FFFDFB' : '#E7A2BA'} opacity="0.85" />
          <circle cx="12.6" cy="12" r="1.4" fill={active ? '#FFFDFB' : '#9CC7E8'} opacity="0.85" />
        </>
      )}
      {finish === 'cateye' && (
        <path
          d="M5.5 13.5 L14.5 6.5"
          stroke={active ? '#FFFDFB' : '#9A6FD8'}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      )}
      {finish === 'matte' && (
        <>
          <circle cx="7" cy="7.5" r="0.9" fill={stroke} />
          <circle cx="11.5" cy="6.8" r="0.9" fill={stroke} />
          <circle cx="9.4" cy="10.2" r="0.9" fill={stroke} />
          <circle cx="13.2" cy="11.2" r="0.9" fill={stroke} />
          <circle cx="7.4" cy="12.8" r="0.9" fill={stroke} />
          <circle cx="11.4" cy="13.6" r="0.9" fill={stroke} />
        </>
      )}
      {finish === 'crackle' && (
        <path
          d="M5.5 6.8 L9.6 9.6 L8.1 14.2 M9.6 9.6 L14.2 8.2 M9.6 9.6 L13.4 13.5"
          fill="none"
          stroke={stroke}
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {finish === 'dewdrop' && (
        <>
          <path
            d="M10 4.8 C12.4 8 13.6 9.8 13.6 11.6 A3.6 3.6 0 1 1 6.4 11.6 C6.4 9.8 7.6 8 10 4.8 Z"
            fill={active ? 'rgba(255,253,251,0.4)' : 'rgba(130,192,232,0.38)'}
            stroke={stroke}
            strokeWidth="1.25"
          />
          <circle cx="8.8" cy="10.5" r="0.9" fill={active ? '#FFFDFB' : '#FFFFFF'} />
        </>
      )}
    </svg>
  );
}

export function CharmMiniIcon({
  type,
  className = 'w-4 h-4 shrink-0',
}: {
  type: CharmType;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {type === 'pearl' && (
        <>
          <circle cx="12" cy="12" r="7.5" fill="#F8F1EB" stroke="#CBB7AA" strokeWidth="1.2" />
          <circle cx="9.5" cy="9.5" r="2.2" fill="#FFFFFF" />
        </>
      )}
      {type === 'bow' && (
        <path
          d="M12 12 C7 7 3 10 4 14 C5 17 9 15 12 13 C15 15 19 17 20 14 C21 10 17 7 12 12 Z M10 14 L8 20 M14 14 L16 20"
          fill="#F9DDE6"
          stroke="#C97C94"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      )}
      {type === 'crystal' && (
        <polygon
          points="12,3 19,8 19,16 12,21 5,16 5,8"
          fill="#E5F3FF"
          stroke="#8FB2CC"
          strokeWidth="1.3"
        />
      )}
      {type === 'goldfoil' && (
        <polygon
          points="6,9 12,4 19,9 16,18 9,19 4,14"
          fill="#E8BE5E"
          stroke="#B8872A"
          strokeWidth="1.2"
        />
      )}
      {type === 'sakura' && (
        <g transform="translate(12,12)">
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-5.2"
              rx="2.8"
              ry="4.4"
              fill="#F7C2D1"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="2" fill="#E6B242" />
        </g>
      )}
      {type === 'heart' && (
        <path
          d="M12 19 C5 14 4 8 8 6 C10 5 11.5 6.5 12 8 C12.5 6.5 14 5 16 6 C20 8 19 14 12 19 Z"
          fill="#EC7999"
          stroke="#C24669"
          strokeWidth="1.1"
        />
      )}
      {type === 'star' && (
        <path
          d="M12 2 L14.4 9.6 L22 12 L14.4 14.4 L12 22 L9.6 14.4 L2 12 L9.6 9.6 Z"
          fill="#F0C765"
          stroke="#BD8D2C"
          strokeWidth="1"
        />
      )}
      {type === 'moon' && (
        <path
          d="M15.5 4.5 A8 8 0 1 0 15.5 19.5 A6.2 6.2 0 1 1 15.5 4.5 Z"
          fill="#EFC460"
          stroke="#B8882C"
          strokeWidth="1"
        />
      )}
      {type === 'daisy' && (
        <g transform="translate(12,12)">
          {[0, 51, 102, 154, 205, 257, 308].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-5.2"
              rx="2"
              ry="3.8"
              fill="#FFFFFF"
              stroke="#DDD1C9"
              strokeWidth="0.6"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="2.8" fill="#F2C044" />
        </g>
      )}
      {type === 'sakura-petal' && (
        <g>
          <path d="M9 16 C4 13 4 7 7.5 5.5 L9 7.5 L10.5 5.5 C14 7 14 13 9 16 Z" fill="#F8BBD0" stroke="#D97C9B" strokeWidth="0.9" transform="rotate(-24 9 11)" />
          <path d="M16 19 C12.5 16.5 12.5 12 15 10.8 L16 12.2 L17 10.8 C19.5 12 19.5 16.5 16 19 Z" fill="#FFD9E6" stroke="#DF8FA9" strokeWidth="0.8" transform="rotate(28 16 15)" />
          <circle cx="11.5" cy="11.5" r="1.2" fill="#E8B94E" />
        </g>
      )}
      {type === 'sakura-branch' && (
        <g>
          <path d="M4 18 Q12 12 20 6" fill="none" stroke="#B98761" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="9.5" cy="13.5" r="3.4" fill="#FFD5E4" stroke="#E08CA8" strokeWidth="0.8" />
          <circle cx="9.5" cy="13.5" r="1" fill="#E6B242" />
          <circle cx="15.5" cy="8.5" r="2.6" fill="#FFE0EC" stroke="#E08CA8" strokeWidth="0.7" />
          <circle cx="15.5" cy="8.5" r="0.8" fill="#E6B242" />
        </g>
      )}
      {type === 'sakura-fan' && (
        <g>
          <path d="M12 18 L4 9 A10 10 0 0 1 20 9 Z" fill="#F9CDD9" stroke="#C99848" strokeWidth="1.2" />
          <path d="M12 18 L9 6.8 M12 18 L15 6.8" stroke="#C99848" strokeWidth="0.7" opacity="0.65" />
          <circle cx="12" cy="18" r="1.4" fill="#D5A34C" />
        </g>
      )}
      {type === 'summer-shell' && (
        <g>
          <path d="M12 19 C5 16 4 8 8.5 6 C11 5 13 5 15.5 6 C20 8 19 16 12 19 Z" fill="#E2F3FB" stroke="#7DAAC4" strokeWidth="1.1" />
          <path d="M12 18 L9 7 M12 18 L12 6 M12 18 L15 7" stroke="#8EBAD4" strokeWidth="0.8" />
          <circle cx="12" cy="16.5" r="1.6" fill="#FFFFFF" stroke="#B6CBE0" strokeWidth="0.6" />
        </g>
      )}
      {type === 'summer-starfish' && (
        <g>
          <polygon points="12,3 14.5,9 21,9.5 16,13.8 17.6,20.2 12,16.8 6.4,20.2 8,13.8 3,9.5 9.5,9" fill="#E7BC6B" stroke="#B78332" strokeWidth="1" />
          <circle cx="12" cy="12" r="1.8" fill="#E5F6FF" />
        </g>
      )}
      {type === 'summer-wave' && (
        <g>
          <path d="M4 16 C6 8 14 6 17 10 C18 11.5 16 13 14.5 11.5 C13.2 10.2 11 11.4 11.8 13.6 C12.8 15.6 17 15.5 20 16 Z" fill="#5CB4D9" stroke="#2D7DA3" strokeWidth="1" />
          <circle cx="17.5" cy="8" r="1.2" fill="#FFFFFF" stroke="#8BC8E2" strokeWidth="0.5" />
          <circle cx="14" cy="6.2" r="1" fill="#FFFFFF" stroke="#8BC8E2" strokeWidth="0.5" />
        </g>
      )}
      {type === 'autumn-maple' && (
        <g>
          <polygon points="12,3 14,8.5 19.5,8 15.6,12 18.2,16.2 13.6,15.2 12,18 10.4,15.2 5.8,16.2 8.4,12 4.5,8 10,8.5" fill="#D44932" stroke="#9B2820" strokeWidth="0.9" />
          <path d="M12 20.5 L12 7" stroke="#F0C56B" strokeWidth="1" strokeLinecap="round" />
        </g>
      )}
      {type === 'autumn-ginkgo' && (
        <g>
          <path d="M12 16 C5 13 4.5 6.5 10.5 6 L12 9.5 L13.5 6 C19.5 6.5 19 13 12 16 Z" fill="#E9BD54" stroke="#B68222" strokeWidth="1.1" />
          <path d="M12 16 Q12.5 18.5 11 20.5" fill="none" stroke="#9F6E1E" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}
      {type === 'autumn-lantern' && (
        <g>
          <ellipse cx="12" cy="11.5" rx="5.5" ry="6" fill="#F09A43" stroke="#C2472C" strokeWidth="1.1" />
          <ellipse cx="12" cy="11.5" rx="2.4" ry="5.8" fill="none" stroke="#F6D178" strokeWidth="0.8" />
          <rect x="9.2" y="4.5" width="5.6" height="1.8" rx="0.6" fill="#D5A242" />
          <rect x="9.6" y="16.8" width="4.8" height="1.6" rx="0.6" fill="#D5A242" />
          <path d="M12 18.4 L12 21.2" stroke="#C23A2E" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}
      {type === 'xmas-snowflake' && (
        <g stroke="#7FB4D8" strokeWidth="1.4" strokeLinecap="round">
          <path d="M12 3.5 L12 20.5 M4.6 7.8 L19.4 16.2 M19.4 7.8 L4.6 16.2" />
          <circle cx="12" cy="12" r="2.2" fill="#FFFFFF" stroke="#6AA4CC" strokeWidth="1" />
        </g>
      )}
      {type === 'xmas-tree' && (
        <g>
          <polygon points="12,4 16.5,10 14,10 18,14.5 15,14.5 19,18.5 5,18.5 9,14.5 6,14.5 10,10 7.5,10" fill="#237552" stroke="#154D35" strokeWidth="0.9" />
          <rect x="10.8" y="18.5" width="2.4" height="2.4" fill="#8B5A3C" />
          <circle cx="12" cy="3.6" r="1.6" fill="#F4CC62" />
          <circle cx="10.2" cy="13.2" r="1" fill="#E04860" />
          <circle cx="13.8" cy="16" r="1" fill="#FFF3D2" />
        </g>
      )}
      {type === 'xmas-bell' && (
        <g>
          <path d="M8.5 9 C6.2 9.5 5.4 13.5 4.8 16 L11.5 14.5 C11 12 10.6 9 8.5 9 Z" fill="#E6B954" stroke="#B07D22" strokeWidth="0.9" />
          <path d="M15.5 9 C17.8 9.5 18.6 13.5 19.2 16 L12.5 14.5 C13 12 13.4 9 15.5 9 Z" fill="#E6B954" stroke="#B07D22" strokeWidth="0.9" />
          <ellipse cx="9.2" cy="7.5" rx="2.6" ry="1.5" fill="#C9344E" transform="rotate(-18 9.2 7.5)" />
          <ellipse cx="14.8" cy="7.5" rx="2.6" ry="1.5" fill="#C9344E" transform="rotate(18 14.8 7.5)" />
          <circle cx="12" cy="7.8" r="1.2" fill="#F6D074" />
        </g>
      )}
      {type === 'fest-xmas-flake' && (
        <g>
          <circle cx="12" cy="12" r="9.2" fill="#EAF6FF" opacity="0.7" />
          <g stroke="#5D9FD1" strokeWidth="1.35" strokeLinecap="round">
            <path d="M12 3 L12 21 M4.2 7.5 L19.8 16.5 M19.8 7.5 L4.2 16.5" />
            <path d="M10.2 5.4 L12 7.2 L13.8 5.4 M10.2 18.6 L12 16.8 L13.8 18.6" />
          </g>
          <polygon points="12,9.2 14.5,10.6 14.5,13.4 12,14.8 9.5,13.4 9.5,10.6" fill="#FFFFFF" stroke="#5D9FD1" strokeWidth="1" />
          <circle cx="12" cy="3" r="1.1" fill="#FFFFFF" stroke="#75AED8" strokeWidth="0.7" />
          <circle cx="12" cy="21" r="1.1" fill="#FFFFFF" stroke="#75AED8" strokeWidth="0.7" />
        </g>
      )}
      {type === 'fest-xmas-wreath' && (
        <g>
          <circle cx="12" cy="12.6" r="6.6" fill="none" stroke="#1E6D4B" strokeWidth="3.4" />
          <circle cx="12" cy="12.6" r="6.6" fill="none" stroke="#45A276" strokeWidth="1.2" strokeDasharray="2.6 2.2" />
          <circle cx="6.2" cy="13.8" r="1.35" fill="#D4304A" />
          <circle cx="17.8" cy="13.8" r="1.35" fill="#D4304A" />
          <circle cx="12" cy="19.1" r="1.35" fill="#D4304A" />
          <ellipse cx="9.2" cy="5.8" rx="2.6" ry="1.4" fill="#E6B84F" transform="rotate(-18 9.2 5.8)" />
          <ellipse cx="14.8" cy="5.8" rx="2.6" ry="1.4" fill="#E6B84F" transform="rotate(18 14.8 5.8)" />
          <circle cx="12" cy="6.1" r="1.25" fill="#C9344E" />
        </g>
      )}
      {type === 'fest-halloween-ghost' && (
        <g>
          <path
            d="M6.2 19.2 C5.8 12.2 7.2 8.2 12 8.2 C16.8 8.2 18.2 12.2 17.8 19.2 Q15.8 21 14 19.1 Q12 21.2 10 19.1 Q8.2 21 6.2 19.2 Z"
            fill="#FAF8FF"
            stroke="#9B8AB8"
            strokeWidth="1.1"
          />
          <circle cx="10" cy="13.2" r="1.15" fill="#2B2238" />
          <circle cx="14" cy="13.2" r="1.15" fill="#2B2238" />
          <ellipse cx="8.3" cy="14.7" rx="1.2" ry="0.7" fill="#F29BB2" opacity="0.75" />
          <ellipse cx="15.7" cy="14.7" rx="1.2" ry="0.7" fill="#F29BB2" opacity="0.75" />
          <g transform="translate(13.2, 7.6) rotate(14)">
            <ellipse cx="0" cy="1.2" rx="4.8" ry="1.2" fill="#4B326B" />
            <path d="M-2.8 1 L0.4 -4.4 L2.8 1 Z" fill="#4B326B" />
            <line x1="-2.4" y1="0.4" x2="2.4" y2="0.4" stroke="#E8BE5A" strokeWidth="1.2" />
          </g>
        </g>
      )}
      {type === 'fest-halloween-pumpkin' && (
        <g>
          <ellipse cx="8.6" cy="13.6" rx="4.2" ry="5.4" fill="#E47228" />
          <ellipse cx="15.4" cy="13.6" rx="4.2" ry="5.4" fill="#E47228" />
          <ellipse cx="12" cy="13.6" rx="4.4" ry="5.8" fill="#F48B36" stroke="#B64918" strokeWidth="0.8" />
          <path d="M12 7.8 Q12.8 4.4 14.8 4.8" fill="none" stroke="#C89B3C" strokeWidth="1.6" strokeLinecap="round" />
          <polygon points="8.6,13.2 9.9,11.2 11.1,13.2" fill="#FFF0A4" />
          <polygon points="12.9,13.2 14.1,11.2 15.4,13.2" fill="#FFF0A4" />
          <path d="M9.4 15.4 Q12 17.5 14.6 15.4" fill="none" stroke="#FFF0A4" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      )}
      {type === 'fest-qixi-magpie' && (
        <g>
          <path d="M5.5 18.8 Q6.2 8.2 18.6 5.2 Q15.4 15.4 5.5 18.8 Z" fill="#5B9AD4" stroke="#2D4D8C" strokeWidth="0.9" />
          <path d="M5 19.2 Q12 12 17.6 6.2" fill="none" stroke="#F5E7B8" strokeWidth="1.15" strokeLinecap="round" />
          <circle cx="15.2" cy="10.8" r="1.2" fill="#FFF6D0" />
          <circle cx="9.8" cy="8.4" r="0.9" fill="#FFF6D0" />
        </g>
      )}
      {type === 'fest-qixi-knot' && (
        <g>
          <circle cx="12" cy="7.2" r="2.4" fill="none" stroke="#C83249" strokeWidth="1.7" />
          <circle cx="16.8" cy="12" r="2.4" fill="none" stroke="#C83249" strokeWidth="1.7" />
          <circle cx="12" cy="16.8" r="2.4" fill="none" stroke="#C83249" strokeWidth="1.7" />
          <circle cx="7.2" cy="12" r="2.4" fill="none" stroke="#C83249" strokeWidth="1.7" />
          <path d="M10.4 18.2 L9.6 21.4 M13.6 18.2 L14.4 21.4" stroke="#B8283E" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.8" fill="#FAF0EA" stroke="#CBB5A8" strokeWidth="0.9" />
        </g>
      )}
      {type === 'fest-spring-bunny' && (
        <g>
          <ellipse cx="9.4" cy="7.4" rx="2.1" ry="4.4" fill="#FFE8F0" stroke="#DF9FB4" strokeWidth="0.9" transform="rotate(-10 9.4 7.4)" />
          <ellipse cx="14.6" cy="7.4" rx="2.1" ry="4.4" fill="#FFE8F0" stroke="#DF9FB4" strokeWidth="0.9" transform="rotate(10 14.6 7.4)" />
          <ellipse cx="12" cy="14.2" rx="6.2" ry="5.1" fill="#FFF4F8" stroke="#E2A4B9" strokeWidth="1" />
          <circle cx="9.8" cy="13.8" r="0.9" fill="#3C282B" />
          <circle cx="14.2" cy="13.8" r="0.9" fill="#3C282B" />
          <circle cx="12" cy="15.1" r="0.7" fill="#E67396" />
          <circle cx="16.4" cy="10.2" r="2" fill="#FAD0DF" stroke="#DFAD4A" strokeWidth="0.8" />
        </g>
      )}
      {type === 'fest-spring-bell' && (
        <g>
          <line x1="12" y1="3" x2="12" y2="5.2" stroke="#D5A246" strokeWidth="1.1" />
          <path d="M6.8 11.4 A5.2 5.2 0 1 1 17.2 11.4 Z" fill="#FADCE6" stroke="#D9A74C" strokeWidth="1.1" />
          <line x1="12" y1="11.4" x2="12" y2="14.2" stroke="#D5A246" strokeWidth="1" />
          <rect x="9.8" y="14.2" width="4.4" height="6.8" rx="0.8" fill="#F7A8C2" stroke="#DF87A6" strokeWidth="0.9" />
          <circle cx="10.2" cy="8.4" r="1.1" fill="#FFFFFF" opacity="0.85" />
        </g>
      )}
    </svg>
  );
}

export const AtelierHUD: React.FC<AtelierHUDProps> = ({
  mode,
  order,
  orderIndex,
  totalOrders,
  coins,
  skinToneId,
  onChangeSkinTone,
  handPose,
  onChangeHandPose,
  yogaPosesUnlocked,
  onRestartYoga,
  accessories,
  onChangeBracelet,
  onChangeRing,
  handCare,
  textureIntensity,
  onChangeTextureIntensity,
  weatherEnv,
  onChangeWeatherRegion,
  onChangeWeather,
  onChangeSeason,
  activeFestivalEvent,
  onOpenFestivalPrompt,
  onOpenFestivalDrop,
  openFestivalAlbumSignal = 0,
  macroUltra,
  onToggleMacroUltra,
  focusedFinger,
  onFocusFinger,
  summaries,
  activeTool,
  onSelectTool,
  activeColorId,
  activeColorHex,
  activeColorName,
  onSelectColorId,
  activePolishOverlay,
  onSelectPolishOverlay,
  onApplyPolishOverlay,
  gradientColorAId,
  gradientColorAHex,
  gradientColorAName,
  gradientColorBId,
  gradientColorBHex,
  gradientColorBName,
  gradientActiveSlot,
  onSelectGradientSlot,
  onSwapGradientColors,
  gradientStyle,
  onChangeGradientStyle,
  gradientScope,
  onChangeGradientScope,
  customSwatches,
  customLiveHex,
  onChangeCustomLiveColor,
  onSaveCustomSwatch,
  onDeleteCustomSwatch,
  colorLabPalette,
  onSelectColorLabMood,
  onRemixColorLab,
  onToggleColorLabLock,
  onPickColorLabSwatch,
  onApplyColorLabToFiveFingers,
  onSaveColorLabPalette,
  activeGlitterId,
  onSelectGlitterId,
  activeCharm,
  onSelectCharm,
  currentSeasonPack,
  seasonalCollection,
  latestSeasonalDrop,
  onOpenSeasonalPack,
  brushSize,
  onChangeBrushSize,
  airbrushSpread,
  onChangeAirbrushSpread,
  airbrushDensity,
  onChangeAirbrushDensity,
  airbrushPressureEnabled,
  onToggleAirbrushPressure,
  hardwarePressureDetected,
  onApplyShape,
  onRenderShapePreview,
  onApplyFinish,
  onQuickFill,
  onCloneToAll,
  onClearFinger,
  onUndo,
  undoCount = 0,
  onUvCure,
  isUvCuring,
  onFinishOrder,
  onExportPhoto,
  muted,
  onToggleMute,
  onPause,
  toastText,
  careerOrder = null,
  careerChecks = [],
  careerReputation = 0,
  careerDay,
  careerShopLevel,
  onBackToLobby,
}) => {
  const [dockPanel, setDockPanel] = useState<DockPanel>('care');
  const [collection, setCollection] = useState<ColorCollectionId | 'custom' | 'lab'>('blush');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteTab, setPaletteTab] = useState<PaletteDrawerTab>('picker');
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [applyAllScope, setApplyAllScope] = useState(true);
  const [orderExpanded, setOrderExpanded] = useState(true);
  const [accessoriesOpen, setAccessoriesOpen] = useState(true);
  const [accessoryTab, setAccessoryTab] = useState<'ring' | 'bracelet'>('ring');
  const [ringFingerIdx, setRingFingerIdx] = useState<number>(3);
  const [avatarErr, setAvatarErr] = useState(false);
  const [avatarLoaded, setAvatarLoaded] = useState(false);
  const [seasonalAlbumOpen, setSeasonalAlbumOpen] = useState(false);
  const [albumSeasonId, setAlbumSeasonId] = useState<SeasonId>(currentSeasonPack.id);
  const [hoveredShape, setHoveredShape] = useState<NailShape | null>(null);
  const [shapePreviewPos, setShapePreviewPos] = useState<{ left: number; caretX: number }>({
    left: 0,
    caretX: 72,
  });
  const [shapePreviewPinned, setShapePreviewPinned] = useState(false);
  const shapeTrayRef = useRef<HTMLDivElement | null>(null);
  const shapePreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartShapeRef = useRef<NailShape | null>(null);
  const touchSlidShapeRef = useRef(false);
  const lastInputTouchRef = useRef(false);

  const ownedSeasonalStickers = useMemo(
    () => ALL_SEASONAL_STICKERS.filter((st) => (seasonalCollection[st.id] ?? 0) > 0),
    [seasonalCollection]
  );
  const totalSeasonalOwned = ownedSeasonalStickers.length;
  const totalSeasonalCount = ALL_SEASONAL_STICKERS.length;
  const activeAlbumPack = useMemo(
    () =>
      SEASONAL_STICKER_PACKS.find((p) => p.id === albumSeasonId) ?? currentSeasonPack,
    [albumSeasonId, currentSeasonPack]
  );

  useEffect(() => {
    setAvatarErr(false);
    setAvatarLoaded(false);
  }, [order?.avatarUrl]);

  const lastFestivalAlbumSignalRef = useRef(0);
  useEffect(() => {
    if (
      openFestivalAlbumSignal > 0 &&
      openFestivalAlbumSignal !== lastFestivalAlbumSignalRef.current
    ) {
      lastFestivalAlbumSignalRef.current = openFestivalAlbumSignal;
      setDockPanel('charm');
      setAlbumSeasonId('festival-limited');
      setSeasonalAlbumOpen(true);
    }
  }, [openFestivalAlbumSignal]);

  useEffect(() => {
    if (dockPanel !== 'charm' && seasonalAlbumOpen) {
      setSeasonalAlbumOpen(false);
    }
    if (dockPanel !== 'shape' && hoveredShape !== null) {
      setHoveredShape(null);
      setShapePreviewPinned(false);
    }
  }, [dockPanel, seasonalAlbumOpen, hoveredShape]);

  const previewFingerIndex = focusedFinger ?? 2;

  const updateShapePreviewAnchor = useCallback((shape: NailShape, buttonEl: HTMLElement | null) => {
    setHoveredShape(shape);
    const trayEl = shapeTrayRef.current;
    if (!trayEl || !buttonEl) return;
    const trayRect = trayEl.getBoundingClientRect();
    const btnRect = buttonEl.getBoundingClientRect();
    const btnCenterX = btnRect.left - trayRect.left + btnRect.width * 0.5;
    const effectivePopW = Math.min(SHAPE_PREVIEW_POPOVER_W, Math.max(240, trayRect.width));
    const maxLeft = Math.max(0, trayRect.width - effectivePopW);
    const left = Math.max(0, Math.min(maxLeft, btnCenterX - effectivePopW * 0.5));
    const caretX = Math.max(22, Math.min(effectivePopW - 22, btnCenterX - left));
    setShapePreviewPos({ left, caretX });
  }, []);

  useEffect(() => {
    if (dockPanel !== 'shape' || !hoveredShape || !onRenderShapePreview) return;
    const rafId = window.requestAnimationFrame(() => {
      const canvasEl = shapePreviewCanvasRef.current;
      if (canvasEl) {
        onRenderShapePreview(canvasEl, previewFingerIndex, hoveredShape);
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [
    dockPanel,
    hoveredShape,
    onRenderShapePreview,
    previewFingerIndex,
    summaries,
    skinToneId,
    textureIntensity,
  ]);

  useEffect(() => {
    if (!shapePreviewPinned) return;
    const handleOutsidePointer = (ev: PointerEvent) => {
      if (shapeTrayRef.current && !shapeTrayRef.current.contains(ev.target as Node)) {
        setHoveredShape(null);
        setShapePreviewPinned(false);
      }
    };
    window.addEventListener('pointerdown', handleOutsidePointer);
    return () => window.removeEventListener('pointerdown', handleOutsidePointer);
  }, [shapePreviewPinned]);

  useEffect(() => {
    if (
      activeTool === 'cream' ||
      activeTool === 'oil' ||
      activeTool === 'exfoliate' ||
      activeTool === 'yoga'
    ) {
      setDockPanel('care');
    } else {
      setDockPanel((prev) => (prev === 'care' ? activeTool : prev));
    }
  }, [activeTool]);

  const ensurePaintToolActive = () => {
    if (
      activeTool !== 'polish' &&
      activeTool !== 'french' &&
      activeTool !== 'blush' &&
      activeTool !== 'airbrush' &&
      activeTool !== 'gradient' &&
      activeTool !== 'liner'
    ) {
      setDockPanel('polish');
      onSelectTool('polish');
    }
  };

  const effectiveActiveColorId =
    dockPanel === 'gradient'
      ? gradientActiveSlot === 'a'
        ? gradientColorAId
        : gradientColorBId
      : activeColorId;

  const handleCustomLiveColorChange = (hex: string) => {
    ensurePaintToolActive();
    onChangeCustomLiveColor(hex);
  };

  const handleSelectCustomSwatch = (id: string) => {
    ensurePaintToolActive();
    onSelectColorId(id);
  };

  const handlePickLabSwatchWithTool = (hex: string, name: string) => {
    ensurePaintToolActive();
    onPickColorLabSwatch(hex, name);
  };

  const ringFingerChoices = [1, 2, 3, 4] as const;
  const activeRingStyle = accessories.rings[ringFingerIdx] ?? 'none';
  const equippedRingCount = Object.values(accessories.rings).filter((r) => r && r !== 'none').length;
  const oiledCount = handCare.cuticleOiled.filter(Boolean).length;
  const exfoliatedCount = handCare.exfoliatedNails.filter(Boolean).length;
  const brightenedCount = handCare.brightenedNails.filter(Boolean).length;
  const pendingBrightenCount = handCare.exfoliatedNails.filter(
    (applied, idx) => applied && !handCare.brightenedNails[idx]
  ).length;
  const creamPct = Math.round(handCare.creamProgress);

  const currentNail = summaries[focusedFinger ?? 2] || summaries[0];
  const filteredColors =
    collection === 'custom' || collection === 'lab'
      ? []
      : POLISH_COLORS.filter((c) => c.collection === collection);
  const avgCoverage = Math.round(
    summaries.reduce((acc, n) => acc + n.coverage, 0) / Math.max(1, summaries.length)
  );

  const texturePct = Math.round(textureIntensity * 100);
  const textureDescriptor =
    dockPanel === 'finish'
      ? currentNail?.finish === 'matte'
        ? texturePct < 45
          ? '柔缎微雾'
          : texturePct < 78
            ? '丝绒磨砂'
            : '高级重哑'
        : currentNail?.finish === 'crackle'
          ? texturePct < 45
            ? '轻裂冰纹'
            : texturePct < 78
              ? '复古冰裂'
              : '深裂釉面'
          : currentNail?.finish === 'dewdrop'
            ? texturePct < 45
              ? '细密凝雾'
              : texturePct < 78
                ? '晶莹水滴'
                : '饱满立体露珠'
            : currentNail?.finish === 'pearl'
              ? texturePct < 45
                ? '清透微珠'
                : texturePct < 78
                  ? '细腻人鱼'
                  : '璀璨满珠'
              : currentNail?.finish === 'cateye'
                ? texturePct < 45
                  ? '浅光星雾'
                  : texturePct < 78
                    ? '晶石磁光'
                    : '极光满星'
                : texturePct < 45
                  ? '清润水光'
                  : texturePct < 78
                    ? '镜面冰透'
                    : '极致玻璃光'
      : texturePct < 45
        ? '冰透果冻'
        : texturePct < 78
          ? '半透水润'
          : '浓郁显色';

  const handleDockClick = (panel: DockPanel) => {
    setDockPanel(panel);
    if (panel === 'care') {
      if (activeTool !== 'cream' && activeTool !== 'oil' && activeTool !== 'exfoliate') {
        onSelectTool(creamPct < 100 ? 'cream' : oiledCount < 5 ? 'oil' : 'exfoliate');
      }
    } else if (panel === 'shape' || panel === 'finish') {
      if (activeTool === 'cream' || activeTool === 'oil' || activeTool === 'exfoliate') {
        onSelectTool('polish');
      }
    } else {
      onSelectTool(panel);
      // When switching to 彩绘 (liner), if the active color is nearly identical to the current nail's base polish,
      // automatically switch to a crisp contrasting liner shade so continuous fine-art strokes show up immediately!
      if (panel === 'liner' && currentNail?.dominantHex) {
        const parseHex = (h: string) => {
          const clean = h.replace('#', '');
          if (clean.length !== 6) return null;
          return [
            parseInt(clean.slice(0, 2), 16),
            parseInt(clean.slice(2, 4), 16),
            parseInt(clean.slice(4, 6), 16),
          ];
        };
        const baseRgb = parseHex(currentNail.dominantHex);
        const curRgb = parseHex(activeColorHex);
        if (baseRgb && curRgb) {
          const dist = Math.hypot(baseRgb[0] - curRgb[0], baseRgb[1] - curRgb[1], baseRgb[2] - curRgb[2]);
          if (dist < 48) {
            const baseLuma = baseRgb[0] * 0.299 + baseRgb[1] * 0.587 + baseRgb[2] * 0.114;
            onSelectColorId(baseLuma > 185 ? 'cherry-velvet' : 'milk-ivory');
          }
        }
      }
    }
  };

  const dockItems: { id: DockPanel; label: string; icon: React.ReactNode; badgeDone?: boolean }[] = [
    { id: 'care', label: '手部护理', icon: <Droplets className="w-4 h-4" />, badgeDone: handCare.completed },
    { id: 'shape', label: '甲型', icon: <Scissors className="w-4 h-4" /> },
    { id: 'polish', label: '甲油', icon: <Paintbrush className="w-4 h-4" /> },
    { id: 'french', label: '法式', icon: <span className="text-xs font-serif font-bold">⌒</span> },
    { id: 'blush', label: '腮红', icon: <span className="w-3.5 h-3.5 rounded-full bg-rose-300/80 inline-block" /> },
    { id: 'airbrush', label: '喷笔', icon: <SprayCan className="w-4 h-4" /> },
    { id: 'gradient', label: '渐变叠加', icon: <Blend className="w-4 h-4" /> },
    { id: 'liner', label: '彩绘', icon: <PenTool className="w-4 h-4" /> },
    { id: 'glitter', label: '闪片', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'finish', label: '封层', icon: <Layers className="w-4 h-4" /> },
    { id: 'charm', label: '饰品', icon: <Gem className="w-4 h-4" /> },
    { id: 'remover', label: '卸甲', icon: <Eraser className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* TOP PERIMETER CLUSTER */}
      <div className="flex items-start justify-between gap-2 w-full min-w-0">
        {/* Top-Left: Career Live Requirement Checklist, Classic Guest Brief, or Free Mode Skin Selector */}
        <div className="pointer-events-auto flex flex-col items-start gap-2 w-[248px] xl:w-[304px] shrink min-w-0">
          {careerOrder ? (
            <div className="bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl shadow-sm overflow-hidden w-full">
              <button
                type="button"
                onClick={() => setOrderExpanded((v) => !v)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[#FAF4EE] transition-colors cursor-pointer"
              >
                <div className="relative w-10 h-10 rounded-lg bg-[#FAF1EA] border border-[#E7DAD0] overflow-hidden shrink-0">
                  <img
                    src={careerOrder.spriteUrl}
                    alt={careerOrder.guestName}
                    className="w-full h-full object-cover object-top scale-110"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs text-[#7D6862]">
                    <span className="font-semibold text-[#2E2220] truncate">
                      {careerOrder.guestName}
                    </span>
                    {careerOrder.affinityTier === 'bestie' ? (
                      <span className="text-[10.5px] font-semibold text-[#C7496C] shrink-0">闺蜜</span>
                    ) : careerOrder.affinityTier === 'regular' ? (
                      <span className="text-[10.5px] font-semibold text-[#C7496C] shrink-0">常客</span>
                    ) : null}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">
                      第{careerDay ?? careerOrder.day}天 {careerOrder.guestIndexInDay + 1}/
                      {careerOrder.totalGuestsToday}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#6B5752] truncate">
                    <span className="truncate">{careerOrder.occasion}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#9E6B24] tabular-nums shrink-0">
                      {careerOrder.baseBudget} 币
                    </span>
                  </div>
                </div>
                {orderExpanded ? (
                  <ChevronUp className="w-4 h-4 text-[#8B756E] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#8B756E] shrink-0" />
                )}
              </button>

              {orderExpanded && (
                <div className="px-3 pb-3 pt-2 border-t border-[#F0E6DE] text-xs space-y-2.5">
                  <p className="text-[#4F3E3A] leading-relaxed text-[11.5px]">
                    “{careerOrder.dialogue}”
                  </p>

                  {/* Recommended color swatches */}
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#6E5A54]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="shrink-0">推荐色系</span>
                      <span className="font-medium text-[#2E2220] truncate">
                        {careerOrder.colorFamilyLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {careerOrder.targetColorIds.slice(0, 4).map((cid) => {
                        const c = getColorById(cid);
                        return (
                          <span
                            key={cid}
                            title={c.name}
                            className="w-3.5 h-3.5 rounded-full border border-[#D4C3B8]"
                            style={{ backgroundColor: c.hex }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Live 4-Dimension Checklist */}
                  <div className="space-y-1.5 pt-1.5 border-t border-[#F3EAE2]">
                    {careerChecks.map((chk) => (
                      <div
                        key={chk.id}
                        className="flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                              chk.satisfied
                                ? 'bg-[#2E8B57] text-white'
                                : 'border border-[#D5C3B6] bg-[#FAF5F0] text-transparent'
                            }`}
                          >
                            <Check className="w-2.5 h-2.5" strokeWidth={3} />
                          </span>
                          <span
                            className={`font-medium shrink-0 ${
                              chk.satisfied ? 'text-[#256D45]' : 'text-[#3C2C29]'
                            }`}
                          >
                            {chk.label}
                          </span>
                          <span className="text-[#7D6862] truncate">{chk.targetText}</span>
                        </div>
                        <span
                          className={`tabular-nums shrink-0 font-medium ${
                            chk.satisfied ? 'text-[#256D45]' : 'text-[#8C756D]'
                          }`}
                        >
                          {chk.progressText}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Subtle hidden tip + level/regular note */}
                  <div className="pt-1.5 border-t border-[#F3EAE2] flex items-center justify-between gap-2 text-[10.5px] text-[#8B756E]">
                    <span className="truncate">
                      隐藏加分：{careerOrder.hiddenBonusHint}
                    </span>
                    {careerShopLevel && (
                      <span className="shrink-0 tabular-nums text-[#A06C44] font-medium">
                        Lv.{careerShopLevel}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : mode === 'ORDERS' && order ? (
            <div className="bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl shadow-sm overflow-hidden w-full">
              <button
                type="button"
                onClick={() => setOrderExpanded((v) => !v)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[#FAF4EE] transition-colors cursor-pointer"
              >
                <div className="relative w-9 h-9 rounded-lg bg-[#F3E2E7] border border-[#E7DAD0] overflow-hidden shrink-0 flex items-center justify-center text-xs font-semibold text-[#9E4560]">
                  <span>{order.guestName.slice(0, 1)}</span>
                  {!avatarErr && (
                    <img
                      ref={(el) => {
                        if (el && el.complete && el.naturalWidth > 0 && !avatarLoaded) {
                          setAvatarLoaded(true);
                        }
                      }}
                      src={order.avatarUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      onLoad={() => setAvatarLoaded(true)}
                      onError={() => setAvatarErr(true)}
                      className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
                        avatarLoaded ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs text-[#7D6862]">
                    <span className="font-semibold text-[#2E2220] truncate">{order.guestName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">
                      客单 {orderIndex + 1}/{totalOrders}
                    </span>
                  </div>
                  <div className="text-xs text-[#6B5752] truncate">{order.occasion}</div>
                </div>
                {orderExpanded ? (
                  <ChevronUp className="w-4 h-4 text-[#8B756E] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#8B756E] shrink-0" />
                )}
              </button>

              {orderExpanded && (
                <div className="px-3 pb-3 pt-1.5 border-t border-[#F0E6DE] text-xs space-y-2">
                  <p className="text-[#4F3E3A] leading-relaxed">{order.dialogue}</p>
                  <div className="space-y-1 text-[11px] text-[#6E5A54]">
                    <div className="flex items-center justify-between gap-2">
                      <span>目标甲型与封层</span>
                      <span className="font-medium text-[#2E2220]">
                        {getShapeLabel(order.targetShape)} · {getFinishLabel(order.targetFinish)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>推荐色系</span>
                      <div className="flex items-center gap-1">
                        {order.targetColorIds.slice(0, 4).map((cid) => {
                          const c = getColorById(cid);
                          return (
                            <span
                              key={cid}
                              title={c.name}
                              className="w-3.5 h-3.5 rounded-full border border-[#D4C3B8]"
                              style={{ backgroundColor: c.hex }}
                            />
                          );
                        })}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>装饰建议</span>
                      <span className="font-medium text-[#2E2220] truncate">
                        {order.requiredCharms.slice(0, 2).map(getCharmLabel).join(' / ')}
                        {order.requireGlitter ? ' + 闪片' : ''}
                        {order.requireFrenchOrArt ? ' + 法式/彩绘' : ''}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl px-3 py-2 shadow-sm flex items-center gap-3">
              <span className="font-display text-sm font-semibold text-[#2E2220] whitespace-nowrap">
                自由工坊
              </span>
              <span className="text-[#D8C9BE]" aria-hidden="true">|</span>
              <div className="flex items-center gap-1.5" role="group" aria-label="肤色选择">
                {SKIN_TONES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    title={st.name}
                    onClick={() => onChangeSkinTone(st.id)}
                    className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                      skinToneId === st.id
                        ? 'border-[#C7496C] scale-110 ring-2 ring-[#C7496C]/30'
                        : 'border-[#D5C4B8] hover:scale-105'
                    }`}
                    style={{ backgroundColor: st.base }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Free Custom Color Palette & Mood Color Lab Triggers / Collapsible Drawer */}
          {!paletteOpen ? (
            <div className="w-full max-w-[244px] grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPaletteTab('picker');
                  setPaletteOpen(true);
                }}
                className="bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl px-2.5 py-2 shadow-sm flex items-center justify-between gap-1.5 text-left hover:bg-[#FAF4EE] transition-colors cursor-pointer min-w-0"
                title="打开自由调色板（色彩矩阵与 RGB 取色）"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0 shadow-inner"
                    style={{
                      background:
                        dockPanel === 'gradient'
                          ? `linear-gradient(135deg, ${gradientColorAHex}, ${gradientColorBHex})`
                          : activeColorHex,
                    }}
                  />
                  <span className="text-xs font-semibold text-[#2E2220] whitespace-nowrap truncate">
                    自由调色
                  </span>
                </div>
                <ChevronDown className="w-3 h-3 text-[#8B756E] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setPaletteTab('lab');
                  setPaletteOpen(true);
                }}
                className="bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl px-2.5 py-2 shadow-sm flex items-center justify-between gap-1.5 text-left hover:bg-[#FAF4EE] transition-colors cursor-pointer min-w-0"
                title={`打开配色实验室 · 当前心情：${colorLabPalette.moodName}`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <FlaskConical className="w-3.5 h-3.5 text-[#C7496C] shrink-0" />
                  <span className="text-xs font-semibold text-[#2E2220] whitespace-nowrap truncate">
                    配色实验室
                  </span>
                </div>
                <span className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                  {colorLabPalette.swatches.slice(0, 3).map((sw) => (
                    <span
                      key={sw.fingerIndex}
                      className="w-1.5 h-3 rounded-xs border border-black/10"
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </span>
              </button>
            </div>
          ) : (
            <div className="max-h-[calc(100vh-250px)] overflow-y-auto salon-scroll rounded-xl">
              <FreeColorPalette
                liveHex={customLiveHex}
                activeColorId={effectiveActiveColorId}
                customSwatches={customSwatches}
                activeTab={paletteTab}
                onChangeTab={setPaletteTab}
                colorLabPalette={colorLabPalette}
                onSelectMood={onSelectColorLabMood}
                onRemixMoodPalette={onRemixColorLab}
                onToggleLabSwatchLock={onToggleColorLabLock}
                onPickLabSwatch={handlePickLabSwatchWithTool}
                onApplyLabToFiveFingers={onApplyColorLabToFiveFingers}
                onSaveLabPalette={onSaveColorLabPalette}
                onChangeLiveColor={handleCustomLiveColorChange}
                onSaveSwatch={onSaveCustomSwatch}
                onSelectSwatch={handleSelectCustomSwatch}
                onDeleteSwatch={onDeleteCustomSwatch}
                onClose={() => setPaletteOpen(false)}
              />
            </div>
          )}

          {/* Seasonal Weather Filter & Simulated Location Drawer */}
          {!weatherOpen ? (
            <button
              type="button"
              onClick={() => setWeatherOpen(true)}
              className="w-full max-w-[244px] bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl px-3 py-2 shadow-sm flex items-center justify-between gap-2 text-left hover:bg-[#FAF4EE] transition-colors cursor-pointer"
              title={`${weatherEnv.region.studioName} · ${weatherEnv.dateLabel} · ${weatherEnv.seasonLabel}${weatherEnv.weatherLabel}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {weatherEnv.weather === 'sunny' ? (
                  <Sun className="w-3.5 h-3.5 text-[#C67B2E] shrink-0" />
                ) : weatherEnv.weather === 'rainy' ? (
                  <CloudRain className="w-3.5 h-3.5 text-[#4676A4] shrink-0" />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-[#6E7B8B] shrink-0" />
                )}
                <span className="text-xs font-semibold text-[#2E2220] whitespace-nowrap">
                  {weatherEnv.seasonLabel}·{weatherEnv.weatherLabel}
                </span>
                <span className="text-[11px] text-[#8A746D] tabular-nums truncate">
                  {weatherEnv.region.name} · {weatherEnv.tempC}°C
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#8B756E] shrink-0" />
            </button>
          ) : (
            <div className="w-full max-w-[244px] bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl p-2.5 shadow-sm flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {weatherEnv.weather === 'sunny' ? (
                    <Sun className="w-3.5 h-3.5 text-[#C67B2E] shrink-0" />
                  ) : weatherEnv.weather === 'rainy' ? (
                    <CloudRain className="w-3.5 h-3.5 text-[#4676A4] shrink-0" />
                  ) : (
                    <Cloud className="w-3.5 h-3.5 text-[#6E7B8B] shrink-0" />
                  )}
                  <span className="text-xs font-semibold text-[#2E2220] whitespace-nowrap">
                    季节气象滤镜
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] text-[#8A746D] tabular-nums">
                    {weatherEnv.dateLabel} · {weatherEnv.tempC}°C
                  </span>
                  <button
                    type="button"
                    onClick={() => setWeatherOpen(false)}
                    className="p-0.5 rounded-md text-[#8B756E] hover:bg-[#F5ECE5] transition-colors cursor-pointer"
                    aria-label="收起季节气象滤镜"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#7D665E] border-t border-[#EFE5DC] pt-1.5">
                <span className="inline-flex items-center gap-1 truncate">
                  <MapPin className="w-3 h-3 text-[#B65F73] shrink-0" />
                  <span className="truncate">{weatherEnv.region.studioName}</span>
                </span>
                <span className="text-[10px] text-[#9A857E] tabular-nums shrink-0 ml-1">
                  {weatherEnv.region.coordsLabel}
                </span>
              </div>

              {/* Simulated City Location Switcher */}
              <div className="grid grid-cols-5 gap-1" role="group" aria-label="模拟城市位置">
                {WEATHER_REGIONS.map((reg) => {
                  const selected = reg.id === weatherEnv.region.id;
                  return (
                    <button
                      key={reg.id}
                      type="button"
                      onClick={() => onChangeWeatherRegion(reg.id)}
                      className={`py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#2E2220] text-[#FFFDFB]'
                          : 'bg-[#F6EFE9] text-[#5C4944] hover:bg-[#EDE2D8]'
                      }`}
                    >
                      {reg.name}
                    </button>
                  );
                })}
              </div>

              {/* Season Switcher (triggers seasonal lighting & festival event alert) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-[#8B766F]">
                  <span>季节切换 · 同步节日限定活动</span>
                  <button
                    type="button"
                    onClick={onOpenFestivalPrompt}
                    className="font-semibold hover:underline cursor-pointer"
                    style={{ color: activeFestivalEvent.accentHex }}
                  >
                    {activeFestivalEvent.festivalName}活动
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1" role="group" aria-label="季节切换">
                  {SEASON_OPTIONS.map((opt) => {
                    const active = weatherEnv.season === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeSeason(opt.id)}
                        title={`切换至${opt.name} · 开启${opt.festivalShort}限定活动`}
                        className={`py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer border ${
                          active
                            ? 'bg-[#2E2220] border-[#2E2220] text-[#FFFDFB]'
                            : 'bg-[#FAF4EE] border-[#E7DAD0] text-[#5C4944] hover:bg-[#F2E6DC]'
                        }`}
                      >
                        {opt.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weather Refraction Mode Switcher */}
              <div className="grid grid-cols-3 gap-1" role="group" aria-label="天气光影滤镜">
                {WEATHER_OPTIONS.map((opt) => {
                  const active = weatherEnv.weather === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeWeather(opt.id)}
                      title={opt.shortDesc}
                      className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer border ${
                        active
                          ? 'bg-[#C7496C] border-[#C7496C] text-[#FFFDFB]'
                          : 'bg-[#FFFDFB] border-[#E7DAD0] text-[#5C4944] hover:bg-[#F7EFE8]'
                      }`}
                    >
                      {opt.id === 'sunny' ? (
                        <Sun className="w-3 h-3 shrink-0" />
                      ) : opt.id === 'rainy' ? (
                        <CloudRain className="w-3 h-3 shrink-0" />
                      ) : (
                        <Cloud className="w-3 h-3 shrink-0" />
                      )}
                      <span>{opt.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-start justify-between gap-2 text-[11px] leading-relaxed text-[#7A645D]">
                <span className="flex-1">{weatherEnv.moodNote}</span>
                {weatherEnv.isManualOverride && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeWeather(null);
                      onChangeSeason(null);
                    }}
                    className="text-[11px] font-medium text-[#C7496C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    恢复当日
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Top-Center: 5-Finger Focus & Progress Bar + Macro Loupe Control Bar */}
        <div className="flex flex-col items-center gap-1.5 shrink-0">
          <div className="pointer-events-auto bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl p-1 shadow-sm flex items-center gap-0.5 xl:gap-1">
            <button
              type="button"
              onClick={() => onFocusFinger(null)}
              className={`inline-flex items-center gap-1 xl:gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                focusedFinger === null
                  ? 'bg-[#2E2220] text-[#FFFDFB]'
                  : 'text-[#5C4944] hover:bg-[#F5ECE5]'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              <span>全手</span>
            </button>

            <div className="w-px h-5 bg-[#EAE0D7] mx-0.5" />

            {summaries.map((nail, idx) => {
              const isActive = focusedFinger === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onFocusFinger(idx)}
                  title={`${FINGER_NAMES[idx]} (${idx + 1}) · 覆盖率 ${nail.coverage}%`}
                  className={`flex items-center gap-1 xl:gap-1.5 px-1.5 xl:px-2 py-1.5 rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#C7496C] text-[#FFFDFB] font-semibold'
                      : 'text-[#4F3D39] hover:bg-[#F5ECE5]'
                  }`}
                >
                  <span
                    className="w-2.5 h-3.5 rounded-t-full rounded-b-sm border border-black/15 shrink-0"
                    style={{
                      backgroundColor: nail.dominantHex || '#F5D5D0',
                    }}
                  />
                  <span className="hidden md:inline">{FINGER_NAMES[idx].replace('指', '')}</span>
                  <span className="md:hidden tabular-nums">{idx + 1}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isActive ? 'text-white/90' : 'text-[#87726C]'
                    }`}
                  >
                    {nail.cured ? '✓' : `${nail.coverage}%`}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Macro Detail Loupe Strip (appears cleanly when magnifying a single finger) */}
          {focusedFinger !== null && (
            <div className="pointer-events-auto bg-[#FFFDFB] border border-[#DFCEBF] rounded-xl px-2.5 py-1 shadow-sm flex items-center gap-2 text-xs">
              <span className="font-medium text-[#2E2220] whitespace-nowrap">
                {FINGER_NAMES[focusedFinger]} · 点旁指直切
              </span>
              <span className="text-[#DACBC0]" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={onToggleMacroUltra}
                title="切换微距放大倍率 (快捷键 M)"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  macroUltra
                    ? 'bg-[#C7496C] text-[#FFFDFB]'
                    : 'bg-[#F5EDE6] text-[#4E3B36] hover:bg-[#EDE1D7]'
                }`}
              >
                {macroUltra ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                <span className="tabular-nums">{macroUltra ? '4.7× 超清微距' : '3.2× 精绘视角'}</span>
              </button>
              <button
                type="button"
                onClick={() => onFocusFinger(null)}
                title="返回全手视图 (快捷键 0 或点击空白处)"
                className="px-2 py-1 rounded-lg text-[#6C5650] hover:bg-[#F5ECE5] transition-colors cursor-pointer whitespace-nowrap"
              >
                返回全手
              </button>
            </div>
          )}
        </div>

        {/* Top-Right: Utility Bar + Hand Pose Switcher + Hand Accessories Panel */}
        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="pointer-events-auto bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl p-1 shadow-sm flex items-center gap-1">
            {careerOrder ? (
              <>
                <div
                  className="flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#9E6B24] tabular-nums whitespace-nowrap"
                  title="樱花金币"
                >
                  <img
                    src={CAREER_ASSETS.icons.coin}
                    alt=""
                    className="w-4 h-4 object-contain shrink-0"
                  />
                  <span>{coins}</span>
                </div>
                <div
                  className="flex items-center gap-1 pr-2 py-1 text-xs font-semibold text-[#B04565] tabular-nums whitespace-nowrap"
                  title="沙龙口碑"
                >
                  <img
                    src={CAREER_ASSETS.icons.reputation}
                    alt=""
                    className="w-4 h-4 object-contain shrink-0"
                  />
                  <span>{careerReputation}</span>
                </div>
                {onBackToLobby && (
                  <button
                    type="button"
                    onClick={onBackToLobby}
                    title="返回前台迎客柜台"
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-[#54413D] hover:bg-[#F5ECE5] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Store className="w-3.5 h-3.5 text-[#C7496C]" />
                    <span className="hidden xl:inline">前台</span>
                  </button>
                )}
              </>
            ) : (
              mode === 'ORDERS' && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#8A6128] tabular-nums whitespace-nowrap">
                  <Coins className="w-3.5 h-3.5 text-[#C59648]" />
                  <span>{coins}</span>
                </div>
              )
            )}

            <button
              type="button"
              onClick={onUndo}
              disabled={undoCount <= 0}
              title={undoCount > 0 ? `撤回上一步 (Ctrl+Z) · 可撤回 ${undoCount} 步` : '暂无可撤回记录 (Ctrl+Z)'}
              aria-label="撤回"
              className={`px-2 py-1.5 rounded-lg transition-colors flex items-center gap-1 ${
                undoCount > 0
                  ? 'text-[#54413D] hover:bg-[#F5ECE5] cursor-pointer'
                  : 'text-[#B8A7A0] opacity-55 cursor-not-allowed'
              }`}
            >
              <Undo2 className="w-4 h-4" />
              {undoCount > 0 && (
                <span className="text-[11px] font-medium tabular-nums leading-none">{undoCount}</span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? '开启音效' : '静音'}
              aria-label={muted ? '开启音效' : '静音'}
              className="p-2 rounded-lg text-[#54413D] hover:bg-[#F5ECE5] transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onPause}
              title="设置与暂停菜单 · 切换背景音乐 (Esc)"
              aria-label="设置与暂停"
              className="p-2 rounded-lg text-[#54413D] hover:bg-[#F5ECE5] transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>

          {/* Workspace Hand Pose Switcher: 摊开 · 握拳 · 比心 + 瑜伽解锁动态艺术姿 */}
          <div
            className="pointer-events-auto bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl p-1 shadow-sm flex flex-wrap items-center justify-end gap-0.5 xl:gap-1 max-w-[330px] xl:max-w-none"
            role="group"
            aria-label="切换手部姿势"
          >
            <span className="hidden xl:inline pl-2 pr-1 text-[11px] font-medium text-[#86716B] whitespace-nowrap">
              手势
            </span>
            {HAND_POSES.map((p) => {
              const isActive = handPose === p.id;
              const isLocked = Boolean(p.requiresYoga && !yogaPosesUnlocked);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChangeHandPose(p.id)}
                  title={
                    isLocked
                      ? `${p.name} · 完成「手部护理 → 指尖瑜伽」即可解锁动态艺术照姿态`
                      : `${p.name} · ${p.subtitle} (快捷键 P 切换)`
                  }
                  className={`inline-flex items-center gap-1 xl:gap-1.5 px-2 xl:px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#C7496C] text-[#FFFDFB] font-semibold'
                      : isLocked
                        ? 'text-[#9B8780] bg-[#FAF4EF] hover:bg-[#F3E8E0]'
                        : p.isDynamicArtPose
                          ? 'text-[#8B3350] bg-[#FDF3F6] hover:bg-[#F9E6EC]'
                          : 'text-[#52403C] hover:bg-[#F5ECE5]'
                  }`}
                >
                  {isLocked ? (
                    <Lock className="w-3 h-3 shrink-0 text-[#A88F86]" />
                  ) : (
                    <PoseMiniIcon pose={p.id} active={isActive} />
                  )}
                  <span>{p.name}</span>
                </button>
              );
            })}
          </div>

          {/* Workspace Hand Accessories Bar: Rings & Bracelets */}
          <div className="pointer-events-auto bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl shadow-sm overflow-hidden w-[216px] xl:w-[240px]">
            <button
              type="button"
              onClick={() => setAccessoriesOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#FAF4EE] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <Gem className="w-3.5 h-3.5 text-[#C59648] shrink-0" />
                <span className="text-xs font-semibold text-[#2E2220] whitespace-nowrap">手部配饰</span>
                <span className="text-[11px] text-[#8A746D] tabular-nums truncate">
                  {equippedRingCount > 0 ? `${equippedRingCount}枚戒` : '素指'}
                  {accessories.bracelet !== 'none' ? ' · 腕饰' : ''}
                </span>
              </div>
              {accessoriesOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#8B756E] shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#8B756E] shrink-0" />
              )}
            </button>

            {accessoriesOpen && (
              <div className="px-2.5 pb-2.5 pt-1.5 border-t border-[#F0E6DE] space-y-2">
                {/* Sub-tabs: Rings / Bracelets */}
                <div className="grid grid-cols-2 gap-1 bg-[#F5EDE6] p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setAccessoryTab('ring')}
                    className={`py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      accessoryTab === 'ring'
                        ? 'bg-[#FFFDFB] text-[#2E2220] shadow-xs'
                        : 'text-[#77625C] hover:text-[#2E2220]'
                    }`}
                  >
                    指间戒指
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccessoryTab('bracelet')}
                    className={`py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      accessoryTab === 'bracelet'
                        ? 'bg-[#FFFDFB] text-[#2E2220] shadow-xs'
                        : 'text-[#77625C] hover:text-[#2E2220]'
                    }`}
                  >
                    腕间手链
                  </button>
                </div>

                {accessoryTab === 'ring' ? (
                  <div className="space-y-2">
                    {/* Finger target selector (食指 / 中指 / 无名指 / 小拇指) */}
                    <div className="grid grid-cols-4 gap-1" role="group" aria-label="选择佩戴戒指的手指">
                      {ringFingerChoices.map((fIdx) => {
                        const selected = ringFingerIdx === fIdx;
                        const hasRing = Boolean(accessories.rings[fIdx] && accessories.rings[fIdx] !== 'none');
                        return (
                          <button
                            key={fIdx}
                            type="button"
                            onClick={() => setRingFingerIdx(fIdx)}
                            className={`relative py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              selected
                                ? 'bg-[#2E2220] text-[#FFFDFB]'
                                : 'bg-[#F8F2EC] text-[#5B4843] hover:bg-[#EFE5DC]'
                            }`}
                          >
                            <span>{FINGER_NAMES[fIdx].replace('指', '')}</span>
                            {hasRing && (
                              <span
                                className={`inline-block w-1.5 h-1.5 rounded-full ml-1 align-middle ${
                                  selected ? 'bg-[#F5C57B]' : 'bg-[#C7496C]'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* 6 Ring Styles */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {RING_CATALOG.map((ring) => {
                        const isActive = activeRingStyle === ring.id;
                        return (
                          <button
                            key={ring.id}
                            type="button"
                            onClick={() => onChangeRing(ringFingerIdx, ring.id)}
                            title={`${FINGER_NAMES[ringFingerIdx]}佩戴：${ring.name} (${ring.desc})`}
                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap ${
                              isActive
                                ? 'bg-[#C7496C] border-[#C7496C] text-[#FFFDFB] font-semibold'
                                : 'bg-white border-[#EAE0D7] text-[#4E3C38] hover:bg-[#FAF2EB]'
                            }`}
                          >
                            <RingMiniIcon style={ring.id} active={isActive} />
                            <span className="truncate">{ring.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {BRACELET_CATALOG.map((item) => {
                      const isActive = accessories.bracelet === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onChangeBracelet(item.id)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap ${
                            isActive
                              ? 'bg-[#C7496C] border-[#C7496C] text-[#FFFDFB] font-semibold'
                              : 'bg-white border-[#EAE0D7] text-[#4E3C38] hover:bg-[#FAF2EB]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <BraceletMiniIcon id={item.id} active={isActive} />
                            <span>{item.name}</span>
                          </span>
                          <span
                            className={`text-[11px] ${
                              isActive ? 'text-white/85' : 'text-[#8B7670]'
                            }`}
                          >
                            {item.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Transient non-blocking feedback toast (top-center below finger strip) */}
      {toastText && (
        <div className="self-center mt-2 px-4 py-1.5 rounded-lg bg-[#2E2220] text-[#FFFDFB] text-xs font-medium shadow-sm">
          {toastText}
        </div>
      )}

      {/* BOTTOM PERIMETER ATELIER DOCK */}
      <div className="w-full max-w-[1160px] mx-auto flex flex-col items-center gap-2">
        {/* Contextual Swatch / Tool Options Tray */}
        <div className="pointer-events-auto w-full bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl px-3 py-2 shadow-sm">
          {/* HAND CARE SPA PREP PANEL: Hand Cream + Cuticle Oil + Nail Plate Brightening */}
          {dockPanel === 'care' && (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectTool('cream')}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    activeTool === 'cream'
                      ? 'bg-[#C7496C] border-[#C7496C] text-[#FFFDFB] font-semibold'
                      : 'bg-white border-[#E5D7CC] text-[#4C3A36] hover:bg-[#FAF2EB]'
                  }`}
                >
                  <span>1. 涂抹护手霜</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      activeTool === 'cream' ? 'text-white/90' : 'text-[#87716B]'
                    }`}
                  >
                    {creamPct >= 100 ? '✓ 已吸收' : `${creamPct}%`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTool('oil')}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    activeTool === 'oil'
                      ? 'bg-[#C7496C] border-[#C7496C] text-[#FFFDFB] font-semibold'
                      : 'bg-white border-[#E5D7CC] text-[#4C3A36] hover:bg-[#FAF2EB]'
                  }`}
                >
                  <span>2. 按摩指缘油</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      activeTool === 'oil' ? 'text-white/90' : 'text-[#87716B]'
                    }`}
                  >
                    {oiledCount >= 5 ? '✓ 5/5 指' : `${oiledCount}/5 指`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTool('exfoliate')}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    activeTool === 'exfoliate'
                      ? 'bg-[#C7496C] border-[#C7496C] text-[#FFFDFB] font-semibold'
                      : 'bg-white border-[#E5D7CC] text-[#4C3A36] hover:bg-[#FAF2EB]'
                  }`}
                >
                  <span>3. 甲面亮白</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      activeTool === 'exfoliate' ? 'text-white/90' : 'text-[#87716B]'
                    }`}
                  >
                    {brightenedCount >= 5
                      ? '✓ 5/5 透亮'
                      : pendingBrightenCount > 0
                        ? `待照灯 ${pendingBrightenCount}`
                        : `${exfoliatedCount}/5 指`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTool('yoga')}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    activeTool === 'yoga'
                      ? 'bg-[#C7496C] border-[#C7496C] text-[#FFFDFB] font-semibold'
                      : handCare.yogaCompleted
                        ? 'bg-[#FDF4F7] border-[#E7C0CE] text-[#9A3555] hover:bg-[#FCE9F0]'
                        : 'bg-white border-[#E5D7CC] text-[#4C3A36] hover:bg-[#FAF2EB]'
                  }`}
                >
                  <span>4. 指尖瑜伽</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      activeTool === 'yoga'
                        ? 'text-white/90'
                        : handCare.yogaCompleted
                          ? 'text-[#B53D62] font-semibold'
                          : 'text-[#87716B]'
                    }`}
                  >
                    {handCare.yogaCompleted ? '✓ 已解锁动态姿' : `${handCare.yogaStep}/5 步`}
                  </span>
                </button>

                {pendingBrightenCount > 0 && (
                  <button
                    type="button"
                    onClick={onUvCure}
                    disabled={isUvCuring}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                      isUvCuring
                        ? 'bg-[#EFE8F6] border-[#D8CBE8] text-[#7D669B] cursor-wait'
                        : 'bg-[#6F4EA8] border-[#6F4EA8] text-[#FFFDFB] hover:bg-[#5E3F95] cursor-pointer'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isUvCuring ? 'UV 亮白中...' : 'UV 照灯亮白'}</span>
                  </button>
                )}

                {activeTool === 'yoga' && handCare.yogaCompleted && (
                  <>
                    <button
                      type="button"
                      onClick={() => onChangeHandPose(handPose === 'lotus' ? 'swan' : 'lotus')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#2E2220] hover:bg-[#443330] text-[#FFFDFB] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#F6C87E]" />
                      <span>切换{handPose === 'lotus' ? '天鹅漫舞' : '兰花轻舒'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRestartYoga}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E2D4C9] bg-white hover:bg-[#FAF2EB] text-[#5B4843] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>重练</span>
                    </button>
                  </>
                )}

                {/* Compact visual 5-step indicator for active per-finger / yoga step */}
                {activeTool === 'yoga' ? (
                  <div className="hidden lg:flex items-center gap-1 pl-0.5" aria-label="指尖瑜伽拉伸进度">
                    {FINGER_YOGA_STEPS.map((st) => {
                      const done = handCare.yogaStep > st.step || handCare.yogaCompleted;
                      const current = !handCare.yogaCompleted && handCare.yogaStep === st.step;
                      return (
                        <span
                          key={st.step}
                          title={`${st.step + 1}. ${st.title}：${done ? '已完成' : current ? '进行中' : '待拉伸'}`}
                          className={`w-2.5 h-2.5 rounded-full border transition-colors ${
                            done
                              ? 'bg-[#C7496C] border-[#9E3554]'
                              : current
                                ? 'bg-[#F8C2D4] border-[#C7496C]'
                                : 'bg-[#F3EAE2] border-[#D8C9BE]'
                          }`}
                        />
                      );
                    })}
                  </div>
                ) : activeTool === 'exfoliate' ? (
                  <div className="hidden lg:flex items-center gap-1 pl-0.5" aria-label="甲面亮白进度">
                    {handCare.brightenedNails.map((bright, i) => {
                      const exf = handCare.exfoliatedNails[i];
                      return (
                        <span
                          key={i}
                          title={`${FINGER_NAMES[i]}：${bright ? '已照灯透亮' : exf ? '已涂去角质霜（待 UV 照灯）' : '待涂去角质霜'}`}
                          className={`w-2.5 h-2.5 rounded-full border transition-colors ${
                            bright
                              ? 'bg-[#6CC5B8] border-[#429C90]'
                              : exf
                                ? 'bg-[#B998E5] border-[#7E5BB0]'
                                : 'bg-[#F3EAE2] border-[#D8C9BE]'
                          }`}
                        />
                      );
                    })}
                  </div>
                ) : (
                  <div className="hidden lg:flex items-center gap-1 pl-0.5" aria-label="指缘油护理进度">
                    {handCare.cuticleOiled.map((done, i) => (
                      <span
                        key={i}
                        title={`${FINGER_NAMES[i]}：${done ? '已涂指缘油' : '待护理'}`}
                        className={`w-2.5 h-2.5 rounded-full border transition-colors ${
                          done
                            ? 'bg-[#D7A246] border-[#B9832C]'
                            : 'bg-[#F3EAE2] border-[#D8C9BE]'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 ml-auto text-xs">
                <span
                  className={
                    (activeTool === 'yoga' && handCare.yogaCompleted) || handCare.completed
                      ? 'font-semibold text-[#2E7D55]'
                      : 'text-[#745F58]'
                  }
                >
                  {activeTool === 'yoga'
                    ? handCare.yogaCompleted
                      ? '指尖瑜伽已完成 · 护理额外 +8 分，艺术照「兰花轻舒」「天鹅漫舞」动态姿已解锁'
                      : `${FINGER_YOGA_STEPS[Math.min(4, handCare.yogaStep)]?.cue ?? '跟随画布高亮光环依次点击拉伸'}`
                    : handCare.completed
                      ? handCare.yogaCompleted
                        ? '全套凝脂护理 + 指尖瑜伽已完成 · 最高 +23 积分 / +90 金币'
                        : '凝脂护理已完成（+15 积分），试试「4. 指尖瑜伽」解锁动态艺术姿！'
                      : activeTool === 'cream'
                        ? '在手背轻揉涂抹护手霜，焕现细腻丝滑质感（全套护理 +15 积分）'
                        : activeTool === 'oil'
                          ? '轻点或滑过五指指缘滴涂玫瑰指缘油（全套护理 +15 积分）'
                          : pendingBrightenCount > 0
                            ? `已涂抹去角质霜（${exfoliatedCount}/5 指），点击「UV 照灯」令暗沉边缘焕现透亮`
                            : '轻刷去角质霜覆盖五指甲面边缘，再触发 UV 照灯激活透亮光泽'}
                </span>
              </div>
            </div>
          )}

          {/* COLOR TOOLS: Polish / French / Blush / Airbrush / Gradient / Liner */}
          {(dockPanel === 'polish' ||
            dockPanel === 'french' ||
            dockPanel === 'blush' ||
            dockPanel === 'airbrush' ||
            dockPanel === 'gradient' ||
            dockPanel === 'liner') && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* Collection Switcher + Custom Session Swatches Tab */}
                <div className="flex items-center gap-1 bg-[#F5EDE6] p-0.5 rounded-lg">
                  {COLOR_COLLECTIONS.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setCollection(col.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        collection === col.id
                          ? 'bg-[#FFFDFB] text-[#2E2220] shadow-xs'
                          : 'text-[#77625C] hover:text-[#2E2220]'
                      }`}
                    >
                      {col.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setCollection('custom');
                      if (customSwatches.length === 0) {
                        setPaletteTab('picker');
                        setPaletteOpen(true);
                      }
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      collection === 'custom'
                        ? 'bg-[#FFFDFB] text-[#C7496C] shadow-xs font-semibold'
                        : 'text-[#77625C] hover:text-[#2E2220]'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span>自由色卡</span>
                    {customSwatches.length > 0 && (
                      <span className="text-[11px] tabular-nums opacity-80">{customSwatches.length}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollection('lab')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      collection === 'lab'
                        ? 'bg-[#FFFDFB] text-[#C7496C] shadow-xs font-semibold'
                        : 'text-[#77625C] hover:text-[#2E2220]'
                    }`}
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    <span>配色实验室</span>
                  </button>
                </div>

                {/* Salon Polish Swatches OR Saved Session Custom Swatches OR Mood Color Lab */}
                <div className="flex items-center gap-2 overflow-x-auto salon-scroll py-0.5">
                  {collection === 'lab' ? (
                    <>
                      <div className="flex items-center gap-1 pr-1.5 border-r border-[#EAE0D7] shrink-0">
                        {COLOR_LAB_MOODS.map((mood) => {
                          const activeMood = mood.id === colorLabPalette.moodId;
                          return (
                            <button
                              key={mood.id}
                              type="button"
                              onClick={() => onSelectColorLabMood(mood.id)}
                              className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                activeMood
                                  ? 'bg-[#2E2220] text-[#FFFDFB]'
                                  : 'bg-[#F6EFE9] text-[#5C4944] hover:bg-[#EDE2D8]'
                              }`}
                            >
                              {mood.name}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {colorLabPalette.swatches.map((sw) => {
                          const targetHex =
                            dockPanel === 'gradient'
                              ? gradientActiveSlot === 'a'
                                ? gradientColorAHex
                                : gradientColorBHex
                              : activeColorHex;
                          const selected = targetHex.toUpperCase() === sw.hex.toUpperCase();
                          return (
                            <button
                              key={sw.fingerIndex}
                              type="button"
                              onClick={() =>
                                handlePickLabSwatchWithTool(
                                  sw.hex,
                                  `${colorLabPalette.moodName}·${sw.name}`
                                )
                              }
                              title={`${sw.fingerLabel}（${sw.roleLabel}）· ${sw.name} ${sw.hex}`}
                              className={`flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-lg border text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                selected
                                  ? 'border-[#C7496C] bg-[#FDF3F6] text-[#2E2220] font-semibold'
                                  : 'border-[#EAE0D7] bg-white text-[#5B4843] hover:border-[#D4BEB2]'
                              }`}
                            >
                              <span
                                className="w-5 h-5 rounded-full border border-black/10 shrink-0 shadow-inner"
                                style={{ backgroundColor: sw.hex }}
                              />
                              <span className="text-[11px]">{sw.fingerLabel}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5 pl-1 shrink-0">
                        <button
                          type="button"
                          onClick={onRemixColorLab}
                          title="按当前心情重新生成五色和谐调色盘"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#E5D7CC] bg-white hover:bg-[#FAF4EE] text-[#4E3B36] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>换一组</span>
                        </button>
                        <button
                          type="button"
                          onClick={onApplyColorLabToFiveFingers}
                          title="将五色和谐调色盘一键同步至五指"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>五指试色</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPaletteTab('lab');
                            setPaletteOpen(true);
                          }}
                          title="展开完整配色实验室面板（支持单色锁定与整组存卡）"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-dashed border-[#C7496C]/55 bg-[#FDF6F8] hover:bg-[#FCECF1] text-[#B3395B] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <FlaskConical className="w-3 h-3" />
                          <span>详情</span>
                        </button>
                      </div>
                    </>
                  ) : collection === 'custom' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setPaletteTab('picker');
                          setPaletteOpen((v) => !v);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-dashed border-[#C7496C]/60 bg-[#FDF6F8] text-[#B3395B] hover:bg-[#FCECF1] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{paletteOpen ? '收回调色板' : '调配新色'}</span>
                      </button>

                      {customSwatches.length === 0 ? (
                        <span className="text-xs text-[#8A756E] whitespace-nowrap pl-1">
                          暂无临时色卡，点击左侧自由调色板拖动矩阵或 RGB 滑块保存
                        </span>
                      ) : (
                        customSwatches.map((swatch) => {
                          const selected = swatch.id === effectiveActiveColorId;
                          return (
                            <div
                              key={swatch.id}
                              className={`group flex items-center gap-1 pl-1 pr-1.5 py-1 rounded-lg border text-xs transition-all whitespace-nowrap shrink-0 ${
                                selected
                                  ? 'border-[#C7496C] bg-[#FDF3F6] text-[#2E2220] font-semibold'
                                  : 'border-[#EAE0D7] bg-white text-[#5B4843] hover:border-[#D4BEB2]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => onSelectColorId(swatch.id)}
                                title={`${swatch.name} · ${swatch.hex}`}
                                className="flex items-center gap-1.5 cursor-pointer"
                              >
                                <span
                                  className="w-5 h-5 rounded-full border border-black/10 shrink-0 shadow-inner"
                                  style={{ backgroundColor: swatch.hex }}
                                />
                                <span className="font-mono text-[11px] tabular-nums">{swatch.hex}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteCustomSwatch(swatch.id)}
                                title={`移除 ${swatch.name}`}
                                aria-label={`移除 ${swatch.name}`}
                                className="p-0.5 rounded text-[#8E7770] hover:text-[#A93858] cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </>
                  ) : (
                    filteredColors.map((c) => {
                      const selected = c.id === effectiveActiveColorId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onSelectColorId(c.id)}
                          title={c.name}
                          className={`group flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-lg border text-xs transition-all cursor-pointer whitespace-nowrap ${
                            selected
                              ? 'border-[#C7496C] bg-[#FDF3F6] text-[#2E2220] font-semibold'
                              : 'border-[#EAE0D7] bg-white text-[#5B4843] hover:border-[#D4BEB2]'
                          }`}
                        >
                          <span
                            className="w-5 h-5 rounded-full border border-black/10 shrink-0 shadow-inner"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span className="hidden lg:inline">{c.name}</span>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Brush size & quick fill helpers */}
                <div className="flex items-center gap-1.5 ml-auto">
                  {dockPanel !== 'airbrush' && (
                    <div className="flex items-center bg-[#F5EDE6] p-0.5 rounded-lg text-[11px]">
                      {(['sm', 'md', 'lg'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => onChangeBrushSize(sz)}
                          className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                            brushSize === sz
                              ? 'bg-[#FFFDFB] text-[#2E2220]'
                              : 'text-[#79645E] hover:text-[#2E2220]'
                          }`}
                        >
                          {dockPanel === 'gradient'
                            ? sz === 'sm'
                              ? '局部'
                              : sz === 'md'
                                ? '柔和'
                                : '全甲'
                            : sz === 'sm'
                              ? '细'
                              : sz === 'md'
                                ? '中'
                                : '粗'}
                        </button>
                      ))}
                    </div>
                  )}

                  {dockPanel === 'polish' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onQuickFill(false)}
                        title={`用「${activeColorName}」快速涂匀当前指甲`}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E2D4C9] text-xs font-medium text-[#4D3B37] hover:bg-[#FAF2EB] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        涂满本指
                      </button>
                      <button
                        type="button"
                        onClick={onCloneToAll}
                        title="将当前指甲的配色与样式同步到全部五指"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2D4C9] text-xs font-medium text-[#4D3B37] hover:bg-[#FAF2EB] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>同步五指</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Polish Overlay Texture Selector Row ("叠色纹理": 裂纹漆 / 流沙颗粒 / 极光镭射粉) */}
              {dockPanel === 'polish' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F2E9E1]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#3A2B28] pr-1 whitespace-nowrap">
                      <Layers className="w-3.5 h-3.5 text-[#C7496C]" />
                      <span>叠色纹理</span>
                    </span>
                    {POLISH_OVERLAY_TEXTURES.map((tex) => {
                      const selected = activePolishOverlay === tex.id;
                      return (
                        <button
                          key={tex.id}
                          type="button"
                          onClick={() => onSelectPolishOverlay(tex.id)}
                          title={`${tex.name} · ${tex.shortDesc}`}
                          className={`inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-lg border text-xs transition-all cursor-pointer whitespace-nowrap ${
                            selected
                              ? 'border-[#C7496C] bg-[#FDF3F6] text-[#2E2220] font-semibold ring-1 ring-[#C7496C]/25'
                              : 'border-[#E5D7CC] bg-white text-[#5A4742] hover:border-[#D4BEB2] hover:bg-[#FAF4EE]'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full border border-black/15 shrink-0 shadow-inner"
                            style={{ background: tex.previewStyle }}
                          />
                          <span>{tex.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5 ml-auto">
                    <span className="hidden lg:inline text-[11px] text-[#8A756E] whitespace-nowrap">
                      {activePolishOverlay === 'none'
                        ? '选择叠色纹理后，轻刷已上色甲面即可叠加层次质感'
                        : '涂刷已上色甲面即可渐层叠加，或一键全指叠涂'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onApplyPolishOverlay(false)}
                      title={
                        activePolishOverlay === 'none'
                          ? '清除当前指甲的叠色纹理'
                          : '将所选叠色纹理一键叠加到当前指甲'
                      }
                      className="px-2.5 py-1 rounded-lg border border-[#E2D4C9] bg-white hover:bg-[#FAF2EB] text-[#4D3B37] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {activePolishOverlay === 'none' ? '清除本指叠层' : '叠涂本指'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyPolishOverlay(true)}
                      title={
                        activePolishOverlay === 'none'
                          ? '清除全部五指的叠色纹理'
                          : '将所选叠色纹理一键叠加到全部五指'
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        activePolishOverlay === 'none'
                          ? 'border border-[#E2D4C9] bg-white text-[#6D5852] hover:bg-[#FAF2EB]'
                          : 'bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB]'
                      }`}
                    >
                      {activePolishOverlay === 'none' ? '清除五指叠层' : '叠涂五指'}
                    </button>
                  </div>
                </div>
              )}

              {/* Airbrush Mist Controls Row ("喷笔") */}
              {dockPanel === 'airbrush' && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1.5 border-t border-[#F2E9E1]">
                  <div className="flex flex-wrap items-center gap-4">
                    {/* Spray Spread Control */}
                    <label className="flex items-center gap-2 text-xs text-[#5A4742] whitespace-nowrap">
                      <span className="font-medium text-[#3A2B28]">扩散范围</span>
                      <input
                        type="range"
                        min={25}
                        max={100}
                        step={1}
                        value={Math.round(airbrushSpread * 100)}
                        onChange={(e) => onChangeAirbrushSpread(Number(e.target.value) / 100)}
                        aria-label="喷雾扩散范围"
                        className="w-24 sm:w-28 h-1.5 rounded-full accent-[#C7496C] cursor-pointer"
                      />
                      <span className="text-[11px] font-mono text-[#7C6760] tabular-nums w-8 text-right">
                        {Math.round(airbrushSpread * 100)}%
                      </span>
                      <span className="text-[11px] text-[#8E7871]">
                        {airbrushSpread < 0.45 ? '聚焦微雾' : airbrushSpread < 0.78 ? '柔边晕染' : '广域薄雾'}
                      </span>
                    </label>

                    <div className="hidden sm:block w-px h-4 bg-[#EADFD5]" />

                    {/* Spray Density Control */}
                    <label className="flex items-center gap-2 text-xs text-[#5A4742] whitespace-nowrap">
                      <span className="font-medium text-[#3A2B28]">喷雾浓度</span>
                      <input
                        type="range"
                        min={15}
                        max={100}
                        step={1}
                        value={Math.round(airbrushDensity * 100)}
                        onChange={(e) => onChangeAirbrushDensity(Number(e.target.value) / 100)}
                        aria-label="喷雾浓度"
                        className="w-24 sm:w-28 h-1.5 rounded-full accent-[#C7496C] cursor-pointer"
                      />
                      <span className="text-[11px] font-mono text-[#7C6760] tabular-nums w-8 text-right">
                        {Math.round(airbrushDensity * 100)}%
                      </span>
                      <span className="text-[11px] text-[#8E7871]">
                        {airbrushDensity < 0.38 ? '薄透轻纱' : airbrushDensity < 0.72 ? '自然渐层' : '浓郁显色'}
                      </span>
                    </label>
                  </div>

                  {/* Hardware Pressure Sensitivity Toggle + Quiet Metadata */}
                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={onToggleAirbrushPressure}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        airbrushPressureEnabled
                          ? 'border-[#C7496C] bg-[#FDF3F6] text-[#9E3554]'
                          : 'border-[#E2D4C9] bg-white text-[#6C5852] hover:bg-[#FAF2EB]'
                      }`}
                    >
                      <Gauge className="w-3.5 h-3.5 shrink-0" />
                      <span>压感适配：{airbrushPressureEnabled ? '开' : '关'}</span>
                    </button>
                    <span className="hidden xl:inline text-[11px] text-[#8A756E] whitespace-nowrap">
                      {hardwarePressureDetected
                        ? '已识别压感设备 · 轻重按压控雾'
                        : '支持压感笔 · 鼠标按住可叠加薄雾'}
                    </span>
                  </div>
                </div>
              )}

              {/* Dual-Color Gradient Overlay Controls Row ("渐变叠加") */}
              {dockPanel === 'gradient' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F2E9E1]">
                  {/* Dual Color Slots A -> Preview -> Swap -> B */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectGradientSlot('a')}
                      title={`起笔色：${gradientColorAName}（点击后在上方色卡或调色板中选色）`}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs transition-all cursor-pointer whitespace-nowrap ${
                        gradientActiveSlot === 'a'
                          ? 'border-[#C7496C] bg-[#FDF3F6] text-[#2E2220] font-semibold ring-1 ring-[#C7496C]/25'
                          : 'border-[#E5D7CC] bg-white text-[#5B4843] hover:border-[#D4BEB2]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0 shadow-inner"
                        style={{ backgroundColor: gradientColorAHex }}
                      />
                      <span className="text-[11px] text-[#8A746D]">起笔</span>
                      <span className="max-w-[74px] truncate">{gradientColorAName}</span>
                    </button>

                    <span
                      className="w-12 h-4 rounded-md border border-black/10 shadow-inner shrink-0"
                      aria-hidden="true"
                      style={{
                        background:
                          gradientStyle === 'linear'
                            ? `linear-gradient(90deg, ${gradientColorAHex}, ${gradientColorBHex})`
                            : `radial-gradient(circle, ${gradientColorAHex} 15%, ${gradientColorBHex} 95%)`,
                      }}
                    />

                    <button
                      type="button"
                      onClick={onSwapGradientColors}
                      title="互换起笔色与落笔色"
                      aria-label="互换起笔色与落笔色"
                      className="p-1.5 rounded-lg border border-[#E5D7CC] bg-white text-[#5E4A45] hover:bg-[#FAF2EB] transition-colors cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectGradientSlot('b')}
                      title={`落笔色：${gradientColorBName}（点击后在上方色卡或调色板中选色）`}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs transition-all cursor-pointer whitespace-nowrap ${
                        gradientActiveSlot === 'b'
                          ? 'border-[#C7496C] bg-[#FDF3F6] text-[#2E2220] font-semibold ring-1 ring-[#C7496C]/25'
                          : 'border-[#E5D7CC] bg-white text-[#5B4843] hover:border-[#D4BEB2]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0 shadow-inner"
                        style={{ backgroundColor: gradientColorBHex }}
                      />
                      <span className="text-[11px] text-[#8A746D]">落笔</span>
                      <span className="max-w-[74px] truncate">{gradientColorBName}</span>
                    </button>
                  </div>

                  {/* Gradient Style (Linear / Radial) + Scope (Full / French Smile) */}
                  <div className="flex flex-wrap items-center gap-2 ml-auto">
                    <div className="flex items-center bg-[#F5EDE6] p-0.5 rounded-lg text-[11px]">
                      <button
                        type="button"
                        onClick={() => onChangeGradientStyle('linear')}
                        className={`px-2 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          gradientStyle === 'linear'
                            ? 'bg-[#FFFDFB] text-[#2E2220] shadow-xs'
                            : 'text-[#79645E] hover:text-[#2E2220]'
                        }`}
                      >
                        线性渐变
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeGradientStyle('radial')}
                        className={`px-2 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          gradientStyle === 'radial'
                            ? 'bg-[#FFFDFB] text-[#2E2220] shadow-xs'
                            : 'text-[#79645E] hover:text-[#2E2220]'
                        }`}
                      >
                        径向渐变
                      </button>
                    </div>

                    <div className="flex items-center bg-[#F5EDE6] p-0.5 rounded-lg text-[11px]">
                      <button
                        type="button"
                        onClick={() => onChangeGradientScope('full')}
                        className={`px-2 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          gradientScope === 'full'
                            ? 'bg-[#FFFDFB] text-[#2E2220] shadow-xs'
                            : 'text-[#79645E] hover:text-[#2E2220]'
                        }`}
                      >
                        全甲叠加
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeGradientScope('french')}
                        className={`px-2 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          gradientScope === 'french'
                            ? 'bg-[#FFFDFB] text-[#C7496C] font-semibold shadow-xs'
                            : 'text-[#79645E] hover:text-[#2E2220]'
                        }`}
                      >
                        法式微笑线
                      </button>
                    </div>

                    <span className="hidden xl:inline text-[11px] text-[#836E67] whitespace-nowrap">
                      按住甲面拖拽，按笔触方向渲染平滑渐层
                    </span>
                  </div>
                </div>
              )}

              {/* Texture Intensity Slider Row: Translucency / Pearl Density / Matte Strength */}
              <div className="flex items-center gap-3 pt-1.5 border-t border-[#F2E9E1]">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#54413D] whitespace-nowrap">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#C7496C]" />
                  <span>质感强度</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={1}
                  value={texturePct}
                  onChange={(e) => onChangeTextureIntensity(Number(e.target.value) / 100)}
                  aria-label="调整甲油半透明度与封层质感强度"
                  className="flex-1 max-w-xs h-1.5 accent-[#C7496C] cursor-pointer"
                />
                <span className="text-xs font-semibold text-[#2E2220] tabular-nums whitespace-nowrap">
                  {texturePct}% · {textureDescriptor}
                </span>
                <span className="hidden md:inline text-[11px] text-[#836E67] whitespace-nowrap">
                  调节甲油清透半透明感、珠光密度与哑光质感
                </span>
              </div>
            </div>
          )}

          {/* NAIL SHAPE PANEL + Floating Real-Time Contour Preview Popover */}
          {dockPanel === 'shape' && (() => {
            const previewShapeMeta = hoveredShape
              ? NAIL_SHAPES.find((item) => item.id === hoveredShape) ?? null
              : null;
            const previewNote = hoveredShape ? SHAPE_PREVIEW_NOTES[hoveredShape] : null;
            const isPreviewCurrent = hoveredShape !== null && currentNail?.shape === hoveredShape;
            const currentShapeMeta =
              NAIL_SHAPES.find((item) => item.id === currentNail?.shape) ?? NAIL_SHAPES[0];

            return (
              <div
                ref={shapeTrayRef}
                className="relative flex flex-wrap items-center justify-between gap-2"
                onMouseLeave={() => {
                  if (!shapePreviewPinned) {
                    setHoveredShape(null);
                  }
                }}
              >
                {/* Floating Localized Nail Trim Preview Popover */}
                {hoveredShape && previewShapeMeta && previewNote && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`absolute bottom-full left-0 mb-3 w-[296px] max-w-[calc(100vw-2rem)] bg-[#FFFDFB] border border-[#E5D7CC] rounded-2xl shadow-lg p-3 z-30 transition-transform duration-150 ease-out will-change-transform ${
                      shapePreviewPinned ? 'pointer-events-auto' : 'pointer-events-none'
                    }`}
                    style={{
                      transform: `translate3d(${shapePreviewPos.left}px, 0, 0)`,
                    }}
                  >
                    <div className="flex items-stretch gap-3">
                      {/* Live High-DPI Localized Fingertip & Nail Silhouette Canvas */}
                      <div className="relative shrink-0 w-[118px] h-[146px] rounded-xl overflow-hidden border border-[#EAE0D7] bg-[#FBF7F3]">
                        <canvas
                          ref={shapePreviewCanvasRef}
                          className="w-full h-full block"
                          aria-label={`${FINGER_NAMES[previewFingerIndex]}应用${previewShapeMeta.name}剪裁预览`}
                        />
                      </div>

                      {/* Concise Editorial Silhouette Readout */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-sm font-semibold text-[#2E2220] truncate">
                              {previewShapeMeta.name}
                            </span>
                            {shapePreviewPinned && (
                              <button
                                type="button"
                                onClick={() => {
                                  setHoveredShape(null);
                                  setShapePreviewPinned(false);
                                }}
                                aria-label="关闭甲型预览"
                                className="p-0.5 rounded-md text-[#7B6660] hover:bg-[#F5ECE5] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 text-[11px] text-[#7D6862] mt-0.5">
                            <span>{FINGER_NAMES[previewFingerIndex]}实时预览</span>
                            <span aria-hidden="true">·</span>
                            <span>{previewNote.tipStyle}</span>
                          </div>

                          <p className="text-[11px] leading-[1.45] text-[#5B4843] mt-2">
                            {previewNote.silhouetteNote}
                          </p>
                        </div>

                        {/* Hairline Contour Comparison Legend & Action */}
                        <div className="pt-2 border-t border-[#F0E6DE] space-y-1.5">
                          <div className="flex flex-col gap-1 text-[10px] text-[#75605A]">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="inline-block w-3.5 h-0.5 rounded-full bg-[#C7496C]"
                                aria-hidden="true"
                              />
                              <span>
                                {isPreviewCurrent ? '当前已应用此甲型' : `剪裁后：${previewShapeMeta.name}`}
                              </span>
                            </div>
                            {!isPreviewCurrent && (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="inline-block w-3.5 border-t border-dashed border-[#8E746C]"
                                  aria-hidden="true"
                                />
                                <span>当前参考：{currentShapeMeta.name}</span>
                              </div>
                            )}
                          </div>

                          {shapePreviewPinned && !isPreviewCurrent ? (
                            <button
                              type="button"
                              onClick={() => {
                                onApplyShape(hoveredShape, applyAllScope);
                                setShapePreviewPinned(false);
                                setHoveredShape(null);
                              }}
                              className="w-full py-1.5 px-2.5 rounded-lg bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              应用至{applyAllScope ? '全部五指' : FINGER_NAMES[previewFingerIndex]}
                            </button>
                          ) : (
                            <div className="text-[10px] text-[#968078]">
                              {isPreviewCurrent
                                ? '点击其他甲型对比轮廓差异'
                                : `点击即修剪${applyAllScope ? '全部五指' : FINGER_NAMES[previewFingerIndex]}`}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Precision Caret Pointing to Active Shape Option */}
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-[6px] w-3 h-3 bg-[#FFFDFB] border-r border-b border-[#E5D7CC] rotate-45"
                      style={{ left: `${shapePreviewPos.caretX - 6}px` }}
                    />
                  </div>
                )}

                {/* Shape Option Buttons (Mouse Hover + Keyboard Focus + Mobile Finger-Glide) */}
                <div
                  className="flex items-center gap-1.5 overflow-x-auto salon-scroll"
                  onTouchStart={(e) => {
                    lastInputTouchRef.current = true;
                    const touch = e.touches[0];
                    if (!touch) return;
                    const btn = (e.target as HTMLElement)?.closest<HTMLElement>(
                      '[data-shape-option]'
                    );
                    const shapeId = btn?.dataset.shapeOption as NailShape | undefined;
                    if (shapeId && btn) {
                      touchStartShapeRef.current = shapeId;
                      touchSlidShapeRef.current = false;
                      updateShapePreviewAnchor(shapeId, btn);
                    }
                  }}
                  onTouchMove={(e) => {
                    const touch = e.touches[0];
                    if (!touch) return;
                    const hitEl = document
                      .elementFromPoint(touch.clientX, touch.clientY)
                      ?.closest<HTMLElement>('[data-shape-option]');
                    const shapeId = hitEl?.dataset.shapeOption as NailShape | undefined;
                    if (shapeId && hitEl && shapeId !== hoveredShape) {
                      touchSlidShapeRef.current = true;
                      updateShapePreviewAnchor(shapeId, hitEl);
                      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                        try {
                          navigator.vibrate(5);
                        } catch {
                          // ignore
                        }
                      }
                    }
                  }}
                  onTouchEnd={() => {
                    if (touchSlidShapeRef.current) {
                      setShapePreviewPinned(true);
                    }
                    touchStartShapeRef.current = null;
                  }}
                  onTouchCancel={() => {
                    touchStartShapeRef.current = null;
                    touchSlidShapeRef.current = false;
                  }}
                >
                  {NAIL_SHAPES.map((s) => {
                    const isActive = currentNail?.shape === s.id;
                    const isPreviewed = hoveredShape === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        data-shape-option={s.id}
                        onMouseEnter={(e) => {
                          lastInputTouchRef.current = false;
                          setShapePreviewPinned(false);
                          updateShapePreviewAnchor(s.id, e.currentTarget);
                        }}
                        onFocus={(e) => {
                          if (!lastInputTouchRef.current) {
                            updateShapePreviewAnchor(s.id, e.currentTarget);
                          }
                        }}
                        onBlur={(e) => {
                          const next = e.relatedTarget as Node | null;
                          if (!shapePreviewPinned && (!next || !shapeTrayRef.current?.contains(next))) {
                            setHoveredShape(null);
                          }
                        }}
                        onClick={() => {
                          onApplyShape(s.id, applyAllScope);
                          if (lastInputTouchRef.current || shapePreviewPinned) {
                            setShapePreviewPinned(false);
                            setHoveredShape(null);
                          }
                        }}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-[#C7496C] border-[#C7496C] text-[#FFFDFB]'
                            : isPreviewed
                              ? 'bg-[#FDF4F7] border-[#D9829B] text-[#2E2220]'
                              : 'bg-white border-[#E5D7CC] text-[#4C3A36] hover:bg-[#FAF2EB]'
                        }`}
                      >
                        <ShapeMiniIcon shape={s.id} active={isActive} />
                        <span>{s.name}</span>
                        <span className={isActive ? 'text-white/80 text-[11px]' : 'text-[#8C7771] text-[11px]'}>
                          {s.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setApplyAllScope((v) => !v)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F5EDE6] text-xs font-medium text-[#4F3D39] cursor-pointer whitespace-nowrap"
                >
                  作用范围：{applyAllScope ? '全部五指' : '仅当前指'}
                </button>
              </div>
            );
          })()}

          {/* FINISH TOPCOAT PANEL + Texture Intensity Slider */}
          {dockPanel === 'finish' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto salon-scroll">
                  {FINISH_TYPES.map((f) => {
                    const isActive = currentNail?.finish === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onApplyFinish(f.id, applyAllScope)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-[#C7496C] border-[#C7496C] text-[#FFFDFB]'
                            : 'bg-white border-[#E5D7CC] text-[#4C3A36] hover:bg-[#FAF2EB]'
                        }`}
                      >
                        <FinishMiniIcon finish={f.id} active={isActive} />
                        <span>{f.name}</span>
                        <span className={isActive ? 'text-white/80 text-[11px]' : 'text-[#8C7771] text-[11px]'}>
                          {f.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setApplyAllScope((v) => !v)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F5EDE6] text-xs font-medium text-[#4F3D39] cursor-pointer whitespace-nowrap"
                >
                  作用范围：{applyAllScope ? '全部五指' : '仅当前指'}
                </button>
              </div>

              <div className="flex items-center gap-3 pt-1.5 border-t border-[#F2E9E1]">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#54413D] whitespace-nowrap">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#C7496C]" />
                  <span>纹理滤镜强度</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={1}
                  value={texturePct}
                  onChange={(e) => onChangeTextureIntensity(Number(e.target.value) / 100)}
                  aria-label="调整磨砂微粒、裂纹深度、水滴立体度与封层光泽强度"
                  className="flex-1 max-w-xs h-1.5 accent-[#C7496C] cursor-pointer"
                />
                <span className="text-xs font-semibold text-[#2E2220] tabular-nums whitespace-nowrap">
                  {texturePct}% · {textureDescriptor}
                </span>
                <span className="hidden lg:inline text-[11px] text-[#836E67] whitespace-nowrap">
                  实时调节磨砂颗粒、冰裂肌理、水滴折射与水光质感
                </span>
              </div>
            </div>
          )}

          {/* GLITTER FLAKES PANEL */}
          {dockPanel === 'glitter' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 overflow-x-auto salon-scroll">
                {GLITTER_COLORS.map((g) => {
                  const isActive = activeGlitterId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => onSelectGlitterId(g.id)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'border-[#C7496C] bg-[#FDF3F6] text-[#2E2220] font-semibold'
                          : 'border-[#E5D7CC] bg-white text-[#54413D] hover:bg-[#FAF2EB]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/10"
                        style={{
                          background: `linear-gradient(135deg, ${g.colors[0]}, ${g.colors[1]}, ${g.colors[2]})`,
                        }}
                      />
                      <span>{g.name}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#7E6A64]">在甲面涂刷撒落碎钻</span>
                <div className="flex items-center bg-[#F5EDE6] p-0.5 rounded-lg text-[11px]">
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onChangeBrushSize(sz)}
                      className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                        brushSize === sz ? 'bg-[#FFFDFB] text-[#2E2220]' : 'text-[#79645E]'
                      }`}
                    >
                      {sz === 'sm' ? '密' : sz === 'md' ? '中' : '广'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* CHARMS & SEASONAL STICKER PACKS PANEL */}
          {dockPanel === 'charm' && (
            <div className="relative space-y-2">
              {/* Floating Seasonal Sticker Album Popover */}
              {seasonalAlbumOpen && (
                <div className="absolute bottom-full left-0 mb-3 w-full sm:w-[508px] bg-[#FFFDFB] border border-[#E5D7CC] rounded-2xl shadow-lg p-3 z-30">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFE5DC]">
                    <div className="flex items-center gap-1.5">
                      <Gift className="w-4 h-4 text-[#C7496C]" />
                      <span className="text-xs font-semibold text-[#2E2220]">季节与节日限定图鉴</span>
                      <span className="text-[11px] text-[#8A746D] tabular-nums">
                        ({totalSeasonalOwned}/{totalSeasonalCount})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSeasonalAlbumOpen(false)}
                      aria-label="关闭贴纸图鉴"
                      className="p-1 rounded-md text-[#7B6660] hover:bg-[#F5ECE5] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Season & Festival Pack Switcher Tabs */}
                  <div className="flex items-center gap-1 mt-2 overflow-x-auto salon-scroll">
                    {SEASONAL_STICKER_PACKS.map((pack) => {
                      const isTabActive = pack.id === activeAlbumPack.id;
                      const isCurrentSeason = pack.id === currentSeasonPack.id;
                      const packOwned = pack.stickers.filter(
                        (st) => (seasonalCollection[st.id] ?? 0) > 0
                      ).length;
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          onClick={() => setAlbumSeasonId(pack.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 border ${
                            isTabActive
                              ? 'bg-[#2E2220] text-[#FFFDFB] border-[#2E2220]'
                              : pack.isFestivalSeries
                                ? 'bg-[#FAF0F5] text-[#8E3A64] border-[#E2BFD1] hover:bg-[#F4E1EB]'
                                : 'bg-[#FAF5F0] text-[#5E4A45] border-[#E8DCD2] hover:bg-[#F2E8E0]'
                          }`}
                        >
                          <span>{pack.shortName}</span>
                          {isCurrentSeason && (
                            <span
                              className={`text-[10px] font-semibold ${
                                isTabActive ? 'text-[#F5CE78]' : 'text-[#B53D5E]'
                              }`}
                            >
                              ·当季
                            </span>
                          )}
                          <span className="opacity-75 tabular-nums">
                            {packOwned}/{pack.stickers.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Pack Banner + Drop Action */}
                  <div
                    className="mt-2.5 rounded-xl p-2.5 border flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: activeAlbumPack.softBgHex,
                      borderColor: activeAlbumPack.borderHex,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-xs font-semibold"
                          style={{ color: activeAlbumPack.accentHex }}
                        >
                          {activeAlbumPack.name}
                        </span>
                        <span className="text-[10px] text-[#7D6862]">
                          {activeAlbumPack.isFestivalSeries
                            ? `当前节气：${activeFestivalEvent.seasonLabel}·${activeFestivalEvent.festivalName}`
                            : activeAlbumPack.dateRangeLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B5650] mt-0.5 truncate">
                        {activeAlbumPack.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {activeAlbumPack.isFestivalSeries && (
                        <button
                          type="button"
                          onClick={() => onOpenFestivalDrop(weatherEnv.season)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white shadow-xs transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                          style={{ backgroundColor: activeFestivalEvent.accentHex }}
                        >
                          <Gift className="w-3.5 h-3.5" />
                          <span>抽{activeFestivalEvent.festivalName}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenSeasonalPack(activeAlbumPack.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white shadow-xs transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                        style={{ backgroundColor: activeAlbumPack.accentHex }}
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>{activeAlbumPack.isFestivalSeries ? '全系盲盒' : '随机掉落'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Season Switcher inside Festival Series Tab */}
                  {activeAlbumPack.isFestivalSeries && (
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#7D665F]">
                      <span className="whitespace-nowrap">切换季节触发对应节日：</span>
                      <div className="flex items-center gap-1">
                        {SEASON_OPTIONS.map((opt) => {
                          const isCurrent = opt.id === weatherEnv.season;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onChangeSeason(opt.id)}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                isCurrent
                                  ? 'bg-[#2E2220] text-[#FFFDFB]'
                                  : 'bg-[#F5EDE6] text-[#5C4943] hover:bg-[#EADDD2]'
                              }`}
                            >
                              {opt.name}·{opt.festivalShort}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Pack Stickers Grid */}
                  <div
                    className={`grid gap-2 mt-2.5 ${
                      activeAlbumPack.isFestivalSeries
                        ? 'grid-cols-2 sm:grid-cols-4 max-h-[210px] overflow-y-auto salon-scroll pr-0.5'
                        : 'grid-cols-3'
                    }`}
                  >
                    {activeAlbumPack.stickers.map((st) => {
                      const count = seasonalCollection[st.id] ?? 0;
                      const unlocked = count > 0;
                      const isActive = activeCharm === st.id;
                      const isActiveFestivalMatch =
                        activeAlbumPack.isFestivalSeries &&
                        st.festivalSeason === weatherEnv.season;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => {
                            if (!unlocked) return;
                            onSelectCharm(st.id);
                            setSeasonalAlbumOpen(false);
                          }}
                          title={
                            unlocked
                              ? `${st.name}${st.festivalName ? ` · ${st.festivalName}` : ''} · ${st.desc}`
                              : `开启${st.festivalName ?? activeAlbumPack.name}盲盒解锁`
                          }
                          className={`p-2 rounded-xl border text-left transition-colors flex flex-col gap-1 ${
                            unlocked
                              ? isActive
                                ? 'border-[#C7496C] bg-[#FDF3F6] cursor-pointer'
                                : isActiveFestivalMatch
                                  ? 'border-[#DFB4C6] bg-[#FFF8FB] hover:bg-[#FDF0F5] cursor-pointer'
                                  : 'border-[#E6D9CE] bg-white hover:bg-[#FAF4EE] cursor-pointer'
                              : isActiveFestivalMatch
                                ? 'border-dashed border-[#D8A5BA] bg-[#FDF5F8]/80 opacity-85 cursor-not-allowed'
                                : 'border-dashed border-[#DFD2C8] bg-[#F8F3EE]/70 opacity-75 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <div className={unlocked ? '' : 'opacity-45 grayscale'}>
                              <CharmMiniIcon type={st.id} />
                            </div>
                            <span className="text-[10px] font-medium text-[#8B746C] truncate">
                              {st.festivalName ?? st.rarityLabel}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1 mt-0.5">
                            <span className="text-[11px] font-semibold text-[#2E2220] truncate">
                              {unlocked ? st.name : st.festivalName ? `${st.festivalName}限定` : '未解锁'}
                            </span>
                            {unlocked ? (
                              <span className="text-[10px] text-[#8B746C] tabular-nums">×{count}</span>
                            ) : (
                              <Lock className="w-3 h-3 text-[#A9958E] shrink-0" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Row 1: Current-Date Seasonal Pack + Festival Limited Drop Bar + Size Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[#EFE6DE]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenSeasonalPack(currentSeasonPack.id)}
                    title={`基于当前季节开放 · ${currentSeasonPack.name}（${currentSeasonPack.dateRangeLabel}），点击随机掉落限定贴纸`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: currentSeasonPack.softBgHex,
                      borderColor: currentSeasonPack.borderHex,
                      color: currentSeasonPack.accentHex,
                    }}
                  >
                    <Gift className="w-3.5 h-3.5 shrink-0" />
                    <span>{currentSeasonPack.name}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenFestivalDrop(weatherEnv.season)}
                    title={`节日限定系列 · ${activeFestivalEvent.eventTitle}，点击抽取本期节日限定饰品`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: activeFestivalEvent.softBgHex,
                      borderColor: activeFestivalEvent.borderHex,
                      color: activeFestivalEvent.accentHex,
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{activeFestivalEvent.festivalName}限定</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAlbumSeasonId('festival-limited');
                      setSeasonalAlbumOpen((prev) => !prev);
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      seasonalAlbumOpen
                        ? 'bg-[#2E2220] text-[#FFFDFB] border-[#2E2220]'
                        : 'bg-white border-[#E5D7CC] text-[#5B4742] hover:bg-[#FAF2EB]'
                    }`}
                  >
                    <BookOpen className="w-3 h-3" />
                    <span className="tabular-nums">
                      限定图鉴 {totalSeasonalOwned}/{totalSeasonalCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenFestivalPrompt}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[#7C5A66] hover:bg-[#FAF0F5] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>节日活动</span>
                  </button>

                  {latestSeasonalDrop && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#2E2220] text-[#FFFDFB] text-[11px] font-medium whitespace-nowrap">
                      <CharmMiniIcon type={latestSeasonalDrop.sticker.id} />
                      <span>{latestSeasonalDrop.sticker.name}</span>
                      <span className="text-[#F5CE78] font-semibold">
                        {latestSeasonalDrop.isNew
                          ? `新收录·${latestSeasonalDrop.sticker.rarityLabel}`
                          : `×${latestSeasonalDrop.totalOwned}`}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <span className="hidden md:inline text-[11px] text-[#7D6862]">
                    点击贴上 · 拖拽调整 · 右键移除
                  </span>
                  <div className="flex items-center bg-[#F5EDE6] p-0.5 rounded-lg text-[11px]">
                    {(['sm', 'md', 'lg'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onChangeBrushSize(sz)}
                        className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                          brushSize === sz ? 'bg-[#FFFDFB] text-[#2E2220]' : 'text-[#79645E]'
                        }`}
                      >
                        {sz === 'sm' ? '小' : sz === 'md' ? '中' : '大'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 2: Unlocked Seasonal Stickers + Classic Charm Catalog */}
              <div className="flex items-center gap-1.5 overflow-x-auto salon-scroll">
                {ownedSeasonalStickers.map((st) => {
                  const isActive = activeCharm === st.id;
                  const ownedCount = seasonalCollection[st.id] ?? 0;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onSelectCharm(st.id)}
                      title={`${st.name} (${st.rarityLabel}) · ${st.desc}`}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'border-[#C7496C] bg-[#FDF1F5] text-[#2E2220] font-semibold'
                          : 'border-[#E7C999] bg-[#FFFBF2] text-[#4E3B34] hover:bg-[#FDF3DF]'
                      }`}
                    >
                      <CharmMiniIcon type={st.id} />
                      <span>{st.name}</span>
                      <span className="text-[10px] text-[#A27430] tabular-nums">×{ownedCount}</span>
                    </button>
                  );
                })}
                {CHARM_CATALOG.map((ch) => {
                  const isActive = activeCharm === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onSelectCharm(ch.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'border-[#C7496C] bg-[#FDF3F6] text-[#2E2220] font-semibold'
                          : 'border-[#E5D7CC] bg-white text-[#52403C] hover:bg-[#FAF2EB]'
                      }`}
                    >
                      <CharmMiniIcon type={ch.id} />
                      <span>{ch.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* REMOVER PANEL */}
          {dockPanel === 'remover' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#6B5650]">
                用卸甲棉签在甲面轻轻擦拭，或直接清空重置。
              </span>
              <div className="flex items-center gap-2">
                {focusedFinger !== null && (
                  <button
                    type="button"
                    onClick={() => onClearFinger(focusedFinger)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2D4C9] text-xs font-medium text-[#52403C] hover:bg-[#FAF2EB] cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>清空{FINGER_NAMES[focusedFinger]}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onClearFinger(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E6C5CE] text-xs font-medium text-[#A93858] hover:bg-[#FDF2F5] cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>清空全部五指</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Main Tool Dock & Primary Actions Row */}
        <div className="pointer-events-auto w-full bg-[#FFFDFB] border border-[#E5D7CC] rounded-xl p-1.5 shadow-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5">
          {/* 11 Salon Tool Tabs (clean single row, no native scrollbar clutter) */}
          <div className="flex items-center gap-0.5 xl:gap-1 overflow-x-auto no-scrollbar min-w-0">
            {dockItems.map((item) => {
              const isSelected = dockPanel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleDockClick(item.id)}
                  className={`inline-flex items-center gap-1 xl:gap-1.5 px-2 xl:px-2.5 py-1.5 xl:py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#2E2220] text-[#FFFDFB]'
                      : 'text-[#55423E] hover:bg-[#F5ECE5]'
                  }`}
                >
                  {item.icon}
                  <span>{item.id === 'gradient' ? '渐变' : item.label}</span>
                  {item.badgeDone && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#38A169]" aria-label="已完成" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Primary Actions: UV Lamp Cure + Submit / Export */}
          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            <button
              type="button"
              disabled={isUvCuring}
              onClick={onUvCure}
              title="UV 光疗照灯固化 (快捷键 U)"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 xl:py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                isUvCuring
                  ? 'bg-[#EFE8FF] border-[#C5B2F2] text-[#5C3FA8]'
                  : 'bg-[#FAF5FF] border-[#DACDF5] text-[#5F42A6] hover:bg-[#F1E8FF]'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>{isUvCuring ? '照灯固化中...' : 'UV 照灯'}</span>
            </button>

            {careerOrder ? (
              <button
                type="button"
                onClick={onFinishOrder}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 xl:py-2 rounded-lg bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                <span>呈献验收</span>
                <span className="text-white/85 tabular-nums">
                  ({careerChecks.filter((c) => c.satisfied).length}/4)
                </span>
              </button>
            ) : mode === 'ORDERS' ? (
              <button
                type="button"
                onClick={onFinishOrder}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 xl:py-2 rounded-lg bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                <span>呈献作品</span>
                <span className="text-white/80 tabular-nums">({avgCoverage}%)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onExportPhoto}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 xl:py-2 rounded-lg bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                <span>保存美甲大片</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
