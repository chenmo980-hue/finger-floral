import { getCharmLabel, getFinishLabel, getShapeLabel } from './catalog';
import {
  CUSTOMER_ARCHETYPES,
  SHOP_LEVELS,
  TIME_SLOTS,
  aggregateCareerItemEffects,
  getShopLevelSpec,
} from './careerData';
import {
  CareerDimensionScore,
  CareerEvaluation,
  CareerGrade,
  CareerOrder,
  CareerRequirementCheck,
  CareerSaveState,
  CustomerAffinityTier,
  CustomerArchetypeId,
  CustomerExpression,
  DayTimeSlot,
} from './careerTypes';
import { FinishType, HandCareState, NailSummary } from './types';

export const CAREER_STORAGE_KEY = 'nail_atelier_career_save_v1';

const LEGACY_ID_MAP: Record<string, string> = {
  'aurora-cateye': 'item_cat_eye_gel',
  'baroque-charms': 'item_charm_pearl',
  'french-stamps': 'item_pearl_coat',
  'dual-uv': 'item_uv_dual',
  'french-brush': 'item_french_brush',
  diffuser: 'item_diffuser',
  'vip-card': 'item_vip_card',
};

export function makeInitialCareerSave(): CareerSaveState {
  return {
    day: 1,
    coins: 180,
    exp: 0,
    reputation: 10,
    shopLevel: 1,
    ownedItemIds: [],
    unlockedBadges: [],
    customerAffinity: {
      xiaotao: { visits: 0, highGrades: 0, isRegular: false, isBestie: false },
      lin: { visits: 0, highGrades: 0, isRegular: false, isBestie: false },
      qinghe: { visits: 0, highGrades: 0, isRegular: false, isBestie: false },
      kiki: { visits: 0, highGrades: 0, isRegular: false, isBestie: false },
      bride: { visits: 0, highGrades: 0, isRegular: false, isBestie: false },
      critic: { visits: 0, highGrades: 0, isRegular: false, isBestie: false },
    },
    pendingExtraGuestsNextDay: 0,
    gallery: [],
    totalServed: 0,
  };
}

export function loadCareerSave(): CareerSaveState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CareerSaveState> & {
      ownedMaterials?: string[];
      ownedEquipment?: string[];
    };
    if (!parsed || typeof parsed.day !== 'number') return null;
    const base = makeInitialCareerSave();

    // Migrate legacy ownedMaterials / ownedEquipment smoothly into unified ownedItemIds
    const migratedItems = new Set<string>(
      Array.isArray(parsed.ownedItemIds) ? parsed.ownedItemIds : []
    );
    if (Array.isArray(parsed.ownedMaterials)) {
      parsed.ownedMaterials.forEach((id) => migratedItems.add(LEGACY_ID_MAP[id] ?? id));
    }
    if (Array.isArray(parsed.ownedEquipment)) {
      parsed.ownedEquipment.forEach((id) => migratedItems.add(LEGACY_ID_MAP[id] ?? id));
    }

    const mergedAffinity = { ...base.customerAffinity };
    if (parsed.customerAffinity) {
      (Object.keys(mergedAffinity) as CustomerArchetypeId[]).forEach((k) => {
        const rec = parsed.customerAffinity?.[k];
        if (rec) {
          const perks = CUSTOMER_ARCHETYPES[k].affinityPerks;
          const highGrades = typeof rec.highGrades === 'number' ? rec.highGrades : 0;
          mergedAffinity[k] = {
            visits: typeof rec.visits === 'number' ? rec.visits : 0,
            highGrades,
            isRegular: Boolean(rec.isRegular || highGrades >= perks.regularAt),
            isBestie: Boolean(rec.isBestie || highGrades >= perks.bestieAt),
          };
        }
      });
    }

    return {
      ...base,
      ...parsed,
      exp: typeof parsed.exp === 'number' ? parsed.exp : 0,
      shopLevel: Math.max(1, Math.min(SHOP_LEVELS.length, parsed.shopLevel ?? 1)),
      ownedItemIds: Array.from(migratedItems),
      customerAffinity: mergedAffinity,
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
      gallery: Array.isArray(parsed.gallery) ? parsed.gallery : [],
    };
  } catch {
    return null;
  }
}

