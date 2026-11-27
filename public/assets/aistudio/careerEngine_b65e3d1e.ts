// ============================================================================
// 《指尖花语 · 美甲工坊》养成模式核心引擎：订单拼装、四维评分与持久化 Store
// 可直接在 Google AI Studio (React + TypeScript) 项目中引入使用
// ============================================================================

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CHARM_LABELS,
  CRAFT_LABELS,
  CUSTOMERS,
  CraftType,
  CustomerProfile,
  EvaluationReport,
  ExpressionType,
  ItemConfig,
  ManicureResult,
  NAIL_SHAPE_LABELS,
  NailOrder,
  RatingGrade,
  SHOP_ITEMS,
  SHOP_LEVELS,
  ShopLevelConfig,
  TimeOfDay,
} from './careerConfig';

const STORAGE_KEY = 'finger_floral_career_save_v1';

export interface CareerSaveState {
  day: number;
  shopLevel: number;
  exp: number;
  gold: number;
  reputation: number;
  ownedItemIds: string[];
  /** 每位顾客累计获得 A/S 评的次数（好感度进度） */
  customerAffinity: Record<string, number>;
  /** 当日已接待客人数 */
  servedToday: number;
  /** 次日额外客流（由社交打卡/好评累计） */
  nextDayBonusCustomers: number;
  /** 当日额外客流（今日生效） */
  todayBonusCustomers: number;
  /** 当日营收统计 */
  todayStats: {
    goldEarned: number;
    expEarned: number;
    sCount: number;
    servedCount: number;
  };
  /** 历史总完单数 */
  totalOrdersCompleted: number;
}

export const INITIAL_SAVE_STATE: CareerSaveState = {
  day: 1,
  shopLevel: 1,
  exp: 0,
  gold: 180,
  reputation: 10,
  ownedItemIds: [],
  customerAffinity: {},
  servedToday: 0,
  nextDayBonusCustomers: 0,
  todayBonusCustomers: 0,
  todayStats: { goldEarned: 0, expEarned: 0, sCount: 0, servedCount: 0 },
  totalOrdersCompleted: 0,
};

