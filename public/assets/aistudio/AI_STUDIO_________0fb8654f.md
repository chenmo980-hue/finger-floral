# 《指尖花语 · 美甲工坊》门窗迎客养成模式 — AI Studio 一键接入指令包

> **给 AI Studio 助手的开发指令**：
> 请为当前《指尖花语 · 美甲工坊》项目新增「门窗迎客养成模式」，**完整保留现有自由创作模式和全部 6 大美甲工艺（甲型修剪、自由调色涂刷、猫眼珠光封层、法式彩绘、立体饰品、UV 照灯固化）**。
> 请按下方要求新建 3 个文件（`src/career/careerConfig.ts`、`src/career/careerEngine.ts`、`src/career/SalonLobby.tsx`），并在主应用 `App.tsx` 中完成双模式切换与美甲画布结果回传对接。

## 一、必须实现的接入与交互要求

1. **双模式切换入口**：在首页/顶栏提供「自由创作」与「开店养成」切换；养成模式默认展示 `<SalonLobby />` 门窗迎客主镜头。

2. **无缝衔接现有美甲画布**：

   * 当玩家在 `<SalonLobby />` 点击「接单开工」时，`onStartOrder(order, customer)` 触发，切入现有的美甲制作画布。

   * 在美甲制作画布右上角新增一个**可折叠的「顾客需求便签」浮窗**，实时展示当前 `order` 的目标甲型、目标色系色块、必选工艺与饰品要求，并实时勾选已完成项。

   * 美甲制作期间**暂停门窗耐心倒计时**，保护休闲涂刷手感。

3. **完工回传与四维自动评分**：

   * 玩家在美甲画布点击「完成交单」后，将当前成品状态组装为 `ManicureResult`（包含 5 指甲型 `fingerShapes`、主涂刷色相 `primaryHue` 与饱和度 `primarySaturation`、涂刷覆盖率 `coverageRatio`、已用工艺 `usedCrafts`、已放饰品 `placedCharms`、是否完成 UV 固化 `isUvCured`），传回 `<SalonLobby completedResult={result} />` 自动触发四维评分、S/A/B/C 印章结算、小费与经验升级。

4. **丝滑演出与视觉规范**：

   * 严格保持现有**温馨精致日韩治愈 2D 画风**（奶油白 `#FFF9F4`、樱花粉 `#F7C5CC`、干枯玫瑰 `#C95B74`、鼠尾草绿 `#5E8B73`）。

   * 角色移动全程使用 GPU 合成 `transform: translate3d`，保留五阶段丝滑动线（窗外景深路过 → 门前停步 → 推门黄铜风铃阻尼摇摆 + 3 步正弦波步态缓入 → 3.4s 柔和呼吸 + 随机双帧自然眨眼 → 验收庆祝与优雅离场）。

   * 保留清晨/午后/傍晚三时段平滑天色过渡、Canvas 樱花瓣对象池粒子、桌面点击花瓶安抚耐心彩蛋，以及 `localStorage` 自动存档。

   * 如果后续我将自定义的 2D 门窗场景图和顾客立绘放入 `public/assets/`，请通过 `SalonLobby` 的 `assets` prop 轻松替换。

## 二、App.tsx 对接参考示例

```
const [mode, setMode] = useState<'career' | 'free'>('career');
const [activeOrder, setActiveOrder] = useState<NailOrder | null>(null);
const [completedResult, setCompletedResult] = useState<ManicureResult | null>(null);

// 1) 在 SalonLobby 中接单：
<SalonLobby
  onStartOrder={(order) => setActiveOrder(order)}
  completedResult={completedResult}
  onClearCompletedResult={() => setCompletedResult(null)}
  onSwitchToFreeMode={() => setMode('free')}
/>

// 2) 在现有美甲画布点击「交单验收」时回传：
const handleSubmitManicure = () => {
  if (!activeOrder) return;
  setCompletedResult({
    orderId: activeOrder.orderId,
    fingerShapes: currentFingerShapes,       // NailShape[5]
    primaryHue: currentPrimaryHue,           // 0-360
    primarySaturation: currentPrimarySat,    // 0-100
    coverageRatio: currentCoverageRatio,     // 0-1
    usedCrafts: currentUsedCrafts,           // CraftType[]
    placedCharms: currentPlacedCharms,       // CharmTag[]
    isUvCured: isCurrentHandUvCured,         // boolean
  });
  setActiveOrder(null); // 切回 SalonLobby 触发评分结算弹窗
};

```

## 三、文件 1：`src/career/careerConfig.ts`

