export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'ROUND_SUMMARY';

export type GameMode = 'ORDERS' | 'FREE';

export type HandPose = 'open' | 'fist' | 'heart' | 'lotus' | 'swan';

export type BraceletId =
  | 'none'
  | 'akoya-pearl'
  | 'jade-bangle'
  | 'rose-clover'
  | 'diamond-tennis';

export type RingStyleId =
  | 'none'
  | 'solitaire'
  | 'pearl-crown'
  | 'ruby-bow'
  | 'jade-gold'
  | 'eternity';

export interface HandAccessories {
  bracelet: BraceletId;
  /** Keyed by fingerIndex (1: Index, 2: Middle, 3: Ring, 4: Pinky) */
  rings: Partial<Record<number, RingStyleId>>;
}

export type NailShape = 'almond' | 'coffin' | 'squoval' | 'stiletto' | 'round';

export type ToolType =
  | 'polish'
  | 'french'
  | 'blush'
  | 'airbrush'
  | 'gradient'
  | 'liner'
  | 'glitter'
  | 'charm'
  | 'remover'
  | 'cream'
  | 'oil'
  | 'exfoliate'
  | 'yoga';

export type PolishOverlayType = 'none' | 'crackle' | 'quicksand' | 'aurora-holo';

export type GradientStyle = 'linear' | 'radial';
export type GradientScope = 'full' | 'french';

export interface HandCareState {
  creamProgress: number; // 0..100
  cuticleOiled: boolean[]; // length 5 (Thumb..Pinky)
  exfoliatedNails: boolean[]; // length 5: exfoliating scrub cream applied
  brightenedNails: boolean[]; // length 5: UV-activated translucent nail edge brightening
  yogaStep: number; // 0..5 guided finger yoga stretching sequence
  yogaCompleted: boolean;
  completed: boolean;
}

export type FinishType = 'gloss' | 'pearl' | 'cateye' | 'matte' | 'crackle' | 'dewdrop';

export type BaseCharmType =
  | 'pearl'
  | 'bow'
  | 'crystal'
  | 'goldfoil'
  | 'sakura'
  | 'heart'
  | 'star'
  | 'moon'
  | 'daisy';

export type MeteorologicalSeason = 'spring' | 'summer' | 'autumn' | 'winter';

export type SeasonalCharmType =
  | 'sakura-petal'
  | 'sakura-branch'
  | 'sakura-fan'
  | 'summer-shell'
  | 'summer-starfish'
  | 'summer-wave'
  | 'autumn-maple'
  | 'autumn-ginkgo'
  | 'autumn-lantern'
  | 'xmas-snowflake'
  | 'xmas-tree'
  | 'xmas-bell'
  | 'fest-xmas-flake'
  | 'fest-xmas-wreath'
  | 'fest-halloween-ghost'
  | 'fest-halloween-pumpkin'
  | 'fest-qixi-magpie'
  | 'fest-qixi-knot'
  | 'fest-spring-bunny'
  | 'fest-spring-bell';

export type CharmType = BaseCharmType | SeasonalCharmType;

export type SeasonId =
  | 'sakura-season'
  | 'summer-breeze'
  | 'autumn-maple'
  | 'christmas-winter'
  | 'festival-limited';

export type WeatherKind = 'sunny' | 'rainy' | 'cloudy';

export type WeatherRegionId = 'shanghai' | 'beijing' | 'chengdu' | 'tokyo' | 'paris';

export type StickerRarity = 'limited' | 'heirloom' | 'rare';

export interface SeasonalStickerItem {
  id: SeasonalCharmType;
  name: string;
  seasonId: SeasonId;
  rarity: StickerRarity;
  rarityLabel: string;
  desc: string;
  festivalSeason?: MeteorologicalSeason;
  festivalName?: string;
}

export interface SeasonalStickerPack {
  id: SeasonId;
  name: string;
  shortName: string;
  dateRangeLabel: string;
  subtitle: string;
  accentHex: string;
  softBgHex: string;
  borderHex: string;
  isFestivalSeries?: boolean;
  stickers: SeasonalStickerItem[];
}