export function persistCareerSave(save: CareerSaveState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

/** 自动经验跨级计算（不卡金币） */
export function applyExpGain(
  currentLevel: number,
  currentExp: number,
  expGained: number
): { nextLevel: number; nextExp: number; leveledUpTo: number | null } {
  let nextLevel = Math.max(1, Math.min(SHOP_LEVELS.length, currentLevel));
  let nextExp = currentExp + Math.max(0, expGained);

  while (nextLevel < SHOP_LEVELS.length) {
    const req = getShopLevelSpec(nextLevel).expToNext;
    if (req > 0 && nextExp >= req) {
      nextExp -= req;
      nextLevel += 1;
    } else {
      break;
    }
  }

  return {
    nextLevel,
    nextExp,
    leveledUpTo: nextLevel > currentLevel ? nextLevel : null,
  };
}

export function getDayTimeSlot(guestIndex: number, totalGuests: number): DayTimeSlot {
  if (totalGuests <= 0) return 'morning';
  const ratio = guestIndex / totalGuests;
  if (ratio < 0.34) return 'morning';
  if (ratio < 0.72) return 'afternoon';
  return 'evening';
}

export function getTimeSlotLabel(slot: DayTimeSlot): string {
  return TIME_SLOTS[slot].label;
}

export function computeDailyGuestCount(save: CareerSaveState): number {
  const spec = getShopLevelSpec(save.shopLevel);
  const effects = aggregateCareerItemEffects(save.ownedItemIds);
  return Math.min(12, spec.dailyCustomers + effects.dailyExtraCustomers + save.pendingExtraGuestsNextDay);
}

function hexToHsl(hex: string): { h: number; s: number; l: number } | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s, l };
}