```
// ============================================================================
// 《指尖花语 · 美甲工坊》养成模式完整 TypeScript 配置与类型定义
// 适配 Google AI Studio Apps (React + TypeScript + Tailwind CSS)，零外部依赖
// ============================================================================

export type NailShape = 'round' | 'almond' | 'squoval' | 'coffin' | 'stiletto';
export type CraftType = 'base_polish' | 'cat_eye' | 'pearl_topcoat' | 'french_art' | 'charm_3d' | 'uv_cure';
export type CharmTag = 'pearl' | 'bow' | 'rhinestone' | 'chain' | 'flower' | 'crown';
export type ExpressionType = 'expectant' | 'delighted' | 'satisfied' | 'disappointed';
export type TimeOfDay = 'morning' | 'afternoon' | 'evening';
export type RatingGrade = 'S' | 'A' | 'B' | 'C';
export type ItemCategory = 'consumable' | 'charm' | 'equipment' | 'decor' | 'business';

export interface HslColorRange {
  label: string;
  /** 目标色相中心 (0-360) */
  hueCenter: number;
  /** 允许色相容差 (±度)，鼓励玩家自由微调 */
  hueTolerance: number;
  /** 预览色 hex */
  swatchHex: string;
  /** 饱和度范围 (0-100) */
  satMin?: number;
  satMax?: number;
}

export interface ShopLevelConfig {
  level: number;
  title: string;
  /** 升级到下一级所需经验 (Lv.10 为 0) */
  expToNext: number;
  /** 每日基础来客数 */
  dailyCustomers: number;
  /** 店铺装潢升级到下一级的金币费用 */
  decorUpgradeCost: number;
  /** 对应视觉阶段 (1: 原木小铺, 2: 花语沙龙, 3: 顶奢花房) */
  visualTier: 1 | 2 | 3;
  /** 每单硬性需求条数 */
  requiredCriteriaCount: 2 | 3 | 4;
  /** 房间装潢升级视觉描述 */
  decorHighlight: string;
}

export interface TimeSlotConfig {
  id: TimeOfDay;
  label: string;
  skyGradient: string;
  ambientOverlay: string;
  petalCount: number;
  warmLightsOn: boolean;
}

export interface ItemConfig {
  id: string;
  name: string;
  category: ItemCategory;
  categoryLabel: string;
  unlockLevel: number;
  price: number;
  description: string;
  /** 购买后在房间/台面上的挂点标识 */
  roomMountSlot:
    | 'left_shelf'
    | 'right_shelf'
    | 'counter_left'
    | 'counter_center_left'
    | 'counter_right'
    | 'window_top'
    | 'door_side';
  /** 玩法与数值加成 */
  effects: {
    unlockCraft?: CraftType;
    unlockCharm?: CharmTag;
    orderPriceBonusPct?: number;
    patienceBonusPct?: number;
    uvCureScoreBonus?: number;
    tipBonusPct?: number;
    dailyExtraCustomers?: number;
    guaranteedVipPerDay?: boolean;
  };
}

export interface CustomerProfile {
  id: string;
  name: string;
  roleTitle: string;
  isSpecialEvent?: boolean;
  unlockLevel: number;
  /** 基础刷新权重（随等级动态调整） */
  baseWeight: number;
  /** 视觉配色（无外部立绘时的矢量兜底配色） */
  palette: {
    hair: string;
    outfit: string;
    accent: string;
    skin: string;
  };
  /** 外部立绘精灵图裁切索引 (对应 4 人设定表 0~3) */
  spriteIndex?: number;
  preferredShapes: NailShape[];
  preferredColors: HslColorRange[];
  preferredCrafts: CraftType[];
  preferredCharms: CharmTag[];
  /** 简约派饰品上限，或 Y2K 派饰品下限 */
  charmCountRule?: { min?: number; max?: number; label: string };
  baseBudgetMin: number;
  baseBudgetMax: number;
  /** 门窗等待耐心（秒） */
  patienceSeconds: number;
  scenarios: string[];
  dialogues: {
    greeting: string;
    requestTemplate: string;
    gradeS: string;
    gradeA: string;
    gradeB: string;
    gradeC: string;
    decline: string;
  };
  hiddenBonusHint: string;
  affinityPerks: {
    regularAt: number; // 累计 A/S 次数升常客
    bestieAt: number;  // 累计 A/S 次数升闺蜜
    regularTipBonusPct: number;
    bestieTipBonusPct: number;
    bestieStoryNote: string;
  };
}

export interface NailOrder {
  orderId: string;
  customerId: string;
  customerName: string;
  customerRole: string;
  isSpecialEvent: boolean;
  scenario: string;
  /** 角色展示台词 */
  requestText: string;
  /** 显性硬性要求 */
  targetShape: NailShape;
  targetColor: HslColorRange;
  requiredCrafts: CraftType[];
  requiredCharmTag?: CharmTag;
  charmCountRule?: { min?: number; max?: number; label: string };
  /** 必须完成 UV 照灯固化 */
  requireUvCure: boolean;
  /** 经济与耐心参数 */
  basePrice: number;
  patienceSeconds: number;
  /** 隐藏加分说明 */
  hiddenBonusHint: string;
  /** 是否触发熟客高信任度自由创作单 */
  isFreestyleTrustOrder: boolean;
}

/** 现有美甲工坊完成后回传给 SalonLobby 的成品数据 */
export interface ManicureResult {
  orderId: string;
  /** 5 根手指最终甲型 */
  fingerShapes: NailShape[];
  /** 主涂刷颜色的色相 (0-360) 与饱和度 (0-100) */
  primaryHue: number;
  primarySaturation: number;
  /** 甲面涂刷覆盖率 (0-1) */
  coverageRatio: number;
  /** 启用的工艺列表 */
  usedCrafts: CraftType[];
  /** 放置的立体饰品标签列表 */
  placedCharms: CharmTag[];
  /** 是否完整完成 UV 照灯固化 */
  isUvCured: boolean;
  /** 边缘整洁度 / 细节完成度 (0-1，可选，默认 0.9) */
  neatnessScore?: number;
}

export interface ScoreBreakdown {
  shapeScore: number;      // 满分 20
  colorScore: number;      // 满分 30
  craftCharmScore: number; // 满分 35
  uvCureScore: number;     // 满分 15
  equipmentBonus: number;  // 设备额外加分（如双核UV灯 +5）
  totalScore: number;      // 封顶 100
}

export interface EvaluationReport {
  orderId: string;
  grade: RatingGrade;
  expression: ExpressionType;
  breakdown: ScoreBreakdown;
  basePay: number;
  tipPay: number;
  totalGold: number;
  expGained: number;
  reputationDelta: number;
  triggeredSocialPost: boolean;
  nextDayExtraCustomers: number;
  feedbackText: string;
  tipsForImprovement: string[];
}

// ============================================================================
// 1. 店铺 Lv.1 - Lv.10 平衡成长配置（经 21 日经济模型验证）
// ============================================================================
export const SHOP_LEVELS: ShopLevelConfig[] = [
  { level: 1,  title: '街角原木小铺', expToNext: 120,  dailyCustomers: 4, decorUpgradeCost: 300,  visualTier: 1, requiredCriteriaCount: 2, decorHighlight: '原木接待台、基础拱窗与入门纯色甲油架' },
  { level: 2,  title: '暖光花窗小店', expToNext: 310,  dailyCustomers: 5, decorUpgradeCost: 550,  visualTier: 1, requiredCriteriaCount: 2, decorHighlight: '新增窗边垂吊绿植与暖色桌灯，解锁职场OL熟客' },
  { level: 3,  title: '樱花美甲小屋', expToNext: 550,  dailyCustomers: 5, decorUpgradeCost: 850,  visualTier: 2, requiredCriteriaCount: 3, decorHighlight: '升级奶油大理石前台、樱花花环，解锁新中式与新娘订单' },
  { level: 4,  title: '法式花语沙龙', expToNext: 810,  dailyCustomers: 6, decorUpgradeCost: 1250, visualTier: 2, requiredCriteriaCount: 3, decorHighlight: '双侧满墙马卡龙甲油柜与玫瑰金陈列架，解锁匿名测评师' },
  { level: 5,  title: '珍珠丝绒工坊', expToNext: 1110, dailyCustomers: 6, decorUpgradeCost: 1750, visualTier: 2, requiredCriteriaCount: 3, decorHighlight: '增设丝绒候客软凳与巴洛克珍珠展示台' },
  { level: 6,  title: '玫瑰拱门雅舍', expToNext: 1420, dailyCustomers: 7, decorUpgradeCost: 2350, visualTier: 2, requiredCriteriaCount: 4, decorHighlight: '拱形门窗缠绕粉白蔷薇，傍晚暖黄串灯氛围拉满' },
  { level: 7,  title: '星光猫眼会所', expToNext: 1760, dailyCustomers: 7, decorUpgradeCost: 3100, visualTier: 3, requiredCriteriaCount: 4, decorHighlight: '引入极光猫眼专属展示灯箱，VIP 客流显著提升' },
  { level: 8,  title: '香槟水晶沙龙', expToNext: 2120, dailyCustomers: 8, decorUpgradeCost: 4000, visualTier: 3, requiredCriteriaCount: 4, decorHighlight: '大厅悬挂精致水晶吊灯，香槟金收银台落成' },
  { level: 9,  title: '御花园美甲馆', expToNext: 2490, dailyCustomers: 8, decorUpgradeCost: 5200, visualTier: 3, requiredCriteriaCount: 4, decorHighlight: '全景落地花房与繁花窗景，全客群好感收益提升' },
  { level: 10, title: '顶奢指尖花房', expToNext: 0,    dailyCustomers: 8, decorUpgradeCost: 0,    visualTier: 3, requiredCriteriaCount: 4, decorHighlight: '街区传奇美甲沙龙，解锁全部限定高定与花房全景' },
];

// ============================================================================
// 2. 早 / 午 / 晚三时段光影氛围配置
// ============================================================================
export const TIME_SLOTS: Record<TimeOfDay, TimeSlotConfig> = {
  morning: {
    id: 'morning',
    label: '清晨 · 柔白晨光',
    skyGradient: 'linear-gradient(180deg, #CFE8FF 0%, #EAF4FF 55%, #FFF8F2 100%)',
    ambientOverlay: 'rgba(255, 250, 245, 0.08)',
    petalCount: 6,
    warmLightsOn: false,
  },
  afternoon: {
    id: 'afternoon',
    label: '午后 · 暖金花语',
    skyGradient: 'linear-gradient(180deg, #FFE1C6 0%, #FFF0DF 55%, #FFDCE4 100%)',
    ambientOverlay: 'rgba(255, 214, 165, 0.14)',
    petalCount: 12,
    warmLightsOn: false,
  },
  evening: {
    id: 'evening',
    label: '傍晚 · 粉霞串灯',
    skyGradient: 'linear-gradient(180deg, #9C7AA8 0%, #E79EB1 52%, #FFCCA8 100%)',
    ambientOverlay: 'rgba(196, 118, 152, 0.22)',
    petalCount: 9,
    warmLightsOn: true,
  },
};

// ============================================================================
// 3. 五大类核心物品（20 项）配置表
// ============================================================================
export const SHOP_ITEMS: ItemConfig[] = [
  // 一、美甲耗材
  { id: 'item_jelly_set',    name: '蜜桃果冻色胶套组', category: 'consumable', categoryLabel: '美甲耗材', unlockLevel: 1, price: 150, description: '透亮果冻质感色系，甜系订单基础价 +8%', roomMountSlot: 'left_shelf', effects: { orderPriceBonusPct: 8 } },
  { id: 'item_french_brush', name: '法式极细彩绘笔',   category: 'consumable', categoryLabel: '美甲耗材', unlockLevel: 1, price: 180, description: '解锁法式微笑线与花卉彩绘高价单，客单 +10%', roomMountSlot: 'counter_left', effects: { unlockCraft: 'french_art', orderPriceBonusPct: 10 } },
  { id: 'item_cat_eye_gel',  name: '极光磁铁猫眼胶',   category: 'consumable', categoryLabel: '美甲耗材', unlockLevel: 2, price: 280, description: '解锁猫眼流光工艺，单客收益 +15%', roomMountSlot: 'right_shelf', effects: { unlockCraft: 'cat_eye', orderPriceBonusPct: 15 } },
  { id: 'item_pearl_coat',   name: '贝壳微闪珠光封层', category: 'consumable', categoryLabel: '美甲耗材', unlockLevel: 2, price: 240, description: '解锁珠光封层工艺，新中式与新娘最爱，客单 +12%', roomMountSlot: 'right_shelf', effects: { unlockCraft: 'pearl_topcoat', orderPriceBonusPct: 12 } },

  // 二、立体饰品
  { id: 'item_charm_pearl',  name: '巴洛克珍珠饰品盒', category: 'charm', categoryLabel: '立体饰品', unlockLevel: 1, price: 160, description: '解锁立体珍珠饰品，小费倍率 +5%', roomMountSlot: 'counter_right', effects: { unlockCharm: 'pearl', unlockCraft: 'charm_3d', tipBonusPct: 5 } },
  { id: 'item_charm_bow',    name: '丝绒蝴蝶结饰品盒', category: 'charm', categoryLabel: '立体饰品', unlockLevel: 1, price: 180, description: '甜系少女最爱，立体饰品单小费 +8%', roomMountSlot: 'counter_right', effects: { unlockCharm: 'bow', unlockCraft: 'charm_3d', tipBonusPct: 8 } },
  { id: 'item_charm_y2k',    name: 'Y2K 满钻银链套盒', category: 'charm', categoryLabel: '立体饰品', unlockLevel: 3, price: 360, description: '解锁水钻与银链饰品，Kiki 博主高价单必备', roomMountSlot: 'counter_right', effects: { unlockCharm: 'rhinestone', orderPriceBonusPct: 14, tipBonusPct: 8 } },
  { id: 'item_charm_crown',  name: '香槟金迷你皇冠盒', category: 'charm', categoryLabel: '立体饰品', unlockLevel: 4, price: 520, description: '新娘高定专属饰品，S 级小费额外 +12%', roomMountSlot: 'counter_right', effects: { unlockCharm: 'crown', tipBonusPct: 12 } },

  // 三、工坊设备
  { id: 'item_uv_dual',      name: '双核珍珠 UV 固化灯', category: 'equipment', categoryLabel: '工坊设备', unlockLevel: 2, price: 340, description: '固化速度翻倍，并附带 +5 分亮泽加分', roomMountSlot: 'counter_center_left', effects: { uvCureScoreBonus: 5 } },
  { id: 'item_velvet_pillow',name: '奶油丝绒美甲手枕',   category: 'equipment', categoryLabel: '工坊设备', unlockLevel: 3, price: 390, description: '提升手部舒适度，全客群小费 +8%', roomMountSlot: 'counter_center_left', effects: { tipBonusPct: 8 } },
  { id: 'item_dust_collector',name: '静音花瓣吸尘器',    category: 'equipment', categoryLabel: '工坊设备', unlockLevel: 4, price: 580, description: '保持台面洁净，全客单价 +12%', roomMountSlot: 'counter_left', effects: { orderPriceBonusPct: 12 } },
  { id: 'item_led_ring',     name: '柔光美甲补光灯',     category: 'equipment', categoryLabel: '工坊设备', unlockLevel: 5, price: 760, description: '成品拍照质感飙升，小费 +10%、亮泽评分 +3', roomMountSlot: 'window_top', effects: { tipBonusPct: 10, uvCureScoreBonus: 3 } },

  // 四、氛围摆件
  { id: 'item_lisianthus',   name: '粉洋桔梗玻璃花瓶',   category: 'decor', categoryLabel: '氛围摆件', unlockLevel: 1, price: 140, description: '摆在台面左角，点击可飘落花瓣，顾客耐心 +15%', roomMountSlot: 'counter_left', effects: { patienceBonusPct: 15 } },
  { id: 'item_diffuser',     name: '樱花干花香薰瓶',     category: 'decor', categoryLabel: '氛围摆件', unlockLevel: 2, price: 240, description: '白桃樱花淡香安抚等待情绪，顾客耐心 +25%', roomMountSlot: 'counter_right', effects: { patienceBonusPct: 25 } },
  { id: 'item_brass_chime',  name: '手工雕花黄铜风铃',   category: 'decor', categoryLabel: '氛围摆件', unlockLevel: 3, price: 320, description: '推门声更清脆悦耳，每日客流 +1 位', roomMountSlot: 'window_top', effects: { dailyExtraCustomers: 1 } },
  { id: 'item_rose_garland', name: '拱窗蔷薇花环串灯',   category: 'decor', categoryLabel: '氛围摆件', unlockLevel: 4, price: 560, description: '傍晚点亮暖黄星光，全客小费 +10%', roomMountSlot: 'window_top', effects: { tipBonusPct: 10 } },

  // 五、经营道具
  { id: 'item_street_sign',  name: '街角手绘花艺立牌',   category: 'business', categoryLabel: '经营道具', unlockLevel: 2, price: 290, description: '吸引路过女生进店，每日客流 +1 位', roomMountSlot: 'door_side', effects: { dailyExtraCustomers: 1 } },
  { id: 'item_vip_card',     name: '香槟金 VIP 预约卡',  category: 'business', categoryLabel: '经营道具', unlockLevel: 3, price: 480, description: '每日保底迎来 1 位高预算事件客或熟客预约', roomMountSlot: 'counter_right', effects: { guaranteedVipPerDay: true } },
  { id: 'item_color_wheel',  name: '旋转马卡龙色卡盘',   category: 'business', categoryLabel: '经营道具', unlockLevel: 4, price: 420, description: '点单沟通更顺畅，顾客耐心 +20%', roomMountSlot: 'counter_left', effects: { patienceBonusPct: 20 } },
  { id: 'item_window_frame', name: '高定作品橱窗展架',   category: 'business', categoryLabel: '经营道具', unlockLevel: 6, price: 880, description: '展示你的 S 级作品，全客单价 +18%', roomMountSlot: 'door_side', effects: { orderPriceBonusPct: 18 } },
];

// ============================================================================
// 4. 六位核心女性顾客人设与台词档案
// ============================================================================
export const CUSTOMERS: CustomerProfile[] = [
  {
    id: 'cust_xiaotao',
    name: '小桃',
    roleTitle: '甜系大学生',
    unlockLevel: 1,
    baseWeight: 35,
    spriteIndex: 0,
    palette: { hair: '#8D5B4C', outfit: '#F7E7D5', accent: '#F2A2B4', skin: '#FFE7DA' },
    preferredShapes: ['round', 'almond'],
    preferredColors: [
      { label: '樱花粉', hueCenter: 348, hueTolerance: 26, swatchHex: '#F7B7C4' },
      { label: '奶杏蜜桃', hueCenter: 22, hueTolerance: 24, swatchHex: '#F9C9AD' },
    ],
    preferredCrafts: ['base_polish', 'charm_3d'],
    preferredCharms: ['bow', 'pearl'],
    baseBudgetMin: 68,
    baseBudgetMax: 96,
    patienceSeconds: 75,
    scenarios: ['周末和暗恋对象去公园野餐', '明天要跟闺蜜去拍樱花下午茶', '社团文艺汇演上台'],
    dialogues: {
      greeting: '叮铃~ 哇，店里闻起来香香的！今天有空位吗？',
      requestTemplate: '我{scenario}，想做一副{color}的{shape}，{craftHint}，想要甜美显白一点的！',
      gradeS: '天哪这也太仙了吧！！我舍不得把手放下来了，小费必须拉满！',
      gradeA: '好好看呀，温柔又显白，姐妹们肯定会问我在哪家做的！',
      gradeB: '嗯嗯整体挺可爱的，如果细节再精致一点就完美啦~',
      gradeC: '唔……好像和我想象的甜美风有点出入呢，下次再试试吧。',
      decline: '好吧没关系，那我逛完街下次再来找你玩！',
    },
    hiddenBonusHint: '使用同色系果冻感涂刷 + 蝴蝶结饰品额外加分',
    affinityPerks: { regularAt: 3, bestieAt: 7, regularTipBonusPct: 10, bestieTipBonusPct: 18, bestieStoryNote: '成为闺蜜后偶尔提出“你帮我自由发挥吧”高信任度单' },
  },
  {
    id: 'cust_lin',
    name: '林总监',
    roleTitle: '职场干练 OL',
    unlockLevel: 1,
    baseWeight: 28,
    spriteIndex: 1,
    palette: { hair: '#4A3631', outfit: '#FAF6F0', accent: '#B66B7A', skin: '#FDE5D7' },
    preferredShapes: ['squoval', 'round'],
    preferredColors: [
      { label: '干枯玫瑰', hueCenter: 345, hueTolerance: 22, swatchHex: '#C97B8B' },
      { label: '低饱和奶茶', hueCenter: 26, hueTolerance: 20, swatchHex: '#D8B59B' },
    ],
    preferredCrafts: ['french_art', 'pearl_topcoat'],
    preferredCharms: ['pearl'],
    charmCountRule: { max: 2, label: '保持职场克制，饰品不超过 2 颗' },
    baseBudgetMin: 120,
    baseBudgetMax: 185,
    patienceSeconds: 58,
    scenarios: ['明早有年度核心客户提案', '今晚要出席品牌酒会', '准备去上海出差签约'],
    dialogues: {
      greeting: '你好，路过看到你们橱窗很有质感，帮我安排一套气质款。',
      requestTemplate: '我{scenario}，需要一副干练优雅的{color}{shape}，{craftHint}，注意不要太浮夸。',
      gradeS: '利落又有高级感，完全超出预期。以后我的定期保养就固定在你这儿了。',
      gradeA: '配色很耐看，边缘也很工整，我很满意。',
      gradeB: '中规中矩，勉强能应付明天的会议。',
      gradeC: '这套不太适合正式场合，或者细节还没收干净，有点遗憾。',
      decline: '理解，时间紧的话我下次提前预约。',
    },
    hiddenBonusHint: '全手饰品 ≤ 2 颗且边缘整洁度高触发职场高分',
    affinityPerks: { regularAt: 3, bestieAt: 7, regularTipBonusPct: 12, bestieTipBonusPct: 22, bestieStoryNote: '会推荐公司女同事组团来光顾' },
  },
  {
    id: 'cust_qinghe',
    name: '清禾',
    roleTitle: '新中式小姐姐',
    unlockLevel: 2,
    baseWeight: 22,
    spriteIndex: 2,
    palette: { hair: '#5A4640', outfit: '#D8E6DF', accent: '#7CA38E', skin: '#FFEAE0' },
    preferredShapes: ['almond', 'coffin'],
    preferredColors: [
      { label: '青瓷玉绿', hueCenter: 152, hueTolerance: 28, swatchHex: '#9EC4B2' },
      { label: '藕荷淡紫', hueCenter: 285, hueTolerance: 26, swatchHex: '#CBB6D9' },
    ],
    preferredCrafts: ['pearl_topcoat', 'french_art'],
    preferredCharms: ['pearl', 'flower'],
    baseBudgetMin: 155,
    baseBudgetMax: 230,
    patienceSeconds: 68,
    scenarios: ['周末要去园林参加汉服茶会', '约了新中式玉兰外景写真', '要去听一场古琴雅集'],
    dialogues: {
      greeting: '店主安好，窗外的花瓣落进来真雅致，想请你为我画一副清雅指尖。',
      requestTemplate: '我{scenario}，想配一副{color}的{shape}，{craftHint}，温润通透些最好。',
      gradeS: '如玉般温润清透，指尖生花大抵便是如此，实在欢喜！',
      gradeA: '色调雅致，配我的盘扣衫正好合适，多谢店主巧手。',
      gradeB: '意境差了半分，不过日常戴着也还算顺眼。',
      gradeC: '色泽略显滞重了些，未及心中所想的清雅韵味。',
      decline: '无妨，雅事讲究缘分，改日再来讨扰。',
    },
    hiddenBonusHint: '珠光封层 + 珍珠饰品组合可使本单口碑收益翻倍',
    affinityPerks: { regularAt: 3, bestieAt: 7, regularTipBonusPct: 12, bestieTipBonusPct: 20, bestieStoryNote: '每次满意结算额外赠送双倍口碑值' },
  },
  {
    id: 'cust_kiki',
    name: 'Kiki',
    roleTitle: 'Y2K 潮流博主',
    unlockLevel: 3,
    baseWeight: 20,
    spriteIndex: 3,
    palette: { hair: '#E3B8DF', outfit: '#F5D0DE', accent: '#9B72CF', skin: '#FFE8DC' },
    preferredShapes: ['coffin', 'stiletto'],
    preferredColors: [
      { label: '极光粉紫', hueCenter: 305, hueTolerance: 30, swatchHex: '#D896E8' },
      { label: '甜酷冰蓝', hueCenter: 205, hueTolerance: 28, swatchHex: '#9CCBF2' },
    ],
    preferredCrafts: ['cat_eye', 'charm_3d'],
    preferredCharms: ['rhinestone', 'chain', 'bow'],
    charmCountRule: { min: 4, label: '辣妹氛围拉满，饰品至少 4 颗' },
    baseBudgetMin: 210,
    baseBudgetMax: 330,
    patienceSeconds: 52,
    scenarios: ['周末要去音乐节前排蹦迪', '晚上拍一条十万赞探店 Vlog', '参加潮流买手店新品派对'],
    dialogues: {
      greeting: '哈喽宝子！这家店门口也太出片了吧，快给我整一副炸街神甲！',
      requestTemplate: '我{scenario}，必须安排{color}的{shape}，{craftHint}，越闪越辣越好！',
      gradeS: '绝绝子！！我要立刻发指尖社区爆夸你们家，明天等着接爆单吧！',
      gradeA: '哇塞质感拉满，灯光下一照绝美，拍视频肯定超吸睛！',
      gradeB: '还行吧，就是气场稍微收敛了一点，不够闪哦。',
      gradeC: '救命这有点太素了吧，粉丝看了会问我是不是没做完……',
      decline: '行吧，等你进新钻饰了记得艾特我回来打卡！',
    },
    hiddenBonusHint: 'S 级成品必定触发社交打卡，次日额外带来 +2 位客流',
    affinityPerks: { regularAt: 3, bestieAt: 7, regularTipBonusPct: 15, bestieTipBonusPct: 25, bestieStoryNote: 'A 级即可触发探店打卡流量加成' },
  },
  {
    id: 'cust_suwan',
    name: '苏晚',
    roleTitle: '待嫁新娘 · VIP',
    isSpecialEvent: true,
    unlockLevel: 3,
    baseWeight: 8,
    spriteIndex: 2,
    palette: { hair: '#523C35', outfit: '#FFFDF9', accent: '#E5C27A', skin: '#FFECE2' },
    preferredShapes: ['almond', 'coffin'],
    preferredColors: [
      { label: '香槟透白', hueCenter: 38, hueTolerance: 25, swatchHex: '#F4DFB8' },
      { label: '初恋奶白粉', hueCenter: 350, hueTolerance: 22, swatchHex: '#FCE2E8' },
    ],
    preferredCrafts: ['french_art', 'pearl_topcoat', 'charm_3d'],
    preferredCharms: ['pearl', 'crown', 'rhinestone'],
    baseBudgetMin: 420,
    baseBudgetMax: 560,
    patienceSeconds: 70,
    scenarios: ['明天就要步入婚礼殿堂交换戒指'],
    dialogues: {
      greeting: '你好，我慕名预约了新娘高定……明天就是我的婚礼了，好紧张。',
      requestTemplate: '我{scenario}，想定制一副{color}的{shape}，{craftHint}，希望能成为最美的婚甲。',
      gradeS: '戴上婚戒的那一刻一定美哭了……谢谢你帮我圆了梦，这是额外心意！',
      gradeA: '洁白又闪耀，很配我的主纱，非常感谢你。',
      gradeB: '还算得体，但我原本期待更有仪式感一点。',
      gradeC: '天哪……明天就要办仪式了，这效果让我有点焦虑。',
      decline: '啊……那我得赶紧再去问问别家了，祝你生意兴隆。',
    },
    hiddenBonusHint: '完美 UV 固化 + 全工艺达成可收获巨额礼金与口碑',
    affinityPerks: { regularAt: 2, bestieAt: 5, regularTipBonusPct: 15, bestieTipBonusPct: 30, bestieStoryNote: '婚后介绍伴娘团持续光顾' },
  },
  {
    id: 'cust_jiang',
    name: '江小姐',
    roleTitle: '匿名美甲测评师',
    isSpecialEvent: true,
    unlockLevel: 4,
    baseWeight: 6,
    spriteIndex: 1,
    palette: { hair: '#2D2528', outfit: '#E6DCE0', accent: '#8C2842', skin: '#FDE8DE' },
    preferredShapes: ['almond', 'squoval', 'coffin'],
    preferredColors: [
      { label: '复古酒红玫瑰', hueCenter: 342, hueTolerance: 20, swatchHex: '#B64662' },
      { label: '冷雾星灰蓝', hueCenter: 215, hueTolerance: 24, swatchHex: '#94ACC4' },
    ],
    preferredCrafts: ['cat_eye', 'french_art', 'pearl_topcoat'],
    preferredCharms: ['pearl', 'rhinestone'],
    baseBudgetMin: 300,
    baseBudgetMax: 380,
    patienceSeconds: 55,
    scenarios: ['正在秘密暗访全城高分美甲工坊'],
    dialogues: {
      greeting: '（摘下墨镜环视店内）嗯，环境不错。按我的要求做一套吧。',
      requestTemplate: '请按标准制作一副{color}的{shape}，{craftHint}，我会仔细看每一处细节。',
      gradeS: '实话告诉你，我是《指尖风尚》匿名测评师——你们店拿下本季五星推荐！',
      gradeA: '基本功很扎实，工艺还原度高，值得写进推荐榜单。',
      gradeB: '及格线之上，但在工艺衔接上还有进步空间。',
      gradeC: '抱歉，以专业标准来看，这副成品的完成度还不够理想。',
      decline: '不接高难度命题吗？那这次暗访先记一笔保留意见。',
    },
    hiddenBonusHint: '五星通过额外奖励 +40 口碑并引爆次日客流',
    affinityPerks: { regularAt: 2, bestieAt: 4, regularTipBonusPct: 20, bestieTipBonusPct: 30, bestieStoryNote: '定期发布专栏报道为店铺带来长效流量' },
  },
];

export const NAIL_SHAPE_LABELS: Record<NailShape, string> = {
  round: '甜美短圆甲',
  almond: '修长杏仁甲',
  squoval: '优雅方圆甲',
  coffin: '时髦芭蕾甲',
  stiletto: '个性尖形甲',
};

export const CRAFT_LABELS: Record<CraftType, string> = {
  base_polish: '均匀调色涂刷',
  cat_eye: '猫眼流光磁效',
  pearl_topcoat: '珠光微闪封层',
  french_art: '法式手绘彩绘',
  charm_3d: '立体饰品点缀',
  uv_cure: 'UV 照灯固化',
};

export const CHARM_LABELS: Record<CharmTag, string> = {
  pearl: '珍珠',
  bow: '蝴蝶结',
  rhinestone: '闪钻',
  chain: '银链',
  flower: '花瓣',
  crown: '皇冠',
};

```

