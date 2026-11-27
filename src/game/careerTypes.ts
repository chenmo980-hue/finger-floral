import { CharmType, FinishType, NailShape, SkinToneId } from './types';

export type AppEntryMode = 'TITLE' | 'CAREER' | 'CLASSIC';

export type CareerPhase = 'LOBBY_GREET' | 'WORKSHOP' | 'LOBBY_CHECKOUT' | 'DAY_END';

export type DayTimeSlot = 'morning' | 'afternoon' | 'evening';

export type CustomerArchetypeId = 'xiaotao' | 'lin' | 'qinghe' | 'kiki' | 'bride' | 'critic';

export type CareerItemCategory = 'consumable' | 'charm' | 'equipment' | 'decor' | 'business';

export type CareerGrade = 'S' | 'A' | 'B' | 'C';

export type CustomerExpression = 'expectant' | 'delighted' | 'satisfied' | 'disappointed';

export type CustomerAffinityTier = 'new' | 'regular' | 'bestie';

export type RoomMountSlot =
  | 'left_shelf'
  | 'right_shelf'
  | 'counter_left'
  | 'counter_center_left'
  | 'counter_right'
  | 'window_top'
  | 'door_side';

export interface CareerItemEffects {
  unlockFinish?: FinishType;
  unlockArt?: boolean;
  unlockCharm?: CharmType;
  orderPriceBonusPct?: number;
  patienceBonusPct?: number;
  uvCureScoreBonus?: number;
  tipBonusPct?: number;
  dailyExtraCustomers?: number;
  guaranteedVipPerDay?: boolean;
}

export interface CareerShopItem {
  id: string;
  name: string;
  category: CareerItemCategory;
  categoryLabel: string;
  unlockLevel: number;
  price: number;
  iconUrl: string;
  effectLabel: string;
  description: string;
  roomMountSlot: RoomMountSlot;
  effects: CareerItemEffects;
}

export interface AggregatedItemEffects {
  unlockedFinishes: Set<FinishType>;
  unlockedArt: boolean;
  unlockedCharms: Set<CharmType>;
  orderPriceBonusPct: number;
  patienceBonusPct: number;
  uvCureScoreBonus: number;
  tipBonusPct: number;
  dailyExtraCustomers: number;
  guaranteedVipPerDay: boolean;
}

export interface TimeSlotSpec {
  id: DayTimeSlot;
  label: string;
  shortLabel: string;
  tintGradient: string;
  petalCount: number;
  warmLightsOn: boolean;
}

export interface CustomerAffinityPerks {
  regularAt: number;
  bestieAt: number;
  regularTipBonusPct: number;
  bestieTipBonusPct: number;
  bestieStoryNote: string;
}

export interface CustomerArchetype {
  id: CustomerArchetypeId;
  name: string;
  roleTitle: string;
  spriteUrl: string;
  isEventGuest?: boolean;
  unlockShopLevel: number;
  baseWeight: number;
  skinTone: SkinToneId;
  preferredShapes: NailShape[];
  preferredColorIds: string[];
  colorFamilyLabel: string;
  hueRangeLabel: string;
  /** Target hue angles in degrees [0..360) for generous ±25° HSL matching */
  targetHues: number[];
  /** Optional neutral/ivory/white low-saturation acceptance */
  allowLowSatNeutral?: boolean;
  preferredFinishes: FinishType[];
  preferredCharms: CharmType[];
  minBudget: number;
  maxBudget: number;
  basePatienceSec: number;
  minimalistMaxCharms?: number;
  requiredMinCharms?: number;
  requireFrenchOrArtBias?: number;
  requireGlitterBias?: number;
  hiddenBonusTitle: string;
  hiddenBonusDesc: string;
  occasions: { label: string; dialogue: string; regularDialogue: string }[];
  reactionQuotes: Record<CareerGrade, string>;
  declineQuote: string;
  affinityPerks: CustomerAffinityPerks;
}

export interface CareerRequirementCheck {
  id: 'shape' | 'color' | 'craft' | 'uv';
  label: string;
  targetText: string;
  satisfied: boolean;
  progressText: string;
}

export interface CareerOrder {
  id: string;
  day: number;
  guestIndexInDay: number;
  totalGuestsToday: number;
  archetypeId: CustomerArchetypeId;
  /** For anonymous critic, visually disguised as one of the regular archetypes until checkout */
  disguiseArchetypeId?: CustomerArchetypeId;
  guestName: string;
  roleTitle: string;
  spriteUrl: string;
  skinTone: SkinToneId;
  isEventGuest: boolean;
  isRegular: boolean;
  isBestie: boolean;
  affinityTier: CustomerAffinityTier;
  isFreestyleTrustOrder: boolean;
  occasion: string;
  dialogue: string;
  targetShape: NailShape;
  targetColorIds: string[];
  colorFamilyLabel: string;
  targetHues: number[];
  allowLowSatNeutral?: boolean;
  targetFinish: FinishType | null;
  requireFrenchOrArt: boolean;
  requireGlitter: boolean;
  requiredCharms: CharmType[];
  minCharms: number;
  maxCharms?: number;
  requireUvCure: boolean;
  baseBudget: number;
  patienceSec: number;
  hiddenBonusHint: string;
  rewardBadge?: string;
}

export interface CareerDimensionScore {
  id: 'shape' | 'color' | 'craft' | 'uv';
  label: string;
  score: number;
  maxScore: number;
  detail: string;
  passed: boolean;
}

export interface CareerEvaluation {
  grade: CareerGrade;
  expression: CustomerExpression;
  totalScore: number;
  dimensions: CareerDimensionScore[];
  spaBonusPoints: number;
  dualUvBonusPoints: number;
  baseFeeEarned: number;
  tipEarned: number;
  totalCoinsEarned: number;
  expGained: number;
  leveledUpTo: number | null;
  reputationDelta: number;
  hiddenBonusTriggered: boolean;
  hiddenBonusLabel: string | null;
  triggeredNextDayTrafficBoost: number;
  unlockedBadge: string | null;
  revealedCritic: boolean;
  promotedToRegular: boolean;
  promotedToBestie: boolean;
  reactionQuote: string;
  tipsForImprovement: string[];
  uncuredWarning: boolean;
  snapshotDataUrl: string;
}

export interface CustomerAffinityRecord {
  visits: number;
  highGrades: number;
  isRegular: boolean;
  isBestie: boolean;
}

export interface GalleryEntry {
  id: string;
  day: number;
  guestName: string;
  occasion: string;
  grade: CareerGrade;
  score: number;
  snapshotDataUrl: string;
  createdAt: number;
}

export interface DaySummaryRecord {
  day: number;
  servedCount: number;
  declinedCount: number;
  sCount: number;
  aCount: number;
  baseCoins: number;
  tipCoins: number;
  expEarned: number;
  leveledUpTo: number | null;
  reputationGained: number;
  nextDayExtraGuests: number;
  highlights: string[];
}

export interface CareerSaveState {
  day: number;
  coins: number;
  exp: number;
  reputation: number;
  shopLevel: number;
  ownedItemIds: string[];
  unlockedBadges: string[];
  customerAffinity: Record<CustomerArchetypeId, CustomerAffinityRecord>;
  pendingExtraGuestsNextDay: number;
  gallery: GalleryEntry[];
  totalServed: number;
}

export interface ShopLevelSpec {
  level: number;
  name: string;
  subtitle: string;
  expToNext: number;
  dailyCustomers: number;
  visualTier: 1 | 2 | 3;
  requiredCriteriaCount: 2 | 3 | 4;
  stageImageUrl: string;
  decorHighlight: string;
  perks: string[];
}