function minHueDistance(h: number, targets: number[]): number {
  let best = 180;
  for (const t of targets) {
    const diff = Math.abs(h - t);
    const wrapped = Math.min(diff, 360 - diff);
    if (wrapped < best) best = wrapped;
  }
  return best;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generates a fresh customer order for a given slot in the business day,
 * integrating Lv.1–10 progression, 20-item aggregated effects, and Regular/Bestie affinity.
 */
export function generateCareerOrder(
  save: CareerSaveState,
  guestIndexInDay: number,
  totalGuestsToday: number,
  hadEventGuestToday: boolean
): CareerOrder {
  const levelSpec = getShopLevelSpec(save.shopLevel);
  const effects = aggregateCareerItemEffects(save.ownedItemIds);
  const slot = getDayTimeSlot(guestIndexInDay, totalGuestsToday);

  // Filter unlocked customer pool
  const unlockedList = (Object.keys(CUSTOMER_ARCHETYPES) as CustomerArchetypeId[])
    .map((id) => CUSTOMER_ARCHETYPES[id])
    .filter((c) => c.unlockShopLevel <= save.shopLevel);

  const forceVip =
    !hadEventGuestToday &&
    effects.guaranteedVipPerDay &&
    guestIndexInDay === Math.min(2, Math.max(0, totalGuestsToday - 1));

  let pool = unlockedList;
  if (forceVip) {
    const vipPool = unlockedList.filter(
      (c) => c.isEventGuest || (save.customerAffinity[c.id]?.highGrades ?? 0) >= c.affinityPerks.regularAt
    );
    if (vipPool.length > 0) pool = vipPool;
  } else if (hadEventGuestToday) {
    const regularPool = unlockedList.filter((c) => !c.isEventGuest);
    if (regularPool.length > 0) pool = regularPool;
  }

  // Weighted random draw boosted by reputation & customer affinity
  const weighted = pool.map((c) => {
    const repBoost = c.isEventGuest ? Math.min(save.reputation * 0.15, 18) : 0;
    const affCount = save.customerAffinity[c.id]?.highGrades ?? 0;
    const affBoost = Math.min(affCount * 2.5, 12);
    const afternoonEventMult = c.isEventGuest && slot === 'afternoon' ? 1.45 : 1;
    return { customer: c, weight: (c.baseWeight + repBoost + affBoost) * afternoonEventMult };
  });

  const totalWeight = weighted.reduce((acc, w) => acc + w.weight, 0);
  let r = Math.random() * totalWeight;
  let arch = weighted[0].customer;
  for (const w of weighted) {
    r -= w.weight;
    if (r <= 0) {
      arch = w.customer;
      break;
    }
  }
  const chosenId = arch.id;

  const affinity = save.customerAffinity[chosenId];
  const isBestie = Boolean(affinity?.isBestie) && !arch.isEventGuest;
  const isRegular = (Boolean(affinity?.isRegular) || isBestie) && !arch.isEventGuest;
  const affinityTier: CustomerAffinityTier = isBestie ? 'bestie' : isRegular ? 'regular' : 'new';

  // Besties have 25% chance (regulars 15%) to offer a high-trust "freestyle" commission!
  const isFreestyleTrustOrder =
    !arch.isEventGuest &&
    ((isBestie && Math.random() < 0.25) || (isRegular && !isBestie && Math.random() < 0.14));

  const occasionObj = pickRandom(arch.occasions);
  const targetShape = pickRandom(arch.preferredShapes);

  // Progressive craft requirements by Shop Level (2 -> 3 -> 4 criteria)
  let targetFinish: FinishType | null = arch.preferredFinishes[0] ?? null;
  if (levelSpec.requiredCriteriaCount === 2 && !arch.isEventGuest) {
    targetFinish = chosenId === 'lin' && save.ownedItemIds.includes('item_pearl_coat') ? 'pearl' : null;
  } else {
    const unlockedPreferred = arch.preferredFinishes.filter((f) => effects.unlockedFinishes.has(f));
    const finishPool = unlockedPreferred.length > 0 ? unlockedPreferred : arch.preferredFinishes;
    targetFinish = pickRandom(finishPool);
  }

  const requireFrenchOrArt = isFreestyleTrustOrder
    ? false
    : levelSpec.requiredCriteriaCount >= 3 || arch.isEventGuest || effects.unlockedArt
      ? Math.random() < (arch.requireFrenchOrArtBias ?? 0.28)
      : false;

  const requireGlitter = isFreestyleTrustOrder
    ? false
    : levelSpec.requiredCriteriaCount >= 3 || arch.isEventGuest
      ? Math.random() < (arch.requireGlitterBias ?? 0.2)
      : false;

  const minCharms = isFreestyleTrustOrder
    ? 0
    : levelSpec.requiredCriteriaCount === 2 && chosenId === 'xiaotao'
      ? 1
      : arch.minimalistMaxCharms !== undefined
        ? 0
        : arch.requiredMinCharms ?? 2;

  // Budget calculation reflecting Lv.1–10 gentle growth + 20-item aggregated price bonuses
  const levelMultiplier = 1 + (save.shopLevel - 1) * 0.08;
  const rawBudget = arch.minBudget + Math.random() * (arch.maxBudget - arch.minBudget);
  const baseBudget = Math.round(
    rawBudget * levelMultiplier * (1 + effects.orderPriceBonusPct / 100)
  );

  // Patience calculation boosted by flower vase, diffuser, color wheel
  const patienceSec = Math.round(arch.basePatienceSec * (1 + effects.patienceBonusPct / 100));

  // If anonymous critic, disguise visually as a regular customer until checkout!
  let disguiseArchetypeId: CustomerArchetypeId | undefined;
  let displayName = arch.name;
  let displayRole = arch.roleTitle;
  let displaySprite = arch.spriteUrl;
  if (chosenId === 'critic') {
    const disguises: CustomerArchetypeId[] = ['lin', 'qinghe', 'kiki'];
    disguiseArchetypeId = pickRandom(disguises);
    const dArch = CUSTOMER_ARCHETYPES[disguiseArchetypeId];
    displayName = `神秘熟客 · ${dArch.name}`;
    displayRole = '慕名而来的精致客';
    displaySprite = dArch.spriteUrl;
  }

  const dialogue = isFreestyleTrustOrder
    ? `老熟人啦！我${occasionObj.label}，今天全权交给你自由发挥，帮我修成${getShapeLabel(targetShape)}并照灯固化，配色饰品我都超放心！`
    : isRegular
      ? occasionObj.regularDialogue
      : occasionObj.dialogue;

  return {
    id: `career-d${save.day}-g${guestIndexInDay}-${Date.now().toString(36)}`,
    day: save.day,
    guestIndexInDay,
    totalGuestsToday,
    archetypeId: chosenId,
    disguiseArchetypeId,
    guestName: displayName,
    roleTitle: displayRole,
    spriteUrl: displaySprite,
    skinTone: arch.skinTone,
    isEventGuest: Boolean(arch.isEventGuest),
    isRegular,
    isBestie,
    affinityTier,
    isFreestyleTrustOrder,
    occasion: occasionObj.label,
    dialogue,
    targetShape,
    targetColorIds: arch.preferredColorIds,
    colorFamilyLabel: isFreestyleTrustOrder ? '自由发挥（任意色系皆可）' : arch.colorFamilyLabel,
    targetHues: arch.targetHues,
    allowLowSatNeutral: arch.allowLowSatNeutral,
    targetFinish: isFreestyleTrustOrder ? null : targetFinish,
    requireFrenchOrArt,
    requireGlitter,
    requiredCharms: arch.preferredCharms,
    minCharms,
    maxCharms: arch.minimalistMaxCharms,
    requireUvCure: true,
    baseBudget,
    patienceSec,
    hiddenBonusHint: arch.hiddenBonusTitle,
    rewardBadge:
      chosenId === 'bride'
        ? '新娘高定皇冠勋章'
        : chosenId === 'critic'
          ? '黑珍珠口碑认证勋章'
          : undefined,
  };
}

/**
 * Live real-time checklist computed while player paints inside SalonCanvas.
 */
export function computeLiveCareerChecks(
  order: CareerOrder,
  summaries: NailSummary[],
  hasFrenchBrush: boolean
): CareerRequirementCheck[] {
  const shapeMatchCount = summaries.filter((n) => n.shape === order.targetShape).length;
  const avgCoverage =
    summaries.reduce((acc, n) => acc + n.coverage, 0) / Math.max(1, summaries.length);

  const painted = summaries.filter((n) => n.coverage >= 25 && n.dominantHex);
  let colorMatches = 0;
  for (const n of painted) {
    if (order.isFreestyleTrustOrder) {
      colorMatches++;
      continue;
    }
    const hsl = n.dominantHex ? hexToHsl(n.dominantHex) : null;
    if (!hsl) continue;
    const isNeutralOk = Boolean(order.allowLowSatNeutral) && hsl.s <= 0.24 && hsl.l >= 0.72;
    const hueDist = minHueDistance(hsl.h, order.targetHues);
    if (isNeutralOk || hueDist <= 28) {
      colorMatches++;
    }
  }
  const colorPassed =
    avgCoverage >= 75 && (order.isFreestyleTrustOrder || (painted.length >= 3 && colorMatches >= 3));

  const finishMatchCount = order.targetFinish
    ? summaries.filter((n) => n.finish === order.targetFinish).length
    : 5;
  const artNails = summaries.filter((n) => n.hasFrenchOrArt).length;
  const glitterNails = summaries.filter((n) => n.glitterAmount >= 12).length;
  const totalCharms = summaries.reduce((acc, n) => acc + n.charmCount, 0);
  const preferredCharmsCount = summaries.reduce(
    (acc, n) => acc + n.charmTypes.filter((t) => order.requiredCharms.includes(t)).length,
    0
  );

  const craftParts: string[] = [];
  let craftOk = true;
  if (order.targetFinish) {
    craftParts.push(getFinishLabel(order.targetFinish));
    if (finishMatchCount < 4) craftOk = false;
  }
  if (order.requireFrenchOrArt) {
    craftParts.push('法式/彩绘');
    const needArt = hasFrenchBrush ? 1 : 2;
    if (artNails < needArt) craftOk = false;
  }
  if (order.requireGlitter) {
    craftParts.push('璀璨闪片');
    if (glitterNails < 2) craftOk = false;
  }
  if (order.maxCharms !== undefined) {
    craftParts.push(`简约饰品 ≤${order.maxCharms}`);
    if (totalCharms > order.maxCharms) craftOk = false;
  } else if (order.minCharms > 0) {
    craftParts.push(
      `${order.requiredCharms.slice(0, 2).map(getCharmLabel).join('/')} ×${order.minCharms}+`
    );
    if (totalCharms < order.minCharms && preferredCharmsCount < order.minCharms) craftOk = false;
  }
  if (craftParts.length === 0) {
    craftParts.push('自由封层与点缀');
  }

  const curedCount = summaries.filter((n) => n.cured).length;

  return [
    {
      id: 'shape',
      label: '甲型修剪',
      targetText: getShapeLabel(order.targetShape),
      satisfied: shapeMatchCount >= 5,
      progressText: `${shapeMatchCount}/5 指`,
    },
    {
      id: 'color',
      label: '色系与涂刷',
      targetText: order.colorFamilyLabel,
      satisfied: colorPassed,
      progressText: `${Math.round(avgCoverage)}%`,
    },
    {
      id: 'craft',
      label: '工艺与饰品',
      targetText: craftParts.join(' · '),
      satisfied: craftOk,
      progressText: craftOk ? '已达成' : '待完善',
    },
    {
      id: 'uv',
      label: 'UV 照灯固化',
      targetText: '完整光疗固化',
      satisfied: curedCount >= 4,
      progressText: curedCount >= 4 ? '已固化' : `${curedCount}/5 指`,
    },
  ];
}

/**
 * Transparent 4-Dimension Career Evaluation (20 / 30 / 35 / 15)
 * + Hand Care SPA bonus + Equipment UV shine bonus + EXP Auto-Leveling + Regular/Bestie Perks.
 */
export function evaluateCareerOrder(
  order: CareerOrder,
  summaries: NailSummary[],
  save: CareerSaveState,
  handCare: HandCareState,
  snapshotDataUrl: string
): CareerEvaluation {
  const arch = CUSTOMER_ARCHETYPES[order.archetypeId];
  const effects = aggregateCareerItemEffects(save.ownedItemIds);
  const hasFrenchBrush = save.ownedItemIds.includes('item_french_brush');
  const tipsForImprovement: string[] = [];

  // 1. Shape (20 pts: 4 pts per finger)
  const shapeMatchCount = summaries.filter((n) => n.shape === order.targetShape).length;
  const shapeScore = order.isFreestyleTrustOrder ? 20 : shapeMatchCount * 4;
  if (!order.isFreestyleTrustOrder && shapeMatchCount < 5) {
    tipsForImprovement.push(`有手指未修剪为「${getShapeLabel(order.targetShape)}」`);
  }

  // 2. Color & Coverage (30 pts: 15 pts hue harmony ±26° + 15 pts coverage ≥85%)
  const avgCoverage =
    summaries.reduce((acc, n) => acc + n.coverage, 0) / Math.max(1, summaries.length);
  const coveragePts = Math.min(15, Math.round((Math.min(avgCoverage, 85) / 85) * 15));
  if (avgCoverage < 85) {
    tipsForImprovement.push('甲面涂刷覆盖率不足 85%，边缘留白稍多');
  }

  const painted = summaries.filter((n) => n.coverage >= 20 && n.dominantHex);
  let hueScoreSum = 0;
  const distinctHues: number[] = [];
  for (const n of painted) {
    if (order.isFreestyleTrustOrder) {
      hueScoreSum += 1;
      continue;
    }
    const hsl = n.dominantHex ? hexToHsl(n.dominantHex) : null;
    if (!hsl) continue;
    distinctHues.push(hsl.h);
    const neutralOk = Boolean(order.allowLowSatNeutral) && hsl.s <= 0.25 && hsl.l >= 0.72;
    const dist = minHueDistance(hsl.h, order.targetHues);
    if (neutralOk || dist <= 26) {
      hueScoreSum += 1;
    } else if (dist <= 48) {
      hueScoreSum += 0.65;
    } else if (dist <= 75) {
      hueScoreSum += 0.3;
    }
  }
  const colorPts =
    painted.length === 0 ? 0 : Math.min(15, Math.round((hueScoreSum / Math.max(3, painted.length)) * 15));
  if (!order.isFreestyleTrustOrder && colorPts < 12) {
    tipsForImprovement.push(`主色调略微偏离「${order.colorFamilyLabel}」`);
  }
  const colorTotalScore = coveragePts + colorPts;

  // 3. Craft & Charms (35 pts: Finish 15 + French/Art/Glitter 10 + Charms 10)
  const finishMatchCount = order.targetFinish
    ? summaries.filter((n) => n.finish === order.targetFinish).length
    : 5;
  const finishPts = order.targetFinish ? Math.round((finishMatchCount / 5) * 15) : 15;
  if (order.targetFinish && finishMatchCount < 4) {
    tipsForImprovement.push(`漏做或少做了「${getFinishLabel(order.targetFinish)}」封层`);
  }

  const artNails = summaries.filter((n) => n.hasFrenchOrArt).length;
  const glitterNails = summaries.filter((n) => n.glitterAmount >= 12).length;
  let artGlitterPts = 10;
  if (order.requireFrenchOrArt && order.requireGlitter) {
    const artNeed = hasFrenchBrush ? 1 : 2;
    artGlitterPts =
      (artNails >= artNeed ? 5 : Math.round((artNails / artNeed) * 5)) +
      (glitterNails >= 2 ? 5 : Math.round((glitterNails / 2) * 5));
    if (artNails < artNeed) tipsForImprovement.push('建议补齐法式或手绘彩绘细节');
    if (glitterNails < 2) tipsForImprovement.push('建议增加璀璨闪片提亮层次');
  } else if (order.requireFrenchOrArt) {
    const artNeed = hasFrenchBrush ? 1 : 2;
    artGlitterPts = artNails >= artNeed ? 10 : Math.round((artNails / artNeed) * 10);
    if (artNails < artNeed) tipsForImprovement.push('建议补齐法式或手绘彩绘细节');
  } else if (order.requireGlitter) {
    artGlitterPts = glitterNails >= 2 ? 10 : Math.round((glitterNails / 2) * 10);
    if (glitterNails < 2) tipsForImprovement.push('建议增加璀璨闪片点缀');
  }

  const totalCharms = summaries.reduce((acc, n) => acc + n.charmCount, 0);
  const matchingCharms = summaries.reduce(
    (acc, n) => acc + n.charmTypes.filter((t) => order.requiredCharms.includes(t)).length,
    0
  );
  let charmPts = 10;
  if (order.maxCharms !== undefined) {
    charmPts =
      totalCharms <= order.maxCharms ? 10 : Math.max(2, 10 - (totalCharms - order.maxCharms) * 3);
    if (totalCharms > order.maxCharms) {
      tipsForImprovement.push(`职场简约要求饰品不超过 ${order.maxCharms} 颗`);
    }
  } else if (order.minCharms > 0) {
    const effective = Math.max(matchingCharms, Math.round(totalCharms * 0.75));
    charmPts = effective >= order.minCharms ? 10 : Math.round((effective / order.minCharms) * 10);
    if (effective < order.minCharms) {
      tipsForImprovement.push(
        `建议多点缀「${order.requiredCharms.slice(0, 2).map(getCharmLabel).join('/')}」立体饰品`
      );
    }
  }
  const craftTotalScore = order.isFreestyleTrustOrder
    ? 35
    : Math.min(35, finishPts + artGlitterPts + charmPts);

  // 4. UV Lamp Cure (15 pts)
  const curedCount = summaries.filter((n) => n.cured).length;
  const uvPassed = curedCount >= 4;
  const uvScore = uvPassed ? 15 : Math.round((curedCount / 5) * 8);
  const uncuredWarning = !uvPassed;
  if (uncuredWarning) {
    tipsForImprovement.push('忘记放进 UV 灯完整固化，甲油还没完全干透哦');
  }

  // Equipment UV shine bonus (dual UV +5, LED ring +3) & Hand Care SPA + Finger Yoga bonus
  const dualUvBonusPoints = uvPassed ? effects.uvCureScoreBonus : 0;
  const handCareStepsDone =
    (handCare.creamProgress >= 100 ? 1 : 0) +
    (handCare.cuticleOiled.every(Boolean) ? 1 : 0) +
    (handCare.brightenedNails.every(Boolean) ? 1 : 0);
  const yogaBonusPoints = handCare.yogaCompleted ? 6 : Math.min(3, Math.floor((handCare.yogaStep ?? 0) * 0.6));
  const spaBonusPoints = (handCare.completed ? 8 : handCareStepsDone * 2) + yogaBonusPoints;

  // Archetype Hidden Bonuses
  let hiddenBonusTriggered = false;
  let hiddenBonusLabel: string | null = null;
  let extraTipMultiplier = 0;
  let reputationMultiplier = 1;
  let triggeredNextDayTrafficBoost = 0;

  if (order.archetypeId === 'xiaotao') {
    const hasAccentRange =
      distinctHues.length >= 2 &&
      Math.max(...distinctHues) - Math.min(...distinctHues) >= 6 &&
      colorPts >= 12;
    if (hasAccentRange || matchingCharms >= 2) {
      hiddenBonusTriggered = true;
      hiddenBonusLabel = '甜系跳色/配饰惊喜 · 小费 +15%';
      extraTipMultiplier += 0.15;
    }
  } else if (order.archetypeId === 'lin') {
    if (totalCharms <= 2 && avgCoverage >= 82 && shapeMatchCount >= 4) {
      hiddenBonusTriggered = true;
      hiddenBonusLabel = '极简职场美学达成 · 评分直通加成';
    }
  } else if (order.archetypeId === 'qinghe') {
    const hasPearlOrFlower = summaries.some((n) =>
      n.charmTypes.some((c) => c === 'pearl' || c === 'sakura' || c === 'daisy')
    );
    if (hasPearlOrFlower && (artNails >= 1 || finishMatchCount >= 4)) {
      hiddenBonusTriggered = true;
      hiddenBonusLabel = '玉兰雅韵达成 · 本单口碑收益翻倍';
      reputationMultiplier = 2;
    }
  }

  let rawScore =
    shapeScore + colorTotalScore + craftTotalScore + uvScore + dualUvBonusPoints + spaBonusPoints;
  if (order.archetypeId === 'lin' && hiddenBonusTriggered && uvPassed && rawScore < 92) {
    rawScore = 92;
  }
  const totalScore = Math.min(100, rawScore);

  const grade: CareerGrade =
    totalScore >= 90 ? 'S' : totalScore >= 75 ? 'A' : totalScore >= 55 ? 'B' : 'C';

  const expression: CustomerExpression =
    grade === 'S' ? 'delighted' : grade === 'A' || grade === 'B' ? 'satisfied' : 'disappointed';

  // Kiki social media trigger (S grade, or Bestie A grade!)
  const prevAffinity = save.customerAffinity[order.archetypeId];
  if (
    order.archetypeId === 'kiki' &&
    (grade === 'S' || (prevAffinity.isBestie && grade === 'A'))
  ) {
    hiddenBonusTriggered = true;
    hiddenBonusLabel = 'Kiki 指尖社区爆款打卡 · 次日客流 +2 位';
    triggeredNextDayTrafficBoost += 2;
  } else if (grade === 'S' && Math.random() < 0.3) {
    triggeredNextDayTrafficBoost += 1;
  }

  // Payouts, EXP & Reputation
  let baseFeeEarned = order.baseBudget;
  let tipRate = 0;
  let expMult = 0.5;
  let reputationDelta = -3;

  if (grade === 'S') {
    tipRate = 0.35;
    expMult = 1.25;
    reputationDelta = 15;
  } else if (grade === 'A') {
    tipRate = 0.15;
    expMult = 1.0;
    reputationDelta = 8;
  } else if (grade === 'B') {
    baseFeeEarned = Math.round(order.baseBudget * 0.85);
    tipRate = 0;
    expMult = 0.8;
    reputationDelta = 2;
  } else {
    baseFeeEarned = Math.round(order.baseBudget * 0.5);
    tipRate = 0;
    expMult = 0.5;
    reputationDelta = -3;
  }

  // Stack Regular/Bestie affinity tips + 20-item tip bonus + SPA bonus
  if (grade === 'S' || grade === 'A') {
    const affinityTipPct = prevAffinity.isBestie
      ? arch.affinityPerks.bestieTipBonusPct
      : prevAffinity.isRegular
        ? arch.affinityPerks.regularTipBonusPct
        : 0;
    extraTipMultiplier += (effects.tipBonusPct + affinityTipPct) / 100;
    if (handCare.completed) extraTipMultiplier += 0.18;
  }

  const tipEarned = tipRate > 0 ? Math.round(baseFeeEarned * (tipRate + extraTipMultiplier)) : 0;
  const totalCoinsEarned = baseFeeEarned + tipEarned;

  const baseOrderExp = 25 + 10 * save.shopLevel;
  const expGained = Math.round(baseOrderExp * expMult);
  const { leveledUpTo } = applyExpGain(save.shopLevel, save.exp, expGained);

  // Special event guest identity reveal & badges
  let unlockedBadge: string | null = null;
  let revealedCritic = false;
  if (order.archetypeId === 'bride' && grade === 'S') {
    hiddenBonusTriggered = true;
    hiddenBonusLabel = '新娘高定完美交付 · 解锁限定皇冠勋章';
    unlockedBadge = '新娘高定皇冠勋章';
    reputationDelta += 20;
  } else if (order.archetypeId === 'critic') {
    revealedCritic = true;
    if (grade === 'S' || grade === 'A') {
      hiddenBonusTriggered = true;
      hiddenBonusLabel = '匿名测评师揭晓身份 · 口碑飙升 +40';
      reputationDelta += 40;
      unlockedBadge = '黑珍珠口碑认证勋章';
      if (grade === 'S') triggeredNextDayTrafficBoost += 1;
    }
  }

  // Qinghe bestie perk: double reputation on any A/S grade
  if (order.archetypeId === 'qinghe' && prevAffinity.isBestie && (grade === 'S' || grade === 'A')) {
    reputationMultiplier = Math.max(reputationMultiplier, 2);
  }

  if (reputationDelta > 0) {
    reputationDelta = Math.round(reputationDelta * reputationMultiplier);
  }

  const nextHighGrades = prevAffinity.highGrades + (grade === 'S' || grade === 'A' ? 1 : 0);
  const promotedToRegular =
    !arch.isEventGuest && !prevAffinity.isRegular && nextHighGrades >= arch.affinityPerks.regularAt;
  const promotedToBestie =
    !arch.isEventGuest && !prevAffinity.isBestie && nextHighGrades >= arch.affinityPerks.bestieAt;

  const dimensions: CareerDimensionScore[] = [
    {
      id: 'shape',
      label: `甲型修剪 · ${getShapeLabel(order.targetShape)}`,
      score: shapeScore,
      maxScore: 20,
      detail: `${shapeMatchCount}/5 指匹配`,
      passed: shapeMatchCount >= 4 || order.isFreestyleTrustOrder,
    },
    {
      id: 'color',
      label: '色系与涂刷覆盖',
      score: colorTotalScore,
      maxScore: 30,
      detail: `均匀度 ${Math.round(avgCoverage)}% · 配色 ${colorPts}/15`,
      passed: colorTotalScore >= 22,
    },
    {
      id: 'craft',
      label: '工艺与饰品匹配',
      score: craftTotalScore,
      maxScore: 35,
      detail: `封层 ${finishPts}/15 · 彩绘闪片 ${artGlitterPts}/10 · 饰品 ${charmPts}/10`,
      passed: craftTotalScore >= 26,
    },
    {
      id: 'uv',
      label: 'UV 照灯固化',
      score: uvScore,
      maxScore: 15,
      detail: uvPassed ? `已完整固化（${curedCount}/5 指）` : '漏照 UV 灯！甲油未完全干透',
      passed: uvPassed,
    },
  ];

  return {
    grade,
    expression,
    totalScore,
    dimensions,
    spaBonusPoints,
    dualUvBonusPoints,
    baseFeeEarned,
    tipEarned,
    totalCoinsEarned,
    expGained,
    leveledUpTo,
    reputationDelta,
    hiddenBonusTriggered,
    hiddenBonusLabel,
    triggeredNextDayTrafficBoost,
    unlockedBadge,
    revealedCritic,
    promotedToRegular,
    promotedToBestie,
    reactionQuote: arch.reactionQuotes[grade],
    tipsForImprovement,
    uncuredWarning,
    snapshotDataUrl,
  };
}