## 四、文件 2：`src/career/careerEngine.ts`

```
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

```

## 五、文件 3：`src/career/SalonLobby.tsx`

```
// ============================================================================
// 《指尖花语 · 美甲工坊》门窗迎客主场景组件 (SalonLobby.tsx)
// 专为 Google AI Studio Apps (React 18 + TypeScript + Tailwind CSS) 打造，零外部库依赖
// 包含：物理风铃与音效、樱花瓣Canvas粒子、三时段天色、丝滑步态进出场、呼吸眨眼立绘、
//       四维评分结算弹窗、桌面互动彩蛋、五类物品商店与本地自动存档
// ============================================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CHARM_LABELS,
  CRAFT_LABELS,
  CustomerProfile,
  EvaluationReport,
  ExpressionType,
  ItemCategory,
  ManicureResult,
  NAIL_SHAPE_LABELS,
  NailOrder,
  SHOP_ITEMS,
  SHOP_LEVELS,
  TIME_SLOTS,
} from './careerConfig';
import { generateRandomOrder, useCareerStore } from './careerEngine';

type MotionPhase = 'walk_outside' | 'pause_door' | 'enter_shop' | 'idle' | 'celebrate' | 'leave';

export interface SalonLobbyAssets {
  /** 门窗迎客主背景图 URL（可选，不传则使用内置法式花语拱门场景） */
  lobbyBgUrl?: string;
  /** 顾客自定义半身立绘 URL 映射（key 为 customer.id，可选） */
  customerSprites?: Record<string, string>;
}

export interface SalonLobbyProps {
  /** 点击“接单开工”时触发，外部传入此回调切入现有美甲画布 */
  onStartOrder?: (order: NailOrder, customer: CustomerProfile) => void;
  /** 现有美甲画布完工后把 ManicureResult 传回，SalonLobby 自动触发验收评分结算 */
  completedResult?: ManicureResult | null;
  /** 结算弹窗关闭后通知外部清空 completedResult */
  onClearCompletedResult?: () => void;
  /** 点击顶部“自由模式”按钮切回原自由创作模式（可选） */
  onSwitchToFreeMode?: () => void;
  /** 可选：替换为我们生成的 2D 美工资产图片 */
  assets?: SalonLobbyAssets;
}

// ============================================================================
// Web Audio 合成清脆黄铜风铃声（无需外部音频文件）
// ============================================================================
function playWindChimeSound() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [1567.98, 2093.0, 2637.02]; // G6, C7, E7 清脆三和弦
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.065);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + idx * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.065 + 0.95);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.065);
      osc.stop(ctx.currentTime + idx * 0.065 + 1.0);
    });
  } catch {
    // 浏览器未交互前自动静默忽略
  }
}

// ============================================================================
// Hook 1：顾客五阶段丝滑步态、景深缩放与呼吸动画（纯 GPU translate3d）
// ============================================================================
function useSmoothCustomerMotion(phase: MotionPhase, onPhaseComplete?: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);
  const cbRef = useRef(onPhaseComplete);
  cbRef.current = onPhaseComplete;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let rafId = 0;
    const start = performance.now();

    const easeOutBack = (t: number) => {
      const c1 = 1.12;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    };

    const tick = (now: number) => {
      const elapsed = now - start;

      if (phase === 'walk_outside') {
        const dur = 820;
        const p = Math.min(elapsed / dur, 1);
        const eased = 1 - Math.pow(1 - p, 2);
        const x = -180 + 132 * eased;
        const bob = -Math.abs(Math.sin(p * Math.PI * 3)) * 5;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${(bob + 18).toFixed(1)}px, 0) scale(0.68)`;
        el.style.opacity = Math.min(0.35 + p * 0.55, 0.85).toFixed(3);
        el.style.filter = 'blur(0.7px)';
        if (p < 1) rafId = requestAnimationFrame(tick);
        else cbRef.current?.();
      } else if (phase === 'pause_door') {
        const dur = 300;
        const p = Math.min(elapsed / dur, 1);
        const tilt = Math.sin(p * Math.PI) * -1.4;
        el.style.transform = `translate3d(-48px, 18px, 0) scale(0.68) rotate(${tilt.toFixed(2)}deg)`;
        el.style.opacity = '0.88';
        el.style.filter = 'blur(0.5px)';
        if (p < 1) rafId = requestAnimationFrame(tick);
        else cbRef.current?.();
      } else if (phase === 'enter_shop') {
        const dur = 760;
        const p = Math.min(elapsed / dur, 1);
        const eased = easeOutBack(p);
        const x = -48 * (1 - eased);
        const scale = 0.74 + 0.26 * eased;
        const bob = -Math.abs(Math.sin(p * Math.PI * 3)) * 8.5 * (1 - p * 0.55);
        const tilt = Math.sin(p * Math.PI * 3) * 1.15 * (1 - p);
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${bob.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${tilt.toFixed(2)}deg)`;
        el.style.opacity = Math.min(0.65 + p * 0.6, 1).toFixed(3);
        el.style.filter = 'none';
        if (p < 1) rafId = requestAnimationFrame(tick);
        else cbRef.current?.();
      } else if (phase === 'idle') {
        const breath = Math.sin((elapsed / 3400) * Math.PI * 2);
        const scaleY = 1 + breath * 0.011;
        const y = -breath * 1.5;
        el.style.transform = `translate3d(0px, ${y.toFixed(2)}px, 0) scaleY(${scaleY.toFixed(4)})`;
        el.style.opacity = '1';
        el.style.filter = 'none';
        rafId = requestAnimationFrame(tick);
      } else if (phase === 'celebrate') {
        const dur = 620;
        const p = Math.min(elapsed / dur, 1);
        const jump = -Math.abs(Math.sin(p * Math.PI * 2)) * 14 * (1 - p * 0.35);
        const tilt = Math.sin(p * Math.PI * 2) * 2.2;
        el.style.transform = `translate3d(0px, ${jump.toFixed(2)}px, 0) scale(1.03) rotate(${tilt.toFixed(2)}deg)`;
        el.style.opacity = '1';
        if (p < 1) rafId = requestAnimationFrame(tick);
        else cbRef.current?.();
      } else if (phase === 'leave') {
        const dur = 660;
        const p = Math.min(elapsed / dur, 1);
        const eased = p * p * (3 - 2 * p);
        const x = 96 * eased;
        const scale = 1 - 0.24 * eased;
        const bob = -Math.abs(Math.sin(p * Math.PI * 2.5)) * 6;
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${bob.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        el.style.opacity = (1 - eased).toFixed(3);
        if (p < 1) rafId = requestAnimationFrame(tick);
        else cbRef.current?.();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase]);

  return ref;
}

// ============================================================================
// Hook 2：自然随机眨眼（每 2.8s–5.2s 眨一次，20% 概率双击眨眼）
// ============================================================================
function useNaturalBlink(): boolean {
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    let t1 = 0;
    let t2 = 0;
    const schedule = () => {
      const wait = 2800 + Math.random() * 2400;
      t1 = window.setTimeout(() => {
        setIsBlinking(true);
        t2 = window.setTimeout(() => {
          setIsBlinking(false);
          if (Math.random() < 0.2) {
            t1 = window.setTimeout(() => {
              setIsBlinking(true);
              t2 = window.setTimeout(() => {
                setIsBlinking(false);
                schedule();
              }, 110);
            }, 130);
          } else {
            schedule();
          }
        }, 120);
      }, wait);
    };
    schedule();
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return isBlinking;
}

// ============================================================================
// Hook 3：黄铜风铃衰减正弦物理摆动 θ(t) = A * e^(-λt) * cos(ωt)
// ============================================================================
function useWindChimePhysics(triggerCount: number) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (triggerCount === 0 || !ref.current) return;
    const el = ref.current;
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const t = (now - start) / 1000;
      if (t > 2.4) {
        el.style.transform = 'rotate(0deg)';
        return;
      }
      const angle = 15 * Math.exp(-2.1 * t) * Math.cos(12.5 * t);
      el.style.transform = `rotate(${angle.toFixed(2)}deg)`;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [triggerCount]);

  return ref;
}

// ============================================================================
// 子组件：窗外与室内樱花瓣 Canvas 对象池粒子层
// ============================================================================
const SakuraCanvas: React.FC<{ count: number; burstKey: number }> = ({ count, burstKey }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      canvas.width = canvas.offsetWidth || 960;
      canvas.height = canvas.offsetHeight || 540;
    };
    resize();

    interface Petal {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      angle: number;
      spin: number;
      alpha: number;
    }

    const petals: Petal[] = Array.from({ length: count + 4 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: 0.35 + Math.random() * 0.55,
      vy: 0.45 + Math.random() * 0.55,
      size: 4 + Math.random() * 4.5,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.03,
      alpha: 0.45 + Math.random() * 0.4,
    }));

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of petals) {
        p.x += p.vx + Math.sin(p.angle) * 0.25;
        p.y += p.vy;
        p.angle += p.spin;
        if (p.y > canvas.height + 12) {
          p.y = -10;
          p.x = Math.random() * canvas.width;
        }
        if (p.x > canvas.width + 12) p.x = -10;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = `rgba(248, 186, 203, ${p.alpha})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [count, burstKey]);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />;
};

