import { MeteorologicalSeason, WeatherKind, WeatherRegionId } from './types';

export type { MeteorologicalSeason };

export interface WeatherRegionProfile {
  id: WeatherRegionId;
  name: string;
  studioName: string;
  coordsLabel: string;
  /** Seasonal weather weights [sunny, cloudy, rainy] */
  seasonalWeights: Record<MeteorologicalSeason, [number, number, number]>;
  /** Seasonal baseline temperatures in °C */
  seasonalBaseTemp: Record<MeteorologicalSeason, number>;
}

export interface NailWeatherOptics {
  weather: WeatherKind;
  season: MeteorologicalSeason;
  /** Subtle ambient color cast across nail plate & studio backdrop (R, G, B) */
  ambientTintRgb: string;
  ambientWashAlpha: number;
  /** Primary C-curve reflection & catchlight tint (R, G, B) */
  specularColorRgb: string;
  /** Multiplier on specular intensity (crisp sunny > moist rainy > soft cloudy) */
  specularIntensity: number;
  /** Broadness of dome bloom radius (higher = softer overcast diffusion) */
  bloomSpread: number;
  /** Tightness of apex specular dot (smaller = sharper sunlit pinpoint) */
  catchlightScale: number;
  /** Secondary opposite-sidewall sky bounce tint & strength */
  rimBounceRgb: string;
  rimBounceAlpha: number;
  /** Subtle sunlit rainbow micro-prism dispersion (strong on sunny, 0 on overcast) */
  prismDispersionAlpha: number;
  /** Twin window-pane cool reflection band (signature of rainy window light) */
  windowDoubleRefraction: number;
  /** Slight directional light offset matching sky lighting angle */
  lightOffsetX: number;
  lightOffsetY: number;
  /** Backdrop ambient tint for studio framing */
  backdropTopRgba: string;
  backdropBottomRgba: string;
  vignetteRgba: string;
  /** Seasonal sunbeam / particle accent tint (R, G, B) */
  atmosphereAccentRgb: string;
}

export interface WeatherEnvironment {
  dateLabel: string;
  season: MeteorologicalSeason;
  autoSeason: MeteorologicalSeason;
  isManualSeason: boolean;
  seasonLabel: string;
  region: WeatherRegionProfile;
  weather: WeatherKind;
  autoWeather: WeatherKind;
  isManualOverride: boolean;
  weatherLabel: string;
  tempC: number;
  moodNote: string;
  optics: NailWeatherOptics;
}

export const WEATHER_REGIONS: WeatherRegionProfile[] = [
  {
    id: 'shanghai',
    name: '上海',
    studioName: '上海 · 静安工坊',
    coordsLabel: '31.23°N, 121.47°E',
    seasonalWeights: {
      spring: [0.38, 0.3, 0.32],
      summer: [0.42, 0.24, 0.34],
      autumn: [0.48, 0.32, 0.2],
      winter: [0.36, 0.36, 0.28],
    },
    seasonalBaseTemp: { spring: 17, summer: 29, autumn: 19, winter: 9 },
  },
  {
    id: 'beijing',
    name: '北京',
    studioName: '北京 · 三里屯工坊',
    coordsLabel: '39.90°N, 116.41°E',
    seasonalWeights: {
      spring: [0.54, 0.32, 0.14],
      summer: [0.48, 0.26, 0.26],
      autumn: [0.62, 0.26, 0.12],
      winter: [0.64, 0.28, 0.08],
    },
    seasonalBaseTemp: { spring: 15, summer: 28, autumn: 15, winter: 2 },
  },
  {
    id: 'chengdu',
    name: '成都',
    studioName: '成都 · 锦江工坊',
    coordsLabel: '30.57°N, 104.07°E',
    seasonalWeights: {
      spring: [0.28, 0.44, 0.28],
      summer: [0.34, 0.34, 0.32],
      autumn: [0.26, 0.46, 0.28],
      winter: [0.22, 0.56, 0.22],
    },
    seasonalBaseTemp: { spring: 18, summer: 27, autumn: 17, winter: 9 },
  },
  {
    id: 'tokyo',
    name: '东京',
    studioName: '东京 · 表参道工坊',
    coordsLabel: '35.68°N, 139.65°E',
    seasonalWeights: {
      spring: [0.44, 0.28, 0.28],
      summer: [0.42, 0.24, 0.34],
      autumn: [0.48, 0.28, 0.24],
      winter: [0.58, 0.26, 0.16],
    },
    seasonalBaseTemp: { spring: 16, summer: 27, autumn: 18, winter: 8 },
  },
  {
    id: 'paris',
    name: '巴黎',
    studioName: '巴黎 · 玛黑区工坊',
    coordsLabel: '48.86°N, 2.35°E',
    seasonalWeights: {
      spring: [0.36, 0.34, 0.3],
      summer: [0.52, 0.28, 0.2],
      autumn: [0.3, 0.38, 0.32],
      winter: [0.24, 0.42, 0.34],
    },
    seasonalBaseTemp: { spring: 14, summer: 23, autumn: 13, winter: 6 },
  },
];