// 工具函数：色相环最短角度差 (0-180)
function hueDistance(h1: number, h2: number): number {
  const diff = Math.abs(((h1 % 360) + 360) % 360 - ((h2 % 360) + 360) % 360);
  return Math.min(diff, 360 - diff);
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function getShopLevelConfig(level: number): ShopLevelConfig {
  const clamped = Math.max(1, Math.min(SHOP_LEVELS.length, level));
  return SHOP_LEVELS[clamped - 1];
}

/** 汇总所有已购物品的叠加增益 */
export function aggregateItemEffects(ownedItemIds: string[]) {
  const owned = SHOP_ITEMS.filter((it) => ownedItemIds.includes(it.id));
  const unlockedCrafts = new Set<CraftType>(['base_polish', 'uv_cure']);
  let orderPriceBonusPct = 0;
  let patienceBonusPct = 0;
  let uvCureScoreBonus = 0;
  let tipBonusPct = 0;
  let dailyExtraCustomers = 0;
  let guaranteedVipPerDay = false;

  for (const item of owned) {
    if (item.effects.unlockCraft) unlockedCrafts.add(item.effects.unlockCraft);
    if (item.effects.orderPriceBonusPct) orderPriceBonusPct += item.effects.orderPriceBonusPct;
    if (item.effects.patienceBonusPct) patienceBonusPct += item.effects.patienceBonusPct;
    if (item.effects.uvCureScoreBonus) uvCureScoreBonus += item.effects.uvCureScoreBonus;
    if (item.effects.tipBonusPct) tipBonusPct += item.effects.tipBonusPct;
    if (item.effects.dailyExtraCustomers) dailyExtraCustomers += item.effects.dailyExtraCustomers;
    if (item.effects.guaranteedVipPerDay) guaranteedVipPerDay = true;
  }

  return {
    unlockedCrafts,
    orderPriceBonusPct,
    patienceBonusPct,
    uvCureScoreBonus,
    tipBonusPct,
    dailyExtraCustomers,
    guaranteedVipPerDay,
  };
}

/** 根据当日进度自动映射清晨/午后/傍晚时段 */
export function getTimeOfDay(servedToday: number, totalToday: number): TimeOfDay {
  if (totalToday <= 0) return 'morning';
  const ratio = servedToday / totalToday;
  if (ratio < 0.34) return 'morning';
  if (ratio < 0.72) return 'afternoon';
  return 'evening';
}

// ============================================================================
// 1. 随机顾客与订单动态拼装引擎
// ============================================================================
export function generateRandomOrder(
  state: CareerSaveState,
  forceVip = false
): { customer: CustomerProfile; order: NailOrder } {
  const levelCfg = getShopLevelConfig(state.shopLevel);
  const effects = aggregateItemEffects(state.ownedItemIds);

  // 过滤当前等级可出现的顾客池
  let pool = CUSTOMERS.filter((c) => c.unlockLevel <= state.shopLevel);
  if (forceVip) {
    const vipPool = pool.filter((c) => c.isSpecialEvent || (state.customerAffinity[c.id] ?? 0) >= 3);
    if (vipPool.length > 0) pool = vipPool;
  }

  // 按基础权重 + 口碑对特殊客的加成抽样
  const weighted = pool.map((c) => {
    const repBoost = c.isSpecialEvent ? Math.min(state.reputation * 0.15, 18) : 0;
    const affinityBoost = Math.min((state.customerAffinity[c.id] ?? 0) * 2.5, 12);
    return { customer: c, weight: c.baseWeight + repBoost + affinityBoost };
  });
  const totalWeight = weighted.reduce((acc, w) => acc + w.weight, 0);
  let r = Math.random() * totalWeight;
  let customer = weighted[0].customer;
  for (const w of weighted) {
    r -= w.weight;
    if (r <= 0) {
      customer = w.customer;
      break;
    }
  }

  const shape = pickRandom(customer.preferredShapes);
  const color = pickRandom(customer.preferredColors);
  const scenario = pickRandom(customer.scenarios);

  // 根据当前等级决定必选工艺条数，优先挑玩家已解锁的工艺（偶尔刷 1 个未解锁工艺引导进货）
  const requiredCrafts: CraftType[] = ['base_polish'];
  const craftCandidates = customer.preferredCrafts.filter((c) => c !== 'base_polish');
  const unlockedCandidates = craftCandidates.filter((c) => effects.unlockedCrafts.has(c));
  const pickPool = unlockedCandidates.length > 0 ? unlockedCandidates : craftCandidates;

  const extraCraftSlots = Math.max(0, levelCfg.requiredCriteriaCount - 2);
  for (let i = 0; i < Math.min(extraCraftSlots, pickPool.length); i++) {
    const chosen = pickPool[i];
    if (!requiredCrafts.includes(chosen)) requiredCrafts.push(chosen);
  }

  const needsCharm = requiredCrafts.includes('charm_3d') && customer.preferredCharms.length > 0;
  const requiredCharmTag = needsCharm ? pickRandom(customer.preferredCharms) : undefined;

  // 熟客闺蜜有 25% 概率触发“你帮我自由发挥”高信任度自由创作单
  const affinity = state.customerAffinity[customer.id] ?? 0;
  const isFreestyleTrustOrder =
    !customer.isSpecialEvent && affinity >= customer.affinityPerks.bestieAt && Math.random() < 0.25;

  const craftDescParts: string[] = [];
  requiredCrafts
    .filter((c) => c !== 'base_polish')
    .forEach((c) => craftDescParts.push(CRAFT_LABELS[c]));
  if (requiredCharmTag) craftDescParts.push(`点缀${CHARM_LABELS[requiredCharmTag]}`);
  const craftHint = craftDescParts.length > 0 ? `加上${craftDescParts.join('和')}` : '整体涂刷均匀透亮就行';

  const requestText = isFreestyleTrustOrder
    ? `老熟人啦！我${scenario}，今天全权交给你自由发挥，只要以${color.label}为主色调，我都超放心！`
    : customer.dialogues.requestTemplate
        .replace('{scenario}', scenario)
        .replace('{color}', color.label)
        .replace('{shape}', NAIL_SHAPE_LABELS[shape])
        .replace('{craftHint}', craftHint);

  const rawBudget =
    customer.baseBudgetMin + Math.random() * (customer.baseBudgetMax - customer.baseBudgetMin);
  const basePrice = Math.round(rawBudget * (1 + effects.orderPriceBonusPct / 100));
  const patienceSeconds = Math.round(customer.patienceSeconds * (1 + effects.patienceBonusPct / 100));

  const order: NailOrder = {
    orderId: `ord_${state.day}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    customerId: customer.id,
    customerName: customer.name,
    customerRole: customer.roleTitle,
    isSpecialEvent: Boolean(customer.isSpecialEvent),
    scenario,
    requestText,
    targetShape: shape,
    targetColor: color,
    requiredCrafts,
    requiredCharmTag,
    charmCountRule: customer.charmCountRule,
    requireUvCure: true,
    basePrice,
    patienceSeconds,
    hiddenBonusHint: customer.hiddenBonusHint,
    isFreestyleTrustOrder,
  };

  return { customer, order };
}

// ============================================================================
// 2. 四维评分与动态收益结算算法
// ============================================================================
export function evaluateManicureOrder(
  order: NailOrder,
  result: ManicureResult,
  state: CareerSaveState
): EvaluationReport {
  const customer = CUSTOMERS.find((c) => c.id === order.customerId) ?? CUSTOMERS[0];
  const effects = aggregateItemEffects(state.ownedItemIds);
  const tipsForImprovement: string[] = [];

  // 维度 1：甲型匹配 (满分 20)
  let shapeScore = 20;
  if (!order.isFreestyleTrustOrder) {
    const shapes = result.fingerShapes.length > 0 ? result.fingerShapes : [order.targetShape];
    const matchedFingers = shapes.filter((s) => s === order.targetShape).length;
    shapeScore = Math.round((matchedFingers / shapes.length) * 20);
    if (shapeScore < 20) {
      tipsForImprovement.push(`有手指未修剪为目标甲型（${NAIL_SHAPE_LABELS[order.targetShape]}）`);
    }
  }

  // 维度 2：色系与覆盖率 (满分 30 = 色相 15 + 覆盖率 15)
  const hDist = hueDistance(result.primaryHue, order.targetColor.hueCenter);
  let hueScore = 15;
  if (hDist > order.targetColor.hueTolerance) {
    const overflow = hDist - order.targetColor.hueTolerance;
    hueScore = Math.max(4, Math.round(15 - overflow * 0.2));
    tipsForImprovement.push(`主色调偏离了顾客想要的「${order.targetColor.label}」色系`);
  }
  const cov = Math.max(0, Math.min(1, result.coverageRatio));
  const covScore = cov >= 0.85 ? 15 : Math.round((cov / 0.85) * 15);
  if (cov < 0.85) tipsForImprovement.push('甲面涂刷覆盖率不足 85%，边缘留白较多');
  const colorScore = hueScore + covScore;

  // 维度 3：指定工艺与饰品匹配 (满分 35)
  let craftCharmScore = 35;
  if (!order.isFreestyleTrustOrder) {
    const needed = order.requiredCrafts.filter((c) => c !== 'base_polish' && c !== 'uv_cure');
    let craftPts = 22;
    if (needed.length > 0) {
      const hit = needed.filter((c) => result.usedCrafts.includes(c)).length;
      craftPts = Math.round((hit / needed.length) * 22);
      if (hit < needed.length) {
        const missing = needed.filter((c) => !result.usedCrafts.includes(c)).map((c) => CRAFT_LABELS[c]);
        tipsForImprovement.push(`漏做了指定工艺：${missing.join('、')}`);
      }
    }

    let charmPts = 13;
    if (order.requiredCharmTag && !result.placedCharms.includes(order.requiredCharmTag)) {
      charmPts -= 7;
      tipsForImprovement.push(`建议点缀顾客偏好的「${CHARM_LABELS[order.requiredCharmTag]}」饰品`);
    }
    if (order.charmCountRule?.max !== undefined && result.placedCharms.length > order.charmCountRule.max) {
      charmPts -= 6;
      tipsForImprovement.push(order.charmCountRule.label);
    }
    if (order.charmCountRule?.min !== undefined && result.placedCharms.length < order.charmCountRule.min) {
      charmPts -= 6;
      tipsForImprovement.push(order.charmCountRule.label);
    }
    craftCharmScore = Math.max(0, craftPts + Math.max(0, charmPts));
  }

  // 维度 4：UV 照灯固化 (满分 15)
  const uvCureScore = result.isUvCured ? 15 : 0;
  if (!result.isUvCured) {
    tipsForImprovement.push('忘记放进 UV 灯固化，甲油还没完全干透哦');
  }

  const equipmentBonus = result.isUvCured ? effects.uvCureScoreBonus : 0;
  const totalScore = Math.min(100, shapeScore + colorScore + craftCharmScore + uvCureScore + equipmentBonus);

  // 评级映射
  let grade: RatingGrade = 'C';
  let expression: ExpressionType = 'disappointed';
  let feedbackText = customer.dialogues.gradeC;
  let payRatio = 0.5;
  let tipRatio = 0;
  let expMult = 0.5;
  let reputationDelta = -3;

  if (totalScore >= 90) {
    grade = 'S';
    expression = 'delighted';
    feedbackText = customer.dialogues.gradeS;
    payRatio = 1.0;
    tipRatio = 0.35;
    expMult = 1.25;
    reputationDelta = customer.id === 'cust_jiang' ? 40 : 15;
  } else if (totalScore >= 75) {
    grade = 'A';
    expression = 'satisfied';
    feedbackText = customer.dialogues.gradeA;
    payRatio = 1.0;
    tipRatio = 0.15;
    expMult = 1.0;
    reputationDelta = 8;
  } else if (totalScore >= 55) {
    grade = 'B';
    expression = 'satisfied';
    feedbackText = customer.dialogues.gradeB;
    payRatio = 0.85;
    tipRatio = 0;
    expMult = 0.8;
    reputationDelta = 2;
  }

  // 叠加熟客好感小费 + 物品小费增益
  const affinity = state.customerAffinity[customer.id] ?? 0;
  let affinityTipPct = 0;
  if (affinity >= customer.affinityPerks.bestieAt) {
    affinityTipPct = customer.affinityPerks.bestieTipBonusPct;
  } else if (affinity >= customer.affinityPerks.regularAt) {
    affinityTipPct = customer.affinityPerks.regularTipBonusPct;
  }

  // 清禾珠光+珍珠口碑翻倍彩蛋
  if (
    customer.id === 'cust_qinghe' &&
    reputationDelta > 0 &&
    result.usedCrafts.includes('pearl_topcoat') &&
    result.placedCharms.includes('pearl')
  ) {
    reputationDelta *= 2;
  }

  const basePay = Math.round(order.basePrice * payRatio);
  const tipPay =
    tipRatio > 0
      ? Math.round(order.basePrice * (tipRatio + (effects.tipBonusPct + affinityTipPct) / 100))
      : 0;
  const totalGold = basePay + tipPay;

  const baseOrderExp = 25 + 10 * state.shopLevel;
  const expGained = Math.round(baseOrderExp * expMult);

  // 社交平台打卡联动
  const triggeredSocialPost =
    (customer.id === 'cust_kiki' && (grade === 'S' || (affinity >= customer.affinityPerks.bestieAt && grade === 'A'))) ||
    (grade === 'S' && Math.random() < 0.3);
  const nextDayExtraCustomers = triggeredSocialPost ? (customer.id === 'cust_kiki' ? 2 : 1) : 0;

  return {
    orderId: order.orderId,
    grade,
    expression,
    breakdown: {
      shapeScore,
      colorScore,
      craftCharmScore,
      uvCureScore,
      equipmentBonus,
      totalScore,
    },
    basePay,
    tipPay,
    totalGold,
    expGained,
    reputationDelta,
    triggeredSocialPost,
    nextDayExtraCustomers,
    feedbackText,
    tipsForImprovement,
  };
}

// ============================================================================
// 3. 养成持久化状态机 React Hook (localStorage 自动存档)
// ============================================================================
export function useCareerStore() {
  const [state, setState] = useState<CareerSaveState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return INITIAL_SAVE_STATE;
      return { ...INITIAL_SAVE_STATE, ...JSON.parse(raw) };
    } catch {
      return INITIAL_SAVE_STATE;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // 忽略隐私模式写入受限
    }
  }, [state]);

  const levelConfig = useMemo(() => getShopLevelConfig(state.shopLevel), [state.shopLevel]);
  const itemEffects = useMemo(() => aggregateItemEffects(state.ownedItemIds), [state.ownedItemIds]);

  const totalCustomersToday =
    levelConfig.dailyCustomers + itemEffects.dailyExtraCustomers + state.todayBonusCustomers;
  const isDayComplete = state.servedToday >= totalCustomersToday;
  const timeOfDay = getTimeOfDay(state.servedToday, totalCustomersToday);

  /** 结算一笔美甲订单并自动处理跨级升级 */
  const settleOrder = useCallback((order: NailOrder, result: ManicureResult): EvaluationReport => {
    const report = evaluateManicureOrder(order, result, state);

    setState((prev) => {
      let nextLevel = prev.shopLevel;
      let nextExp = prev.exp + report.expGained;

      // 经验自动升级循环（不卡金币）
      while (nextLevel < SHOP_LEVELS.length) {
        const req = getShopLevelConfig(nextLevel).expToNext;
        if (req > 0 && nextExp >= req) {
          nextExp -= req;
          nextLevel += 1;
        } else {
          break;
        }
      }

      const prevAff = prev.customerAffinity[order.customerId] ?? 0;
      const affGain = report.grade === 'S' || report.grade === 'A' ? 1 : 0;

      return {
        ...prev,
        shopLevel: nextLevel,
        exp: nextExp,
        gold: prev.gold + report.totalGold,
        reputation: Math.max(0, prev.reputation + report.reputationDelta),
        customerAffinity: {
          ...prev.customerAffinity,
          [order.customerId]: prevAff + affGain,
        },
        servedToday: prev.servedToday + 1,
        nextDayBonusCustomers: Math.min(3, prev.nextDayBonusCustomers + report.nextDayExtraCustomers),
        totalOrdersCompleted: prev.totalOrdersCompleted + 1,
        todayStats: {
          goldEarned: prev.todayStats.goldEarned + report.totalGold,
          expEarned: prev.todayStats.expEarned + report.expGained,
          sCount: prev.todayStats.sCount + (report.grade === 'S' ? 1 : 0),
          servedCount: prev.todayStats.servedCount + 1,
        },
      };
    });

    return report;
  }, [state]);

  /** 礼貌婉拒订单（不扣金币，仅微降 2 点口碑） */
  const declineOrder = useCallback(() => {
    setState((prev) => ({
      ...prev,
      reputation: Math.max(0, prev.reputation - 2),
      servedToday: prev.servedToday + 1,
    }));
  }, []);

  /** 购买物品/耗材/设备/摆件 */
  const buyItem = useCallback((item: ItemConfig): boolean => {
    if (state.ownedItemIds.includes(item.id)) return false;
    if (state.shopLevel < item.unlockLevel || state.gold < item.price) return false;

    setState((prev) => ({
      ...prev,
      gold: prev.gold - item.price,
      ownedItemIds: [...prev.ownedItemIds, item.id],
    }));
    return true;
  }, [state.gold, state.ownedItemIds, state.shopLevel]);

  /** 打烊进入下一天 */
  const startNextDay = useCallback(() => {
    setState((prev) => ({
      ...prev,
      day: prev.day + 1,
      servedToday: 0,
      todayBonusCustomers: prev.nextDayBonusCustomers,
      nextDayBonusCustomers: 0,
      todayStats: { goldEarned: 0, expEarned: 0, sCount: 0, servedCount: 0 },
    }));
  }, []);

  /** 重置存档 */
  const resetCareer = useCallback(() => {
    setState(INITIAL_SAVE_STATE);
  }, []);

  return {
    state,
    levelConfig,
    itemEffects,
    totalCustomersToday,
    isDayComplete,
    timeOfDay,
    settleOrder,
    declineOrder,
    buyItem,
    startNextDay,
    resetCareer,
  };
}