// ============================================================================
// 子组件：顾客半身立绘（支持外部 PNG 贴图 + 内置带眨眼与微表情的矢量立绘兜底）
// ============================================================================
const CustomerPortrait: React.FC<{
  customer: CustomerProfile;
  expression: ExpressionType;
  isBlinking: boolean;
  customSpriteUrl?: string;
}> = ({ customer, expression, isBlinking, customSpriteUrl }) => {
  if (customSpriteUrl) {
    return (
      <div className="relative flex items-end justify-center">
        <img
          src={customSpriteUrl}
          alt={customer.name}
          className="h-[340px] w-auto select-none object-contain drop-shadow-[0_10px_18px_rgba(92,58,68,0.18)]"
          draggable={false}
        />
        {expression === 'delighted' && (
          <span className="pointer-events-none absolute -top-2 right-4 animate-bounce text-2xl">✨</span>
        )}
      </div>
    );
  }

  const { hair, outfit, accent, skin } = customer.palette;
  return (
    <svg viewBox="0 0 240 310" className="h-[320px] w-[240px] select-none drop-shadow-[0_10px_16px_rgba(88,52,64,0.15)]">
      {/* 后发 */}
      <ellipse cx="120" cy="126" rx="68" ry="80" fill={hair} stroke="#5B3F38" strokeWidth="2.5" />
      {/* 颈部与上身穿搭 */}
      <rect x="106" y="160" width="28" height="28" rx="10" fill={skin} />
      <path d="M52,310 C56,222 82,190 120,190 C158,190 184,222 188,310 Z" fill={outfit} stroke="#5B3F38" strokeWidth="2.5" />
      <path d="M98,192 L120,218 L142,192" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="120" cy="222" r="5" fill={accent} />

      {/* 脸庞 */}
      <ellipse cx="120" cy="118" rx="46" ry="50" fill={skin} stroke="#5B3F38" strokeWidth="2.4" />
      {/* 腮红 */}
      <ellipse cx="92" cy="128" rx="9" ry="5" fill="#F5A6B8" opacity="0.45" />
      <ellipse cx="148" cy="128" rx="9" ry="5" fill="#F5A6B8" opacity="0.45" />

      {/* 前刘海 */}
      <path d="M72,108 C76,62 164,62 168,108 C154,90 136,88 120,96 C104,88 86,90 72,108 Z" fill={hair} stroke="#5B3F38" strokeWidth="2.4" />
      {/* 发饰 */}
      <circle cx="82" cy="86" r="5.5" fill={accent} stroke="#FFFFFF" strokeWidth="1.5" />

      {/* 眼睛（支持自动自然眨眼 + 惊喜星眼） */}
      {isBlinking ? (
        <>
          <path d="M90,118 Q100,124 110,118" fill="none" stroke="#5B3F38" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M130,118 Q140,124 150,118" fill="none" stroke="#5B3F38" strokeWidth="2.6" strokeLinecap="round" />
        </>
      ) : expression === 'delighted' ? (
        <>
          <circle cx="100" cy="117" r="7.5" fill="#4A322D" />
          <circle cx="140" cy="117" r="7.5" fill="#4A322D" />
          <circle cx="98" cy="114" r="2.8" fill="#FFFFFF" />
          <circle cx="138" cy="114" r="2.8" fill="#FFFFFF" />
          <circle cx="103" cy="120" r="1.6" fill="#FFE082" />
          <circle cx="143" cy="120" r="1.6" fill="#FFE082" />
        </>
      ) : (
        <>
          <ellipse cx="100" cy="118" rx="6" ry="7.2" fill="#4A322D" />
          <ellipse cx="140" cy="118" rx="6" ry="7.2" fill="#4A322D" />
          <circle cx="98" cy="115" r="2.2" fill="#FFFFFF" />
          <circle cx="138" cy="115" r="2.2" fill="#FFFFFF" />
        </>
      )}

      {/* 眉毛与嘴巴（四档表情差分） */}
      {expression === 'disappointed' ? (
        <>
          <path d="M90,104 L108,107" stroke="#5B3F38" strokeWidth="2" strokeLinecap="round" />
          <path d="M150,104 L132,107" stroke="#5B3F38" strokeWidth="2" strokeLinecap="round" />
          <path d="M111,144 Q120,138 129,144" fill="none" stroke="#9C5663" strokeWidth="2.3" strokeLinecap="round" />
        </>
      ) : expression === 'delighted' ? (
        <path d="M108,138 Q120,152 132,138 Z" fill="#E87A90" stroke="#9C5663" strokeWidth="1.8" />
      ) : (
        <path d="M110,140 Q120,148 130,140" fill="none" stroke="#9C5663" strokeWidth="2.4" strokeLinecap="round" />
      )}
    </svg>
  );
};