export const WEATHER_OPTIONS: { id: WeatherKind; name: string; shortDesc: string }[] = [
  { id: 'sunny', name: '晴天', shortDesc: '暖阳高光折射' },
  { id: 'cloudy', name: '阴天', shortDesc: '柔雾漫射天光' },
  { id: 'rainy', name: '雨天', shortDesc: '冷调雨窗反光' },
];

export const SEASON_OPTIONS: {
  id: MeteorologicalSeason;
  name: string;
  festivalShort: string;
}[] = [
  { id: 'spring', name: '春日', festivalShort: '樱花祭' },
  { id: 'summer', name: '盛夏', festivalShort: '七夕夜' },
  { id: 'autumn', name: '金秋', festivalShort: '万圣节' },
  { id: 'winter', name: '冬日', festivalShort: '圣诞节' },
];

export function getSeasonLabel(season: MeteorologicalSeason): string {
  switch (season) {
    case 'spring':
      return '春日';
    case 'summer':
      return '盛夏';
    case 'autumn':
      return '金秋';
    case 'winter':
      return '冬日';
  }
}

export function detectDefaultWeatherRegion(): WeatherRegionId {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.includes('Tokyo') || tz.includes('Japan')) return 'tokyo';
    if (tz.includes('Paris') || tz.includes('Europe')) return 'paris';
    if (tz.includes('Chongqing') || tz.includes('Chengdu')) return 'chengdu';
    if (tz.includes('Beijing') || tz.includes('Harbin')) return 'beijing';
  } catch {
    // Fallback cleanly
  }
  return 'shanghai';
}

export function getMeteorologicalSeason(now: Date): {
  season: MeteorologicalSeason;
  seasonLabel: string;
} {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if (m >= 3 && m <= 5) return { season: 'spring', seasonLabel: '春日' };
  if (m >= 6 && m <= 8) return { season: 'summer', seasonLabel: '盛夏' };
  if ((m === 9 || m === 10) || (m === 11 && d <= 18)) {
    return { season: 'autumn', seasonLabel: '金秋' };
  }
  return { season: 'winter', seasonLabel: '冬日' };
}

