import { ColorLabMoodId, ColorLabPalette, ColorLabSwatch } from './types';

interface HslSlotBlueprint {
  name: string;
  roleLabel: string;
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
  hueDriftWeight: number;
  satSpan: number;
  lightSpan: number;
}

export interface ColorLabMoodProfile {
  id: ColorLabMoodId;
  name: string;
  tagline: string;
  harmonyNote: string;
  /** Preview accent trio rendered inside mood selector buttons */
  previewHexes: [string, string, string];
  /** Max master hue rotation window (degrees) when remixing variations */
  masterHueWindow: number;
  slots: [
    HslSlotBlueprint,
    HslSlotBlueprint,
    HslSlotBlueprint,
    HslSlotBlueprint,
    HslSlotBlueprint,
  ];
}

export const FINGER_SHORT_LABELS = ['大拇', '食指', '中指', '无名', '小拇'] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hh = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ln - c / 2;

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
    r: Math.round(clamp((rn + m) * 255, 0, 255)),
    g: Math.round(clamp((gn + m) * 255, 0, 255)),
    b: Math.round(clamp((bn + m) * 255, 0, 255)),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hexToRgbSafe(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const n = parseInt(clean, 16);
    if (!Number.isNaN(n)) {
      return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    }
  }
  return { r: 244, g: 196, b: 208 };
}

/** Deterministic pseudo-random in [-1, 1] using FNV-1a mix */
function signedNoise(seedKey: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedKey.length; i++) {
    h ^= seedKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) / 4294967295) * 2 - 1;
}

