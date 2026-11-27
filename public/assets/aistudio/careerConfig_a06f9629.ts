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