// ============================================================================
// 主组件：SalonLobby（门窗迎客养成模式）
// ============================================================================
export const SalonLobby: React.FC<SalonLobbyProps> = ({
  onStartOrder,
  completedResult,
  onClearCompletedResult,
  onSwitchToFreeMode,
  assets,
}) => {
  const {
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
  } = useCareerStore();

  const [activeCustomer, setActiveCustomer] = useState<CustomerProfile | null>(null);
  const [activeOrder, setActiveOrder] = useState<NailOrder | null>(null);
  const [motionPhase, setMotionPhase] = useState<MotionPhase>('walk_outside');
  const [expression, setExpression] = useState<ExpressionType>('expectant');
  const [patienceLeft, setPatienceLeft] = useState<number>(60);
  const [chimeCount, setChimeCount] = useState(0);
  const [petalBurst, setPetalBurst] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // 结算弹窗 & 商店抽屉状态
  const [lastReport, setLastReport] = useState<EvaluationReport | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopTab, setShopTab] = useState<ItemCategory>('consumable');

  const isBlinking = useNaturalBlink();
  const chimeRef = useWindChimePhysics(chimeCount);
  const timeCfg = TIME_SLOTS[timeOfDay];

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 2200);
  }, []);

  // 触发风铃摇摆 + 清脆铃声
  const ringWindChime = useCallback(() => {
    setChimeCount((c) => c + 1);
    setPetalBurst((b) => b + 1);
    playWindChimeSound();
  }, []);

  // 生成下一位推门而入的顾客
  const spawnNextCustomer = useCallback(() => {
    if (isDayComplete) {
      setActiveCustomer(null);
      setActiveOrder(null);
      return;
    }
    const forceVip = itemEffects.guaranteedVipPerDay && state.servedToday === 0;
    const { customer, order } = generateRandomOrder(state, forceVip);
    setActiveCustomer(customer);
    setActiveOrder(order);
    setExpression('expectant');
    setPatienceLeft(order.patienceSeconds);
    setMotionPhase('walk_outside');
  }, [isDayComplete, itemEffects.guaranteedVipPerDay, state]);

  // 开店时自动迎来第一位客人
  useEffect(() => {
    if (!activeOrder && !isDayComplete && !lastReport) {
      const timer = window.setTimeout(spawnNextCustomer, 420);
      return () => clearTimeout(timer);
    }
  }, [activeOrder, isDayComplete, lastReport, spawnNextCustomer]);

  // 顾客动线状态机自动衔接
  const handleMotionPhaseComplete = useCallback(() => {
    if (motionPhase === 'walk_outside') {
      setMotionPhase('pause_door');
    } else if (motionPhase === 'pause_door') {
      ringWindChime();
      setMotionPhase('enter_shop');
    } else if (motionPhase === 'enter_shop') {
      setMotionPhase('idle');
    } else if (motionPhase === 'celebrate') {
      setMotionPhase('idle');
    } else if (motionPhase === 'leave') {
      setActiveCustomer(null);
      setActiveOrder(null);
    }
  }, [motionPhase, ringWindChime]);

  const customerMotionRef = useSmoothCustomerMotion(motionPhase, handleMotionPhaseComplete);

  // 门窗等待阶段温和倒计时（接单后由外部画布暂停；弹窗打开时暂停）
  useEffect(() => {
    if (motionPhase !== 'idle' || !activeOrder || lastReport || shopOpen) return;
    const id = window.setInterval(() => {
      setPatienceLeft((prev) => {
        if (prev <= 1) {
          showToast(`${activeOrder.customerName}等得有点久，先去隔壁逛逛啦`);
          declineOrder();
          setExpression('disappointed');
          setMotionPhase('leave');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [motionPhase, activeOrder, lastReport, shopOpen, declineOrder, showToast]);

  // 监听外部美甲画布回传的 completedResult 并自动评分结算
  useEffect(() => {
    if (!completedResult || !activeOrder) return;
    if (completedResult.orderId !== activeOrder.orderId) return;
    const report = settleOrder(activeOrder, completedResult);
    setExpression(report.expression);
    setLastReport(report);
    if (report.grade === 'S' || report.grade === 'A') {
      setMotionPhase('celebrate');
      setPetalBurst((b) => b + 1);
    }
  }, [completedResult, activeOrder, settleOrder]);

  // 关闭结算弹窗并送客
  const handleCloseReport = () => {
    setLastReport(null);
    onClearCompletedResult?.();
    setMotionPhase('leave');
  };

  // 点击接单开工
  const handleAcceptOrder = () => {
    if (!activeOrder || !activeCustomer) return;
    if (onStartOrder) {
      onStartOrder(activeOrder, activeCustomer);
    } else {
      // 未接外部美甲画布时的内置一键体验模拟（方便在 AI Studio 直接预览完整流程）
      const mockResult: ManicureResult = {
        orderId: activeOrder.orderId,
        fingerShapes: Array(5).fill(activeOrder.targetShape),
        primaryHue: activeOrder.targetColor.hueCenter + (Math.random() * 14 - 7),
        primarySaturation: 55,
        coverageRatio: 0.94,
        usedCrafts: [...activeOrder.requiredCrafts],
        placedCharms: activeOrder.requiredCharmTag ? [activeOrder.requiredCharmTag, activeOrder.requiredCharmTag] : ['pearl'],
        isUvCured: true,
      };
      const report = settleOrder(activeOrder, mockResult);
      setExpression(report.expression);
      setLastReport(report);
      if (report.grade === 'S' || report.grade === 'A') setMotionPhase('celebrate');
    }
  };

  const handleDecline = () => {
    if (!activeOrder) return;
    setExpression('disappointed');
    declineOrder();
    showToast(`已礼貌婉拒，口碑 -2`);
    setMotionPhase('leave');
  };

  // 桌面彩蛋：点击花瓶掉花瓣并安抚耐心
  const handleFlowerVaseClick = () => {
    setPetalBurst((b) => b + 1);
    if (activeOrder && motionPhase === 'idle') {
      setPatienceLeft((p) => Math.min(activeOrder.patienceSeconds, p + 6));
      showToast('花香飘散，顾客耐心 +6 秒');
    } else {
      showToast('洋桔梗飘落了几片樱色花瓣');
    }
  };

  const expProgressPct = useMemo(() => {
    if (levelConfig.expToNext <= 0) return 100;
    return Math.min(100, Math.round((state.exp / levelConfig.expToNext) * 100));
  }, [state.exp, levelConfig.expToNext]);

  const patiencePct = activeOrder ? Math.round((patienceLeft / activeOrder.patienceSeconds) * 100) : 100;
  const filteredShopItems = SHOP_ITEMS.filter((i) => i.category === shopTab);

  return (
    <div className="relative mx-auto flex h-[640px] w-full max-w-[1040px] flex-col overflow-hidden rounded-3xl border border-[#EADCE0] bg-[#FFF9F4] font-sans text-[#3A2B30] shadow-xl select-none">
      {/* ================= LAYER 1: 窗外三时段天色与樱花粒子 ================= */}
      <div
        className="absolute inset-0 transition-all duration-[1800ms]"
        style={{ background: timeCfg.skyGradient }}
      />

      {/* 可选：外部上传的 2D 门窗迎客背景图 */}
      {assets?.lobbyBgUrl ? (
        <img
          src={assets.lobbyBgUrl}
          alt="美甲工坊门窗背景"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        /* 内置法式拱形落地门窗背景兜底（零图片也可直接运行） */
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative flex h-[78%] w-[86%] items-end justify-between rounded-t-[180px] border-[10px] border-[#F6ECE4] bg-white/25 px-10 shadow-inner">
            <div className="h-[88%] w-[26%] rounded-t-full border-4 border-[#F6ECE4] bg-white/20" />
            <div className="h-[92%] w-[36%] rounded-t-full border-4 border-[#F6ECE4] bg-white/15" />
            <div className="h-[88%] w-[26%] rounded-t-full border-4 border-[#F6ECE4] bg-white/20" />
          </div>
        </div>
      )}

      {/* 时段氛围滤镜 + 傍晚串灯 */}
      <div
        className="pointer-events-none absolute inset-0 transition-colors duration-[1800ms]"
        style={{ backgroundColor: timeCfg.ambientOverlay }}
      />
      {timeCfg.warmLightsOn && (
        <div className="pointer-events-none absolute left-0 right-0 top-14 flex justify-around px-16 opacity-90">
          {Array.from({ length: 10 }).map((_, i) => (
            <span
              key={i}
              className="h-3 w-3 animate-pulse rounded-full bg-[#FFE29A] shadow-[0_0_16px_6px_rgba(255,214,122,0.75)]"
            />
          ))}
        </div>
      )}

      <SakuraCanvas count={timeCfg.petalCount} burstKey={petalBurst} />

      {/* ================= LAYER 2: 门顶物理黄铜风铃（可点击彩蛋） ================= */}
      <div className="absolute left-1/2 top-16 z-20 -translate-x-28">
        <div
          ref={chimeRef}
          onClick={ringWindChime}
          title="点击轻摇黄铜风铃"
          style={{ transformOrigin: 'top center' }}
          className="cursor-pointer transition-opacity hover:opacity-90"
        >
          <div className="mx-auto h-6 w-0.5 bg-[#B38B59]" />
          <div className="mx-auto flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#A67C46] bg-gradient-to-b from-[#F5D996] to-[#D4A75A] shadow-sm">
            <span className="text-[10px]">🔔</span>
          </div>
          <div className="mx-auto mt-0.5 h-6 w-2 rounded-b-sm bg-[#F8E2C2] shadow-sm" />
        </div>
      </div>

      {/* ================= TOP HUD: 经营资源与等级进度栏 ================= */}
      <header className="relative z-30 flex items-center justify-between gap-3 bg-white/80 px-5 py-3 backdrop-blur-md border-b border-[#EFE3E7]">
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-[#FBE8EE] px-3 py-1 text-xs font-semibold text-[#8C2842]">
            第 {state.day} 天 · {timeCfg.label}
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2 text-sm font-bold text-[#2F2126]">
              <span>Lv.{state.shopLevel} {levelConfig.title}</span>
              <span className="text-xs font-normal text-[#7B6870]">
                客流 {Math.min(state.servedToday + (activeOrder ? 1 : 0), totalCustomersToday)}/{totalCustomersToday}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-[#EFE4E8]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#D9778A] to-[#F2A6B8] transition-all duration-500"
                style={{ width: `${expProgressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 text-sm font-semibold">
          <div className="flex items-center gap-1.5 rounded-full bg-[#FFF6E5] px-3.5 py-1.5 text-[#9A631A] border border-[#F2DFBA]">
            <span>🌸</span>
            <span>{state.gold}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-[#FFF0F4] px-3.5 py-1.5 text-[#A03351] border border-[#F4D3DC]">
            <span>💗</span>
            <span>{state.reputation}</span>
          </div>
          <button
            onClick={() => setShopOpen(true)}
            className="rounded-full bg-[#8C2842] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#731F35]"
          >
            进货与装潢
          </button>
          {onSwitchToFreeMode && (
            <button
              onClick={onSwitchToFreeMode}
              className="rounded-full border border-[#DFCED4] bg-white px-3.5 py-1.5 text-xs font-medium text-[#5A484F] transition hover:bg-[#FAF2F5]"
            >
              自由模式
            </button>
          )}
        </div>
      </header>

      {/* ================= LAYER 3: 丝滑步态顾客立绘区 ================= */}
      <div className="relative z-10 flex flex-1 items-end justify-center pb-[112px]">
        {activeCustomer && (
          <div
            ref={customerMotionRef}
            style={{ transformOrigin: 'bottom center', willChange: 'transform, opacity' }}
            className="relative flex flex-col items-center"
          >
            <CustomerPortrait
              customer={activeCustomer}
              expression={expression}
              isBlinking={isBlinking}
              customSpriteUrl={assets?.customerSprites?.[activeCustomer.id]}
            />
          </div>
        )}
      </div>

      {/* ================= LAYER 4: 前景大理石接待台（压住顾客腰部边缘 + 桌面互动彩蛋） ================= */}
      <div className="relative z-20 h-[126px] w-full border-t-4 border-[#EFE5DE] bg-gradient-to-b from-[#FFFDFB] via-[#F7EFEA] to-[#EADBD2] px-6 shadow-[0_-8px_24px_rgba(88,58,64,0.08)]">
        <div className="flex h-full items-center justify-between">
          {/* 桌面左侧互动摆件 */}
          <div className="flex items-end gap-3">
            <button
              onClick={handleFlowerVaseClick}
              title="点击洋桔梗花瓶飘落花瓣安抚耐心"
              className="group flex flex-col items-center rounded-2xl bg-white/75 px-3 py-2 text-xs shadow-sm transition hover:-translate-y-1"
            >
              <span className="text-2xl transition group-hover:scale-110">💐</span>
              <span className="mt-0.5 text-[11px] text-[#7D666E]">洋桔梗</span>
            </button>
            <div className="flex flex-col items-center rounded-2xl bg-white/75 px-3 py-2 text-xs shadow-sm">
              <span className="text-2xl">{state.ownedItemIds.includes('item_uv_dual') ? '💎' : '🔦'}</span>
              <span className="mt-0.5 text-[11px] text-[#7D666E]">
                {state.ownedItemIds.includes('item_uv_dual') ? '双核UV灯' : '基础UV灯'}
              </span>
            </div>
          </div>

          {/* 桌面中央：顾客需求便签与操作按钮 */}
          {activeOrder && activeCustomer && motionPhase === 'idle' && !lastReport && (
            <div className="mx-4 flex max-w-[540px] flex-1 flex-col rounded-2xl border border-[#F0DCE3] bg-white/95 px-4 py-2.5 shadow-md backdrop-blur">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#2F2126]">{activeOrder.customerName}</span>
                  <span className="rounded-full bg-[#FBEAF0] px-2 py-0.5 text-[11px] font-medium text-[#8C2842]">
                    {activeOrder.customerRole}
                  </span>
                  <span className="text-xs font-semibold text-[#A4681C]">预算约 🌸{activeOrder.basePrice}</span>
                </div>
                {/* 花瓣耐心条 */}
                <div className="flex items-center gap-1.5 text-[11px] text-[#7A666E]">
                  <span>耐心</span>
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#F2E4E9]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${patiencePct}%`,
                        backgroundColor: patiencePct > 35 ? '#6EA387' : '#D9637A',
                      }}
                    />
                  </div>
                </div>
              </div>

              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#4C3C42]">
                “{activeOrder.requestText}”
              </p>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded-md bg-[#FAF2F5] px-2 py-0.5 font-medium text-[#7B3046]">
                    甲型：{NAIL_SHAPE_LABELS[activeOrder.targetShape]}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#FAF2F5] px-2 py-0.5 font-medium text-[#7B3046]">
                    <i
                      className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: activeOrder.targetColor.swatchHex }}
                    />
                    {activeOrder.targetColor.label}
                  </span>
                  {activeOrder.requiredCrafts
                    .filter((c) => c !== 'base_polish')
                    .map((c) => (
                      <span key={c} className="rounded-md bg-[#EFF6F2] px-2 py-0.5 font-medium text-[#2E5B43]">
                        {CRAFT_LABELS[c]}
                      </span>
                    ))}
                  {activeOrder.requiredCharmTag && (
                    <span className="rounded-md bg-[#FFF5E6] px-2 py-0.5 font-medium text-[#8F5A14]">
                      饰品：{CHARM_LABELS[activeOrder.requiredCharmTag]}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleDecline}
                    className="rounded-full border border-[#E4D4DA] px-3 py-1 text-xs font-medium text-[#6C5960] transition hover:bg-[#FAF2F5]"
                  >
                    礼貌婉拒
                  </button>
                  <button
                    onClick={handleAcceptOrder}
                    className="rounded-full bg-gradient-to-r from-[#C95B74] to-[#E07A90] px-4 py-1 text-xs font-bold text-white shadow-sm transition hover:brightness-105"
                  >
                    接单开工
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 桌面右侧互动摆件 */}
          <div className="flex items-end gap-3">
            {state.ownedItemIds.includes('item_diffuser') && (
              <button
                onClick={() => showToast('白桃樱花香薰正在持续安抚店内客人的情绪')}
                className="flex flex-col items-center rounded-2xl bg-white/75 px-3 py-2 text-xs shadow-sm transition hover:-translate-y-1"
              >
                <span className="text-2xl">🕯️</span>
                <span className="mt-0.5 text-[11px] text-[#7D666E]">香薰瓶</span>
              </button>
            )}
            {state.ownedItemIds.includes('item_vip_card') && (
              <div className="flex flex-col items-center rounded-2xl bg-[#FFF7E6] px-3 py-2 text-xs border border-[#F1DCB2] shadow-sm">
                <span className="text-2xl">💳</span>
                <span className="mt-0.5 text-[11px] text-[#8F5A14]">VIP预约</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 轻提示 Toast */}
      {toastMsg && (
        <div className="pointer-events-none absolute left-1/2 top-20 z-40 -translate-x-1/2 rounded-full bg-[#2F2126]/85 px-4 py-1.5 text-xs font-medium text-white shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* ================= 结算弹窗：四维评分与 S/A/B/C 印章 ================= */}
      {lastReport && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#23171B]/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-[440px] rounded-3xl border border-[#F2DFE6] bg-[#FFFDFB] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#2F2126]">美甲验收结算</h3>
                <p className="text-xs text-[#7D6870]">四维工艺综合评分：{lastReport.breakdown.totalScore} / 100</p>
              </div>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FBE7EE] text-3xl font-black text-[#8C2842] shadow-inner">
                {lastReport.grade}
              </div>
            </div>

            <p className="mt-3 rounded-xl bg-[#FAF3F6] px-3.5 py-2.5 text-xs leading-relaxed text-[#4C3A41]">
              “{lastReport.feedbackText}”
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[#FFF8F5] px-3 py-2">甲型匹配：<strong>{lastReport.breakdown.shapeScore}/20</strong></div>
              <div className="rounded-xl bg-[#FFF8F5] px-3 py-2">色系覆盖：<strong>{lastReport.breakdown.colorScore}/30</strong></div>
              <div className="rounded-xl bg-[#FFF8F5] px-3 py-2">工艺饰品：<strong>{lastReport.breakdown.craftCharmScore}/35</strong></div>
              <div className="rounded-xl bg-[#FFF8F5] px-3 py-2">UV 固化：<strong>{lastReport.breakdown.uvCureScore}/15</strong></div>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl bg-[#FFF5E6] px-4 py-2.5 text-xs font-semibold text-[#8C5613]">
              <span>收入：🌸 +{lastReport.totalGold}（含小费 {lastReport.tipPay}）</span>
              <span>经验 +{lastReport.expGained} · 口碑 {lastReport.reputationDelta >= 0 ? `+${lastReport.reputationDelta}` : lastReport.reputationDelta}</span>
            </div>

            {lastReport.triggeredSocialPost && (
              <div className="mt-2 rounded-xl bg-[#EEF7F2] px-3.5 py-2 text-xs font-medium text-[#2A5940]">
                ✨ 顾客已拍照发「指尖社区」打卡！明日将额外带来 +{lastReport.nextDayExtraCustomers} 位新客。
              </div>
            )}

            {lastReport.tipsForImprovement.length > 0 && (
              <div className="mt-2 text-[11px] text-[#8A6D76]">
                可优化点：{lastReport.tipsForImprovement.join('；')}
              </div>
            )}

            <button
              onClick={handleCloseReport}
              className="mt-5 w-full rounded-full bg-[#8C2842] py-2.5 text-sm font-bold text-white transition hover:bg-[#731F35]"
            >
              收下费用，迎接下一位客人
            </button>
          </div>
        </div>
      )}

      {/* ================= 日终打烊盘账面板 ================= */}
      {isDayComplete && !lastReport && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#23171B]/35 p-4 backdrop-blur-xs">
          <div className="w-full max-w-[420px] rounded-3xl border border-[#F0DDE4] bg-[#FFFDFB] p-6 text-center shadow-2xl">
            <h3 className="text-xl font-bold text-[#2F2126]">第 {state.day} 天打烊盘账</h3>
            <p className="mt-1 text-xs text-[#7D6870]">今日晚霞温柔，辛苦啦店长！</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-2xl bg-[#FFF6E8] p-3">
                <div className="text-[#8F5A14]">今日营收</div>
                <div className="mt-1 text-base font-bold text-[#8F5A14]">🌸 {state.todayStats.goldEarned}</div>
              </div>
              <div className="rounded-2xl bg-[#FAF1F5] p-3">
                <div className="text-[#8C2842]">获得经验</div>
                <div className="mt-1 text-base font-bold text-[#8C2842]">+{state.todayStats.expEarned}</div>
              </div>
              <div className="rounded-2xl bg-[#EFF7F2] p-3">
                <div className="text-[#2C5B42]">S 级好评</div>
                <div className="mt-1 text-base font-bold text-[#2C5B42]">{state.todayStats.sCount} 单</div>
              </div>
            </div>
            {state.nextDayBonusCustomers > 0 && (
              <p className="mt-3 text-xs font-medium text-[#2C5B42]">
                明日已预约社交打卡额外客流 +{state.nextDayBonusCustomers} 位
              </p>
            )}
            <div className="mt-5 flex gap-3">
              <button
                onClick={() => setShopOpen(true)}
                className="flex-1 rounded-full border border-[#DFCED4] py-2.5 text-xs font-semibold text-[#5A484F] hover:bg-[#FAF2F5]"
              >
                去进货装潢
              </button>
              <button
                onClick={startNextDay}
                className="flex-1 rounded-full bg-[#8C2842] py-2.5 text-xs font-bold text-white hover:bg-[#731F35]"
              >
                开启第 {state.day + 1} 天
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 商店抽屉：五大类物品进货 ================= */}
      {shopOpen && (
        <div className="absolute inset-0 z-50 flex justify-end bg-[#23171B]/35 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-[440px] flex-col bg-[#FFFDFB] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFE3E7] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#2F2126]">花语进货与装潢清单</h3>
                <p className="text-xs text-[#7D6870]">当前持有：🌸 {state.gold} 金币 · 店铺 Lv.{state.shopLevel}</p>
              </div>
              <button
                onClick={() => setShopOpen(false)}
                className="rounded-full bg-[#FAF1F5] px-3 py-1 text-xs font-semibold text-[#8C2842]"
              >
                关闭
              </button>
            </div>

            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  ['consumable', '耗材'],
                  ['charm', '饰品'],
                  ['equipment', '设备'],
                  ['decor', '摆件'],
                  ['business', '经营'],
                ] as [ItemCategory, string][]
              ).map(([cat, label]) => (
                <button
                  key={cat}
                  onClick={() => setShopTab(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    shopTab === cat ? 'bg-[#8C2842] text-white' : 'bg-[#FAF2F5] text-[#6D5760]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {filteredShopItems.map((item) => {
                const owned = state.ownedItemIds.includes(item.id);
                const locked = state.shopLevel < item.unlockLevel;
                const affordable = state.gold >= item.price;

                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#EFE3E7] bg-white p-3"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#2F2126]">{item.name}</span>
                        {locked && (
                          <span className="rounded bg-[#F4ECEF] px-1.5 py-0.5 text-[10px] text-[#7D6870]">
                            Lv.{item.unlockLevel} 解锁
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#6E5C63]">{item.description}</p>
                    </div>
                    <button
                      disabled={owned || locked || !affordable}
                      onClick={() => {
                        if (buyItem(item)) showToast(`已购入「${item.name}」并摆入工坊！`);
                      }}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        owned
                          ? 'bg-[#EEF6F1] text-[#2F5E45]'
                          : locked || !affordable
                            ? 'bg-[#F3ECEF] text-[#A29298]'
                            : 'bg-[#C95B74] text-white hover:bg-[#AD4860]'
                      }`}
                    >
                      {owned ? '已拥有' : `🌸 ${item.price}`}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 border-t border-[#EFE3E7] pt-3 text-[11px] text-[#7D6870]">
              下一级装潢预告：
              {state.shopLevel < SHOP_LEVELS.length
                ? `Lv.${state.shopLevel + 1} ${SHOP_LEVELS[state.shopLevel].title} — ${SHOP_LEVELS[state.shopLevel].decorHighlight}`
                : '已达顶奢指尖花房满级！'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalonLobby;

```