export const COLOR_LAB_MOODS: ColorLabMoodProfile[] = [
  {
    id: 'spring-awakening',
    name: '春日初醒',
    tagline: '早樱薄雾、嫩芽初露与晨瓷奶白，温柔清透的春季跳色节奏',
    harmonyNote: '柔粉 × 嫩绿分裂互补 · 60/30/10 轻盈配比',
    previewHexes: ['#F5C2CE', '#FBF4EE', '#C7DEC9'],
    masterHueWindow: 18,
    slots: [
      {
        name: '初樱奶冻',
        roleLabel: '主调',
        h: 346,
        s: 64,
        l: 84,
        hueDriftWeight: 0.9,
        satSpan: 9,
        lightSpan: 5,
      },
      {
        name: '晨露瓷白',
        roleLabel: '柔衬',
        h: 28,
        s: 42,
        l: 95,
        hueDriftWeight: 0.4,
        satSpan: 8,
        lightSpan: 3,
      },
      {
        name: '绯桃微醺',
        roleLabel: '焦点',
        h: 348,
        s: 66,
        l: 70,
        hueDriftWeight: 1.0,
        satSpan: 10,
        lightSpan: 6,
      },
      {
        name: '新芽薄绿',
        roleLabel: '跳色',
        h: 132,
        s: 28,
        l: 81,
        hueDriftWeight: 0.85,
        satSpan: 9,
        lightSpan: 5,
      },
      {
        name: '烟熏豆沙',
        roleLabel: '收尾',
        h: 342,
        s: 36,
        l: 60,
        hueDriftWeight: 0.75,
        satSpan: 8,
        lightSpan: 6,
      },
    ],
  },
  {
    id: 'midnight-starry',
    name: '深夜星空',
    tagline: '午夜墨蓝、星云紫雾与香槟星砂，深邃静谧的银河层次',
    harmonyNote: '冷蓝邻近色 × 暖金星芒点缀 · 高对比高级感',
    previewHexes: ['#263257', '#6C6994', '#E5CFA0'],
    masterHueWindow: 22,
    slots: [
      {
        name: '午夜墨蓝',
        roleLabel: '主调',
        h: 226,
        s: 42,
        l: 25,
        hueDriftWeight: 1.0,
        satSpan: 10,
        lightSpan: 5,
      },
      {
        name: '月光冰雾',
        roleLabel: '柔衬',
        h: 222,
        s: 32,
        l: 78,
        hueDriftWeight: 0.7,
        satSpan: 8,
        lightSpan: 5,
      },
      {
        name: '星云靛紫',
        roleLabel: '焦点',
        h: 250,
        s: 28,
        l: 48,
        hueDriftWeight: 1.0,
        satSpan: 10,
        lightSpan: 6,
      },
      {
        name: '香槟星砂',
        roleLabel: '跳色',
        h: 41,
        s: 52,
        l: 76,
        hueDriftWeight: 0.5,
        satSpan: 10,
        lightSpan: 5,
      },
      {
        name: '极夜黛青',
        roleLabel: '收尾',
        h: 214,
        s: 38,
        l: 33,
        hueDriftWeight: 0.9,
        satSpan: 9,
        lightSpan: 5,
      },
    ],
  },
  {
    id: 'cream-afternoon',
    name: '奶油午后',
    tagline: '燕麦奶泡、烤杏仁裸与焦糖拿铁，松弛显白的法式日常盘',
    harmonyNote: '同色系暖调明度阶梯 · 极简温柔显白',
    previewHexes: ['#F7EFE4', '#DFC3A6', '#A77758'],
    masterHueWindow: 12,
    slots: [
      {
        name: '燕麦奶泡',
        roleLabel: '主调',
        h: 34,
        s: 46,
        l: 92,
        hueDriftWeight: 0.6,
        satSpan: 8,
        lightSpan: 3,
      },
      {
        name: '烤杏仁裸',
        roleLabel: '柔衬',
        h: 29,
        s: 42,
        l: 78,
        hueDriftWeight: 0.85,
        satSpan: 8,
        lightSpan: 5,
      },
      {
        name: '焦糖拿铁',
        roleLabel: '焦点',
        h: 24,
        s: 36,
        l: 54,
        hueDriftWeight: 1.0,
        satSpan: 8,
        lightSpan: 6,
      },
      {
        name: '黄油饼干',
        roleLabel: '跳色',
        h: 39,
        s: 52,
        l: 83,
        hueDriftWeight: 0.75,
        satSpan: 9,
        lightSpan: 4,
      },
      {
        name: '烘培可可',
        roleLabel: '收尾',
        h: 20,
        s: 32,
        l: 39,
        hueDriftWeight: 0.8,
        satSpan: 7,
        lightSpan: 5,
      },
    ],
  },
  {
    id: 'rose-champagne',
    name: '玫瑰香槟',
    tagline: '干枯玫瑰、微醺莓酒与香槟浅金，自带柔焦滤镜的轻奢氛围',
    harmonyNote: '玫瑰暖红同调 × 浅金提亮 · 优雅晚宴感',
    previewHexes: ['#D999A6', '#F1DEC8', '#8D3E52'],
    masterHueWindow: 15,
    slots: [
      {
        name: '干枯玫瑰',
        roleLabel: '主调',
        h: 348,
        s: 42,
        l: 72,
        hueDriftWeight: 0.9,
        satSpan: 8,
        lightSpan: 5,
      },
      {
        name: '香槟气泡',
        roleLabel: '柔衬',
        h: 34,
        s: 54,
        l: 87,
        hueDriftWeight: 0.5,
        satSpan: 9,
        lightSpan: 4,
      },
      {
        name: '红丝绒莓',
        roleLabel: '焦点',
        h: 344,
        s: 44,
        l: 42,
        hueDriftWeight: 1.0,
        satSpan: 9,
        lightSpan: 6,
      },
      {
        name: '柔粉珠雾',
        roleLabel: '跳色',
        h: 352,
        s: 52,
        l: 85,
        hueDriftWeight: 0.8,
        satSpan: 8,
        lightSpan: 4,
      },
      {
        name: '波尔多暮',
        roleLabel: '收尾',
        h: 338,
        s: 38,
        l: 30,
        hueDriftWeight: 0.85,
        satSpan: 8,
        lightSpan: 5,
      },
    ],
  },
  {
    id: 'sea-salt-breeze',
    name: '海盐微风',
    tagline: '海盐苏打、浪花白沫与暖沙贝壳，清凉通透的滨海度假盘',
    harmonyNote: '海盐冷蓝 × 暖贝壳沙平衡 · 清爽减龄',
    previewHexes: ['#A7CBE0', '#F5F6F7', '#E7D5C2'],
    masterHueWindow: 20,
    slots: [
      {
        name: '海盐冰蓝',
        roleLabel: '主调',
        h: 203,
        s: 46,
        l: 77,
        hueDriftWeight: 1.0,
        satSpan: 9,
        lightSpan: 5,
      },
      {
        name: '浪花奶白',
        roleLabel: '柔衬',
        h: 205,
        s: 22,
        l: 95,
        hueDriftWeight: 0.4,
        satSpan: 6,
        lightSpan: 2,
      },
      {
        name: '晴空汽水',
        roleLabel: '焦点',
        h: 196,
        s: 52,
        l: 63,
        hueDriftWeight: 1.0,
        satSpan: 10,
        lightSpan: 5,
      },
      {
        name: '贝壳暖沙',
        roleLabel: '跳色',
        h: 32,
        s: 38,
        l: 83,
        hueDriftWeight: 0.55,
        satSpan: 8,
        lightSpan: 4,
      },
      {
        name: '雾蓝深海',
        roleLabel: '收尾',
        h: 210,
        s: 34,
        l: 47,
        hueDriftWeight: 0.9,
        satSpan: 8,
        lightSpan: 5,
      },
    ],
  },
  {
    id: 'autumn-maple',
    name: '枫林暮色',
    tagline: '焦糖枫红、暖陶南瓜与苔藓抹茶，复古油画质感的秋日浓彩',
    harmonyNote: '暖枫陶土 × 橄榄苔绿对比 · 复古电影色调',
    previewHexes: ['#C46042', '#E8CEB4', '#748262'],
    masterHueWindow: 16,
    slots: [
      {
        name: '落日枫红',
        roleLabel: '主调',
        h: 14,
        s: 54,
        l: 52,
        hueDriftWeight: 0.95,
        satSpan: 9,
        lightSpan: 6,
      },
      {
        name: '杏仁米纸',
        roleLabel: '柔衬',
        h: 32,
        s: 48,
        l: 86,
        hueDriftWeight: 0.5,
        satSpan: 8,
        lightSpan: 4,
      },
      {
        name: '焦糖南瓜',
        roleLabel: '焦点',
        h: 24,
        s: 58,
        l: 56,
        hueDriftWeight: 1.0,
        satSpan: 9,
        lightSpan: 5,
      },
      {
        name: '橄榄苔绿',
        roleLabel: '跳色',
        h: 86,
        s: 18,
        l: 46,
        hueDriftWeight: 0.8,
        satSpan: 7,
        lightSpan: 5,
      },
      {
        name: '栗子深棕',
        roleLabel: '收尾',
        h: 12,
        s: 40,
        l: 31,
        hueDriftWeight: 0.75,
        satSpan: 8,
        lightSpan: 5,
      },
    ],
  },
];