export interface FestivalEventConfig {
  season: MeteorologicalSeason;
  seasonLabel: string;
  festivalName: string;
  eventTitle: string;
  eventPeriodLabel: string;
  tagline: string;
  description: string;
  accentHex: string;
  softBgHex: string;
  borderHex: string;
  featuredStickerIds: SeasonalCharmType[];
}

export type SeasonalStickerCollection = Partial<Record<SeasonalCharmType, number>>;

export interface SeasonalDropResult {
  packId: SeasonId;
  packName: string;
  sticker: SeasonalStickerItem;
  isNew: boolean;
  totalOwned: number;
  droppedAt: number;
}

export type SkinToneId = 'porcelain' | 'ivory' | 'warm' | 'honey';

export type ColorCollectionId = 'blush' | 'berry' | 'macaron' | 'aurora';

export interface PolishColor {
  id: string;
  name: string;
  hex: string;
  collection: ColorCollectionId;
  opacity?: number; // jelly translucency 0.72 - 1.0
}

export interface CustomSessionSwatch {
  id: string;
  name: string;
  hex: string;
  r: number;
  g: number;
  b: number;
}

export type ColorLabMoodId =
  | 'spring-awakening'
  | 'midnight-starry'
  | 'cream-afternoon'
  | 'rose-champagne'
  | 'sea-salt-breeze'
  | 'autumn-maple';

export interface ColorLabSwatch {
  fingerIndex: number;
  fingerLabel: string;
  roleLabel: string;
  name: string;
  hex: string;
  r: number;
  g: number;
  b: number;
  locked: boolean;
}

export interface ColorLabPalette {
  moodId: ColorLabMoodId;
  moodName: string;
  tagline: string;
  harmonyNote: string;
  variationSeed: number;
  swatches: ColorLabSwatch[];
}

export interface SkinTone {
  id: SkinToneId;
  name: string;
  base: string;
  highlight: string;
  shadow: string;
  deepShadow: string;
  crease: string;
  nailBed: string;
}

export interface PlacedCharm {
  id: string;
  type: CharmType;
  /** Normalized nail-local coordinates: x in [-0.42, 0.42], y in [-0.45, 0.45] */
  nx: number;
  ny: number;
  scale: number;
  rotation: number;
  tint?: string;
}

export interface NailSummary {
  fingerIndex: number; // 0: Thumb, 1: Index, 2: Middle, 3: Ring, 4: Pinky
  shape: NailShape;
  finish: FinishType;
  overlayTexture?: PolishOverlayType;
  cured: boolean;
  coverage: number; // 0..100
  dominantHex: string | null;
  hasFrenchOrArt: boolean;
  glitterAmount: number; // 0..100
  charmCount: number;
  charmTypes: CharmType[];
}

export interface SalonOrder {
  id: string;
  guestName: string;
  occasion: string;
  avatarUrl: string;
  dialogue: string;
  skinTone: SkinToneId;
  targetShape: NailShape;
  targetFinish: FinishType;
  targetColorIds: string[]; // Acceptable main polish colors
  targetAccentLabel: string;
  requireGlitter?: boolean;
  requireFrenchOrArt?: boolean;
  requiredCharms: CharmType[]; // Any of these charms count toward charm goal
  minCharmsTotal: number;
  rewardCoins: number;
}

export interface EvaluationBreakdown {
  coverageScore: number; // 0..35
  colorScore: number; // 0..30
  styleScore: number; // 0..20 (shape + finish + cured)
  decorScore: number; // 0..15 (charms / glitter / art)
  handCareBonus: number; // 0..15 extra spa care points
  handCareCoins: number; // 0..60 extra spa care coins
  totalScore: number; // 0..115 (up to 100 base + 15 spa bonus)
  stars: 1 | 2 | 3;
  coinsEarned: number;
  comment: string;
  details: {
    label: string;
    valueText: string;
    passed: boolean;
  }[];
  snapshotDataUrl: string;
}