function deterministicHash01(seedStr: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function buildWeatherOptics(
  weather: WeatherKind,
  season: MeteorologicalSeason
): NailWeatherOptics {
  if (weather === 'sunny') {
    const seasonSunTint =
      season === 'spring'
        ? { ambient: '255, 240, 232', spec: '255, 249, 238', accent: '255, 224, 198' }
        : season === 'summer'
          ? { ambient: '255, 248, 226', spec: '255, 253, 242', accent: '255, 236, 176' }
          : season === 'autumn'
            ? { ambient: '255, 234, 206', spec: '255, 245, 222', accent: '248, 204, 148' }
            : { ambient: '255, 242, 224', spec: '255, 250, 238', accent: '252, 226, 186' };

    return {
      weather,
      season,
      ambientTintRgb: seasonSunTint.ambient,
      ambientWashAlpha: 0.14,
      specularColorRgb: seasonSunTint.spec,
      specularIntensity: 1.24,
      bloomSpread: 0.94,
      catchlightScale: 0.88,
      rimBounceRgb: '255, 228, 194',
      rimBounceAlpha: 0.42,
      prismDispersionAlpha: 0.42,
      windowDoubleRefraction: 0,
      lightOffsetX: -0.08,
      lightOffsetY: -0.1,
      backdropTopRgba: `rgba(${seasonSunTint.accent}, 0.18)`,
      backdropBottomRgba: 'rgba(248, 226, 204, 0.06)',
      vignetteRgba: 'rgba(132, 92, 62, 0.08)',
      atmosphereAccentRgb: seasonSunTint.accent,
    };
  }

  if (weather === 'rainy') {
    const seasonRainAccent =
      season === 'spring'
        ? '184, 212, 234'
        : season === 'summer'
          ? '172, 206, 236'
          : season === 'autumn'
            ? '182, 200, 222'
            : '176, 202, 232';

    return {
      weather,
      season,
      ambientTintRgb: '188, 212, 238',
      ambientWashAlpha: 0.16,
      specularColorRgb: '230, 245, 255',
      specularIntensity: 1.04,
      bloomSpread: 1.08,
      catchlightScale: 0.96,
      rimBounceRgb: '172, 214, 248',
      rimBounceAlpha: 0.56,
      prismDispersionAlpha: 0.08,
      windowDoubleRefraction: 0.46,
      lightOffsetX: 0.06,
      lightOffsetY: -0.02,
      backdropTopRgba: `rgba(${seasonRainAccent}, 0.22)`,
      backdropBottomRgba: 'rgba(116, 144, 174, 0.16)',
      vignetteRgba: 'rgba(54, 74, 98, 0.19)',
      atmosphereAccentRgb: seasonRainAccent,
    };
  }

  // 'cloudy': soft gallery overcast skylight diffusion
  const seasonCloudTint =
    season === 'winter' ? '220, 228, 240' : season === 'autumn' ? '234, 228, 224' : '228, 232, 238';
  return {
    weather,
    season,
    ambientTintRgb: seasonCloudTint,
    ambientWashAlpha: 0.12,
    specularColorRgb: '246, 249, 254',
    specularIntensity: 0.76,
    bloomSpread: 1.28,
    catchlightScale: 1.18,
    rimBounceRgb: '220, 228, 238',
    rimBounceAlpha: 0.34,
    prismDispersionAlpha: 0,
    windowDoubleRefraction: 0.12,
    lightOffsetX: 0.02,
    lightOffsetY: 0.05,
    backdropTopRgba: `rgba(${seasonCloudTint}, 0.22)`,
    backdropBottomRgba: 'rgba(186, 184, 192, 0.12)',
    vignetteRgba: 'rgba(84, 82, 92, 0.13)',
    atmosphereAccentRgb: seasonCloudTint,
  };
}

export function resolveWeatherEnvironment(
  now: Date,
  regionId: WeatherRegionId,
  manualWeather: WeatherKind | null = null,
  manualSeason: MeteorologicalSeason | null = null
): WeatherEnvironment {
  const region = WEATHER_REGIONS.find((r) => r.id === regionId) ?? WEATHER_REGIONS[0];
  const autoMeta = getMeteorologicalSeason(now);
  const season = manualSeason ?? autoMeta.season;
  const seasonLabel = getSeasonLabel(season);
  const dateKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const dateLabel = `${now.getMonth() + 1}月${now.getDate()}日`;

  const [pSunny, pCloudy] = region.seasonalWeights[season];
  const roll = deterministicHash01(`${dateKey}:${region.id}:${season}:weather`);
  const autoWeather: WeatherKind =
    roll < pSunny ? 'sunny' : roll < pSunny + pCloudy ? 'cloudy' : 'rainy';

  const weather = manualWeather ?? autoWeather;
  const tempJitter = Math.round(
    (deterministicHash01(`${dateKey}:${region.id}:${season}:temp`) - 0.5) * 6
  );
  const weatherTempDelta = weather === 'sunny' ? 2 : weather === 'rainy' ? -2 : 0;
  const tempC = region.seasonalBaseTemp[season] + tempJitter + weatherTempDelta;

  const weatherLabel =
    weather === 'sunny' ? '晴天' : weather === 'rainy' ? '雨天' : '阴天';

  const moodNote =
    weather === 'sunny'
      ? `${seasonLabel}暖阳斜射 · 甲面呈现高对比琥珀光斑与微棱镜折射`
      : weather === 'rainy'
        ? `${seasonLabel}微雨窗光 · 甲面带冷调天光双反射与细雨雾感氛围`
        : `${seasonLabel}柔雾阴天 · 均匀漫射天光凸显高级温柔裸色与磨砂层次`;

  return {
    dateLabel,
    season,
    autoSeason: autoMeta.season,
    isManualSeason: manualSeason !== null,
    seasonLabel,
    region,
    weather,
    autoWeather,
    isManualOverride: manualWeather !== null || manualSeason !== null,
    weatherLabel,
    tempC,
    moodNote,
    optics: buildWeatherOptics(weather, season),
  };
}