export function getColorLabMoodById(moodId: ColorLabMoodId): ColorLabMoodProfile {
  return COLOR_LAB_MOODS.find((m) => m.id === moodId) ?? COLOR_LAB_MOODS[0];
}

/**
 * Generates a harmonious 5-color manicure palette tailored to a selected mood.
 * - `variationSeed === 0` yields the signature curated 5-color harmony.
 * - `variationSeed > 0` applies harmonically coupled HSL master-hue drift and
 *   balanced luminance/saturation variations while preserving any user-locked slots.
 */
export function generateMoodPalette(
  moodId: ColorLabMoodId,
  variationSeed = 0,
  lockedHexes: Partial<Record<number, string>> = {}
): ColorLabPalette {
  const mood = getColorLabMoodById(moodId);
  const masterHueShift =
    variationSeed === 0
      ? 0
      : signedNoise(`${mood.id}:master:${variationSeed}`) * mood.masterHueWindow;
  const masterLightBias =
    variationSeed === 0 ? 0 : signedNoise(`${mood.id}:luma:${variationSeed}`) * 4.5;

  const swatches: ColorLabSwatch[] = mood.slots.map((slot, idx) => {
    const lockedHex = lockedHexes[idx];
    if (lockedHex) {
      const upper = lockedHex.toUpperCase();
      const rgb = hexToRgbSafe(upper);
      return {
        fingerIndex: idx,
        fingerLabel: FINGER_SHORT_LABELS[idx],
        roleLabel: slot.roleLabel,
        name: slot.name,
        hex: upper,
        r: rgb.r,
        g: rgb.g,
        b: rgb.b,
        locked: true,
      };
    }

    const slotHueDelta =
      variationSeed === 0
        ? 0
        : masterHueShift * slot.hueDriftWeight +
          signedNoise(`${mood.id}:h:${idx}:${variationSeed}`) * 5.5;
    const slotSatDelta =
      variationSeed === 0
        ? 0
        : signedNoise(`${mood.id}:s:${idx}:${variationSeed}`) * slot.satSpan;
    const slotLightDelta =
      variationSeed === 0
        ? 0
        : masterLightBias + signedNoise(`${mood.id}:l:${idx}:${variationSeed}`) * slot.lightSpan;

    const h = (slot.h + slotHueDelta + 360) % 360;
    const s = clamp(slot.s + slotSatDelta, 8, 84);
    const l = clamp(slot.l + slotLightDelta, 18, 96);

    const rgb = hslToRgb(h, s, l);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);

    return {
      fingerIndex: idx,
      fingerLabel: FINGER_SHORT_LABELS[idx],
      roleLabel: slot.roleLabel,
      name: slot.name,
      hex,
      r: rgb.r,
      g: rgb.g,
      b: rgb.b,
      locked: false,
    };
  });

  return {
    moodId: mood.id,
    moodName: mood.name,
    tagline: mood.tagline,
    harmonyNote: mood.harmonyNote,
    variationSeed,
    swatches,
  };
}
