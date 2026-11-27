import {
  BaseCharmType,
  BraceletId,
  CharmType,
  ColorCollectionId,
  FestivalEventConfig,
  FinishType,
  HandPose,
  MeteorologicalSeason,
  NailShape,
  PolishColor,
  PolishOverlayType,
  RingStyleId,
  SalonOrder,
  SeasonalCharmType,
  SeasonalDropResult,
  SeasonalStickerCollection,
  SeasonalStickerItem,
  SeasonalStickerPack,
  SeasonId,
  SkinTone,
} from './types';

import titleBackdropUrl from '../assets/images/salon_title_backdrop_1795493098301.jpg';
import tableSurfaceUrl from '../assets/images/salon_table_surface_1795493116093.jpg';
import avatarSakuraUrl from '../assets/images/guest_avatar_sakura_1795493101139.jpg';
import avatarVelvetUrl from '../assets/images/guest_avatar_velvet_1795493100293.jpg';
import handPoseOpenUrl from '../assets/images/art_hand_open_1795576273786.jpg';
import handPoseFistUrl from '../assets/images/art_hand_fist_1795576276374.jpg';
import handPoseHeartUrl from '../assets/images/art_hand_heart_v2_1795576306634.jpg';

export const ASSETS = {
  titleBackdrop: titleBackdropUrl,
  tableSurface: tableSurfaceUrl,
  avatarSakura: avatarSakuraUrl,
  avatarVelvet: avatarVelvetUrl,
  handPoseOpen: handPoseOpenUrl,
  handPoseFist: handPoseFistUrl,
  handPoseHeart: handPoseHeartUrl,
} as const;

const preloadedImageCache = new Map<string, HTMLImageElement>();

export function getPreloadedImage(url: string): HTMLImageElement {
  const existing = preloadedImageCache.get(url);
  if (existing) return existing;
  const img = new Image();
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.src = url;
  preloadedImageCache.set(url, img);
  return img;
}

export function preloadSalonAssets(): void {
  if (typeof window === 'undefined') return;
  const urls = [
    ASSETS.handPoseOpen,
    ASSETS.handPoseFist,
    ASSETS.handPoseHeart,
    ASSETS.tableSurface,
    ASSETS.avatarSakura,
    ASSETS.avatarVelvet,
  ];
  for (const url of urls) {
    getPreloadedImage(url);
  }
}

export const HAND_POSES: {
  id: HandPose;
  name: string;
  subtitle: string;
  requiresYoga?: boolean;
  isDynamicArtPose?: boolean;
}[] = [
  { id: 'open', name: '摊开', subtitle: '玉竹舒展' },
  { id: 'fist', name: '握拳', subtitle: '珠玉轻握' },
  { id: 'heart', name: '比心', subtitle: '指尖比心' },
  {
    id: 'lotus',
    name: '兰花轻舒',
    subtitle: '指尖瑜伽解锁 · 柔美律动艺术姿',
    requiresYoga: true,
    isDynamicArtPose: true,
  },
  {
    id: 'swan',
    name: '天鹅漫舞',
    subtitle: '指尖瑜伽解锁 · 优雅轻舞艺术姿',
    requiresYoga: true,
    isDynamicArtPose: true,
  },
];

export const POLISH_OVERLAY_TEXTURES: {
  id: PolishOverlayType;
  name: string;
  shortDesc: string;
  previewStyle: string;
}[] = [
  {
    id: 'none',
    name: '纯净底色',
    shortDesc: '无叠层',
    previewStyle: 'linear-gradient(135deg, #FBF6F2 0%, #EFE4DC 100%)',
  },
  {
    id: 'crackle',
    name: '裂纹漆',
    shortDesc: '细釉冰裂',
    previewStyle:
      'repeating-linear-gradient(38deg, rgba(112,72,68,0.22) 0px, rgba(112,72,68,0.22) 1px, transparent 1px, transparent 5px), linear-gradient(135deg, #F7E9E4 0%, #E7CEC6 100%)',
  },
  {
    id: 'quicksand',
    name: '流沙颗粒',
    shortDesc: '鎏金细沙',
    previewStyle:
      'radial-gradient(circle at 28% 30%, rgba(255,248,220,0.95) 0 1.4px, transparent 1.8px), radial-gradient(circle at 70% 62%, rgba(235,196,120,0.92) 0 1.3px, transparent 1.7px), linear-gradient(135deg, #F5E5C8 0%, #DFBC87 100%)',
  },
  {
    id: 'aurora-holo',
    name: '极光镭射粉',
    shortDesc: '虹彩极光',
    previewStyle:
      'linear-gradient(125deg, #F8C9E2 0%, #D4F3F7 44%, #D9CEFF 76%, #FFE3B8 100%)',
  },
];

export const FINGER_YOGA_STEPS: {
  step: number;
  title: string;
  cue: string;
}[] = [
  { step: 0, title: '拇指柔展', cue: '点击高亮引导点 · 轻展大拇指指尖与虎口' },
  { step: 1, title: '食指轻提', cue: '点击食指指尖光环 · 顺向延展食指线条' },
  { step: 2, title: '中指修长', cue: '点击中指指尖光环 · 舒展中轴拉长手型' },
  { step: 3, title: '无名小指舒活', cue: '点击无名指与小指间光环 · 唤醒指尖柔韧度' },
  { step: 4, title: '掌心归元定格', cue: '轻点手背中心光环 · 完成指尖瑜伽，解锁动态艺术姿' },
];

export const BRACELET_CATALOG: { id: BraceletId; name: string; desc: string }[] = [
  { id: 'none', name: '无手链', desc: '素腕轻盈' },
  { id: 'akoya-pearl', name: '珍珠双链', desc: 'Akoya 柔光' },
  { id: 'jade-bangle', name: '冰种玉镯', desc: '羊脂温润' },
  { id: 'rose-clover', name: '四叶金链', desc: '玫瑰金母贝' },
  { id: 'diamond-tennis', name: '满天星链', desc: '铂金排钻' },
];

export const RING_CATALOG: { id: RingStyleId; name: string; desc: string }[] = [
  { id: 'none', name: '摘下', desc: '无戒指' },
  { id: 'solitaire', name: '单钻星芒', desc: '18K 玫瑰金' },
  { id: 'pearl-crown', name: '珍珠蕾丝', desc: '柔润南洋珠' },
  { id: 'ruby-bow', name: '红宝丝带', desc: '甜雅蝴蝶结' },
  { id: 'jade-gold', name: '金镶冰玉', desc: '古典温润' },
  { id: 'eternity', name: '满钻排戒', desc: '璀璨细圈' },
];

export const FINGER_NAMES = ['大拇指', '食指', '中指', '无名指', '小拇指'] as const;

export const SKIN_TONES: SkinTone[] = [
  {
    id: 'porcelain',
    name: '冷白瓷',
    base: '#F7DFD2',
    highlight: '#FFF0E8',
    shadow: '#E2BBA7',
    deepShadow: '#C79B86',
    crease: '#CCA28E',
    nailBed: '#F5C9C4',
  },
  {
    id: 'ivory',
    name: '奶油象牙',
    base: '#F2CFB9',
    highlight: '#FCE4D4',
    shadow: '#D7A88C',
    deepShadow: '#B9876C',
    crease: '#C19075',
    nailBed: '#EEBEB7',
  },
  {
    id: 'warm',
    name: '暖杏自然',
    base: '#E3B697',
    highlight: '#F3CBB0',
    shadow: '#C28E6C',
    deepShadow: '#9F6D4E',
    crease: '#A97657',
    nailBed: '#E0A89D',
  },
  {
    id: 'honey',
    name: '焦糖蜜肤',
    base: '#C68F6B',
    highlight: '#DAA583',
    shadow: '#9F6A49',
    deepShadow: '#7E4E32',
    crease: '#89583B',
    nailBed: '#C88E83',
  },
];

export const NAIL_SHAPES: { id: NailShape; name: string; desc: string }[] = [
  { id: 'almond', name: '杏仁甲', desc: '纤长显瘦' },
  { id: 'coffin', name: '芭蕾甲', desc: '优雅梯形' },
  { id: 'squoval', name: '方圆甲', desc: '日常百搭' },
  { id: 'round', name: '短圆甲', desc: '甜美减龄' },
  { id: 'stiletto', name: '尖杏甲', desc: '华丽气场' },
];

export const FINISH_TYPES: { id: FinishType; name: string; desc: string }[] = [
  { id: 'gloss', name: '冰透水光', desc: '镜面清透光泽' },
  { id: 'pearl', name: '细腻珠光', desc: '柔润人鱼偏光' },
  { id: 'cateye', name: '梦幻猫眼', desc: '灵动晶石磁光' },
  { id: 'matte', name: '丝绒磨砂', desc: '微粒柔雾质感' },
  { id: 'crackle', name: '复古裂纹', desc: '冰裂釉面肌理' },
  { id: 'dewdrop', name: '立体水滴', desc: '晶莹凝露折射' },
];

export const COLOR_COLLECTIONS: { id: ColorCollectionId; name: string }[] = [
  { id: 'blush', name: '温柔裸粉' },
  { id: 'berry', name: '复古浆果' },
  { id: 'macaron', name: '甜系马卡龙' },
  { id: 'aurora', name: '极光夜色' },
];

export const POLISH_COLORS: PolishColor[] = [
  // 温柔裸粉 (Blush & Nudes)
  { id: 'sakura-milk', name: '初春樱雪', hex: '#F6C7D2', collection: 'blush', opacity: 0.88 },
  { id: 'peach-jelly', name: '蜜桃冰茶', hex: '#F3A8A8', collection: 'blush', opacity: 0.86 },
  { id: 'rose-quartz', name: '蔷薇玉露', hex: '#E48A9E', collection: 'blush', opacity: 0.92 },
  { id: 'milk-ivory', name: '月光奶白', hex: '#FAF3EA', collection: 'blush', opacity: 0.9 },
  { id: 'oat-beige', name: '燕麦奶茶', hex: '#DFC5B4', collection: 'blush', opacity: 0.94 },
  { id: 'champagne-nude', name: '香槟玫瑰', hex: '#E6B4A6', collection: 'blush', opacity: 0.9 },

  // 复古浆果 (Berry & Amber)
  { id: 'cherry-velvet', name: '车厘子丝绒', hex: '#9E1F3A', collection: 'berry', opacity: 0.96 },
  { id: 'hawthorn-red', name: '微醺山楂', hex: '#C63D55', collection: 'berry', opacity: 0.94 },
  { id: 'fig-jam', name: '无花果酱', hex: '#A94D67', collection: 'berry', opacity: 0.93 },
  { id: 'caramel-amber', name: '焦糖琥珀', hex: '#B86538', collection: 'berry', opacity: 0.88 },
  { id: 'cocoa-latte', name: '榛果拿铁', hex: '#7D4E3D', collection: 'berry', opacity: 0.95 },
  { id: 'burgundy-wine', name: '勃艮第红酒', hex: '#631A2C', collection: 'berry', opacity: 0.97 },

  // 甜系马卡龙 (Macaron Pastels)
  { id: 'lavender-mist', name: '香芋奶霜', hex: '#CDB8E8', collection: 'macaron', opacity: 0.92 },
  { id: 'sea-salt-blue', name: '海盐苏打', hex: '#A8D4EC', collection: 'macaron', opacity: 0.9 },
  { id: 'matcha-cream', name: '宇治抹茶', hex: '#B7D3B0', collection: 'macaron', opacity: 0.92 },
  { id: 'butter-lemon', name: '鹅黄奶油', hex: '#F7E09E', collection: 'macaron', opacity: 0.92 },
  { id: 'coral-sorbet', name: '西柚雪葩', hex: '#F5937A', collection: 'macaron', opacity: 0.92 },
  { id: 'mint-macaron', name: '薄荷冰沙', hex: '#9FD9CE', collection: 'macaron', opacity: 0.9 },

  // 极光夜色 (Aurora & Luxe)
  { id: 'starry-plum', name: '星河黛紫', hex: '#5D457A', collection: 'aurora', opacity: 0.95 },
  { id: 'midnight-navy', name: '午夜蓝丝绒', hex: '#283A63', collection: 'aurora', opacity: 0.96 },
  { id: 'emerald-jade', name: '祖母绿晶石', hex: '#246B5A', collection: 'aurora', opacity: 0.94 },
  { id: 'obsidian-noir', name: '黑曜石', hex: '#252126', collection: 'aurora', opacity: 0.98 },
  { id: 'rose-gold', name: '流沙玫瑰金', hex: '#D89B8B', collection: 'aurora', opacity: 0.94 },
  { id: 'silver-frost', name: '银河月银', hex: '#CBD2DD', collection: 'aurora', opacity: 0.9 },
];

export const GLITTER_COLORS: { id: string; name: string; colors: string[] }[] = [
  { id: 'champagne', name: '香槟碎钻', colors: ['#FFF6DF', '#F3D08E', '#E3B469', '#FFFFFF'] },
  { id: 'rose-aurora', name: '粉樱极光', colors: ['#FFD8E7', '#F5A5C4', '#FFF5F9', '#E0B9FF'] },
  { id: 'diamond', name: '冰钻星河', colors: ['#FFFFFF', '#DCEEFF', '#E8DFFF', '#B8E5FF'] },
  { id: 'gold-leaf', name: '复古鎏金', colors: ['#F9DF8B', '#D9A441', '#FFF0B8', '#C68B2C'] },
];

export const CHARM_CATALOG: { id: BaseCharmType; name: string }[] = [
  { id: 'pearl', name: '淡水珍珠' },
  { id: 'bow', name: '丝带蝴蝶结' },
  { id: 'crystal', name: '切面水钻' },
  { id: 'sakura', name: '小樱花' },
  { id: 'goldfoil', name: '鎏金金箔' },
  { id: 'heart', name: '糖霜爱心' },
  { id: 'star', name: '星芒' },
  { id: 'moon', name: '弯月' },
  { id: 'daisy', name: '小雏菊' },
];

export const SEASONAL_STICKER_PACKS: SeasonalStickerPack[] = [
  {
    id: 'sakura-season',
    name: '樱花季限定包',
    shortName: '樱花季',
    dateRangeLabel: '3月 - 5月',
    subtitle: '春日漫樱 · 落英轻舞',
    accentHex: '#C7496C',
    softBgHex: '#FDF1F5',
    borderHex: '#ECC3D0',
    stickers: [
      {
        id: 'sakura-petal',
        name: '飘落樱瓣',
        seasonId: 'sakura-season',
        rarity: 'limited',
        rarityLabel: '限定',
        desc: '半透绯粉双瓣樱花，点缀金蕊微光',
      },
      {
        id: 'sakura-branch',
        name: '金丝樱枝',
        seasonId: 'sakura-season',
        rarity: 'heirloom',
        rarityLabel: '典藏',
        desc: '18K 玫瑰金细枝绽放初春双樱',
      },
      {
        id: 'sakura-fan',
        name: '和风樱扇',
        seasonId: 'sakura-season',
        rarity: 'rare',
        rarityLabel: '珍稀',
        desc: '描金贝母小折扇，雅致春日典藏',
      },
    ],
  },
  {
    id: 'summer-breeze',
    name: '盛夏星海包',
    shortName: '盛夏星海',
    dateRangeLabel: '6月 - 8月',
    subtitle: '蔚蓝假日 · 贝壳珠光',
    accentHex: '#2E7FA3',
    softBgHex: '#EEF8FC',
    borderHex: '#BDDCEB',
    stickers: [
      {
        id: 'summer-shell',
        name: '人鱼贝壳',
        seasonId: 'summer-breeze',
        rarity: 'limited',
        rarityLabel: '限定',
        desc: '虹彩珠光海扇贝，嵌一颗迷你淡水珠',
      },
      {
        id: 'summer-starfish',
        name: '鎏金海星',
        seasonId: 'summer-breeze',
        rarity: 'heirloom',
        rarityLabel: '典藏',
        desc: '香槟金细砂海星，中央镶嵌水钻',
      },
      {
        id: 'summer-wave',
        name: '海盐浪花',
        seasonId: 'summer-breeze',
        rarity: 'rare',
        rarityLabel: '珍稀',
        desc: '流光冰蓝卷浪，缀以白珠浪沫',
      },
    ],
  },
  {
    id: 'autumn-maple',
    name: '金秋枫韵包',
    shortName: '金秋枫韵',
    dateRangeLabel: '9月 - 11月20日',
    subtitle: '琥珀暖阳 · 桂月红枫',
    accentHex: '#B95B2E',
    softBgHex: '#FDF4EC',
    borderHex: '#E8C9B2',
    stickers: [
      {
        id: 'autumn-maple',
        name: '红叶枫韵',
        seasonId: 'autumn-maple',
        rarity: 'limited',
        rarityLabel: '限定',
        desc: '醉红渐变枫叶，勾勒细金叶脉',
      },
      {
        id: 'autumn-ginkgo',
        name: '金箔银杏',
        seasonId: 'autumn-maple',
        rarity: 'heirloom',
        rarityLabel: '典藏',
        desc: '暖金折扇银杏叶，自带轻奢光泽',
      },
      {
        id: 'autumn-lantern',
        name: '桂月宫灯',
        seasonId: 'autumn-maple',
        rarity: 'rare',
        rarityLabel: '珍稀',
        desc: '琥珀暖光迷你花灯，点亮秋夜氛围',
      },
    ],
  },
  {
    id: 'christmas-winter',
    name: '圣诞冬雪包',
    shortName: '圣诞节',
    dateRangeLabel: '11月21日 - 2月',
    subtitle: '冬日颂歌 · 星雪圣诞',
    accentHex: '#A92E45',
    softBgHex: '#FCF1F3',
    borderHex: '#E7BDC5',
    stickers: [
      {
        id: 'xmas-snowflake',
        name: '冰晶雪花',
        seasonId: 'christmas-winter',
        rarity: 'limited',
        rarityLabel: '限定',
        desc: '六瓣冷银冰晶雪花，镶嵌透亮钻芯',
      },
      {
        id: 'xmas-tree',
        name: '星愿圣诞树',
        seasonId: 'christmas-winter',
        rarity: 'heirloom',
        rarityLabel: '典藏',
        desc: '祖母绿描金冷杉，缀满星顶与红珠',
      },
      {
        id: 'xmas-bell',
        name: '圣诞金铃',
        seasonId: 'christmas-winter',
        rarity: 'rare',
        rarityLabel: '珍稀',
        desc: '鎏金双响圣诞铃铛，系以丝绒红结',
      },
    ],
  },
  {
    id: 'festival-limited',
    name: '节日限定系列',
    shortName: '节日限定',
    dateRangeLabel: '四季节庆典藏',
    subtitle: '圣诞雪花贴片 · 万圣幽灵饰品 · 七夕星羽 · 花见樱兔',
    accentHex: '#8E3A64',
    softBgHex: '#FAF0F5',
    borderHex: '#E2BFD1',
    isFestivalSeries: true,
    stickers: [
      {
        id: 'fest-xmas-flake',
        name: '圣诞雪花贴片',
        seasonId: 'festival-limited',
        rarity: 'rare',
        rarityLabel: '节日珍稀',
        desc: '圣诞限定银蓝星芒镂空雪花箔贴，镶嵌冷钻与六颗微珠',
        festivalSeason: 'winter',
        festivalName: '圣诞节',
      },
      {
        id: 'fest-xmas-wreath',
        name: '冬青圣诞花环',
        seasonId: 'festival-limited',
        rarity: 'heirloom',
        rarityLabel: '节日典藏',
        desc: '立体冬青叶环点缀绯红浆果与鎏金丝带蝴蝶结',
        festivalSeason: 'winter',
        festivalName: '圣诞节',
      },
      {
        id: 'fest-halloween-ghost',
        name: '万圣幽灵饰品',
        seasonId: 'festival-limited',
        rarity: 'rare',
        rarityLabel: '节日珍稀',
        desc: '万圣限定奶白釉面俏皮小幽灵，配迷你紫金巫师帽与粉颊',
        festivalSeason: 'autumn',
        festivalName: '万圣节',
      },
      {
        id: 'fest-halloween-pumpkin',
        name: '鎏金南瓜灯',
        seasonId: 'festival-limited',
        rarity: 'heirloom',
        rarityLabel: '节日典藏',
        desc: '琥珀暖橘立体南瓜灯饰品，透出柔金烛火光泽',
        festivalSeason: 'autumn',
        festivalName: '万圣节',
      },
      {
        id: 'fest-qixi-magpie',
        name: '七夕星河鹊羽',
        seasonId: 'festival-limited',
        rarity: 'rare',
        rarityLabel: '节日珍稀',
        desc: '星蓝极光鹊羽与细银弯月交织，点缀碎钻星光',
        festivalSeason: 'summer',
        festivalName: '七夕节',
      },
      {
        id: 'fest-qixi-knot',
        name: '红绳同心结',
        seasonId: 'festival-limited',
        rarity: 'limited',
        rarityLabel: '节日限定',
        desc: '朱红丝绒结艺嵌温润珍珠，寓意仲夏良缘',
        festivalSeason: 'summer',
        festivalName: '七夕节',
      },
      {
        id: 'fest-spring-bunny',
        name: '花见玉兔团子',
        seasonId: 'festival-limited',
        rarity: 'rare',
        rarityLabel: '节日珍稀',
        desc: '樱花祭限定釉面粉兔饰品，耳畔缀以金箔樱瓣',
        festivalSeason: 'spring',
        festivalName: '樱花祭',
      },
      {
        id: 'fest-spring-bell',
        name: '春日祈愿风铃',
        seasonId: 'festival-limited',
        rarity: 'limited',
        rarityLabel: '节日限定',
        desc: '透明玻璃风铃饰品，垂落樱粉和纸祈愿花签',
        festivalSeason: 'spring',
        festivalName: '樱花祭',
      },
    ],
  },
];

export const FESTIVAL_EVENTS: Record<MeteorologicalSeason, FestivalEventConfig> = {
  spring: {
    season: 'spring',
    seasonLabel: '春日',
    festivalName: '樱花祭',
    eventTitle: '春日花见 · 樱花祭限定活动',
    eventPeriodLabel: '春日节气限定开放',
    tagline: '落樱纷飞的午后，换上软萌花见玉兔与琉璃祈愿风铃',
    description:
      '随着春日暖阳降临工坊，节日限定系列「花见玉兔团子」与「春日祈愿风铃」已同步开放掉落，适合搭配樱花粉、白桃冻与柔雾珠光甲面。',
    accentHex: '#C7496C',
    softBgHex: '#FDF2F6',
    borderHex: '#EBC8D4',
    featuredStickerIds: ['fest-spring-bunny', 'fest-spring-bell'],
  },
  summer: {
    season: 'summer',
    seasonLabel: '盛夏',
    festivalName: '七夕节',
    eventTitle: '盛夏星愿 · 七夕限定活动',
    eventPeriodLabel: '盛夏节气限定开放',
    tagline: '星河鹊桥之夜，将极光鹊羽与朱红同心结缀于指尖',
    description:
      '步入盛夏浪漫星夜，节日限定系列「七夕星河鹊羽」与「红绳同心结」开启限时礼遇，搭配极光猫眼或冰蓝法式更具清透层次。',
    accentHex: '#2E6FA3',
    softBgHex: '#EEF6FC',
    borderHex: '#C0D8EC',
    featuredStickerIds: ['fest-qixi-magpie', 'fest-qixi-knot'],
  },
  autumn: {
    season: 'autumn',
    seasonLabel: '金秋',
    festivalName: '万圣节',
    eventTitle: '金秋奇遇 · 万圣幽灵夜限定活动',
    eventPeriodLabel: '金秋节气限定开放',
    tagline: '南瓜烛火与俏皮小幽灵悄然降临美甲台',
    description:
      '已切换至金秋时节，万圣节专属饰品「万圣幽灵饰品」与「鎏金南瓜灯」现已上线！搭配车厘子红、星河黛紫或琥珀焦糖甲油即刻点亮派对氛围。',
    accentHex: '#9C4A22',
    softBgHex: '#FDF4EC',
    borderHex: '#E8C6AB',
    featuredStickerIds: ['fest-halloween-ghost', 'fest-halloween-pumpkin'],
  },
  winter: {
    season: 'winter',
    seasonLabel: '冬日',
    festivalName: '圣诞节',
    eventTitle: '冬日颂歌 · 圣诞雪花季限定活动',
    eventPeriodLabel: '冬日节气限定开放',
    tagline: '冷银雪花贴片与冬青浆果花环点亮年末礼遇',
    description:
      '工坊迎来冬日初雪，圣诞节限定系列「圣诞雪花贴片」与「冬青圣诞花环」同步开放收集，搭配丝绒红、奶白珠光或冷银猫眼质感出众。',
    accentHex: '#A12D44',
    softBgHex: '#FCF1F3',
    borderHex: '#E7BDC6',
    featuredStickerIds: ['fest-xmas-flake', 'fest-xmas-wreath'],
  },
};

export function getFestivalEventForSeason(season: MeteorologicalSeason): FestivalEventConfig {
  return FESTIVAL_EVENTS[season];
}

export const ALL_SEASONAL_STICKERS: SeasonalStickerItem[] = SEASONAL_STICKER_PACKS.flatMap(
  (pack) => pack.stickers
);

const SEASONAL_CHARM_ID_SET = new Set<string>(ALL_SEASONAL_STICKERS.map((s) => s.id));

export function isSeasonalCharm(charm: CharmType): charm is SeasonalCharmType {
  return SEASONAL_CHARM_ID_SET.has(charm);
}

export function getSeasonalStickerById(id: CharmType): SeasonalStickerItem | undefined {
  return ALL_SEASONAL_STICKERS.find((s) => s.id === id);
}

export function getSeasonalPackById(id: SeasonId): SeasonalStickerPack {
  return SEASONAL_STICKER_PACKS.find((p) => p.id === id) || SEASONAL_STICKER_PACKS[0];
}

export function getSeasonalPackForSeason(season: MeteorologicalSeason): SeasonalStickerPack {
  switch (season) {
    case 'spring':
      return getSeasonalPackById('sakura-season');
    case 'summer':
      return getSeasonalPackById('summer-breeze');
    case 'autumn':
      return getSeasonalPackById('autumn-maple');
    case 'winter':
      return getSeasonalPackById('christmas-winter');
  }
}

/**
 * Resolves the active seasonal sticker pack automatically from the current local calendar date:
 * - Mar 1 .. May 31      -> 樱花季限定包 (Sakura Season)
 * - Jun 1 .. Aug 31      -> 盛夏星海包 (Summer Breeze)
 * - Sep 1 .. Nov 20      -> 金秋枫韵包 (Autumn Maple)
 * - Nov 21 .. Feb 28/29  -> 圣诞冬雪包 (Christmas & Winter)
 */
export function getCurrentSeasonalPack(now: Date = new Date()): SeasonalStickerPack {
  const month = now.getMonth() + 1; // 1..12
  const day = now.getDate();
  if (month >= 3 && month <= 5) {
    return getSeasonalPackById('sakura-season');
  }
  if (month >= 6 && month <= 8) {
    return getSeasonalPackById('summer-breeze');
  }
  if (month === 9 || month === 10 || (month === 11 && day <= 20)) {
    return getSeasonalPackById('autumn-maple');
  }
  return getSeasonalPackById('christmas-winter');
}

/**
 * Rolls a weighted random sticker drop from a seasonal pack with gentle collection-friendly
 * bias toward unowned stickers so collecting stays delightful and rewarding.
 */
export function rollSeasonalStickerDrop(
  pack: SeasonalStickerPack,
  collection: SeasonalStickerCollection
): SeasonalDropResult {
  const weights = pack.stickers.map((item) => {
    const baseWeight = item.rarity === 'limited' ? 48 : item.rarity === 'heirloom' ? 34 : 18;
    const owned = collection[item.id] ?? 0;
    // Slightly favor uncollected stickers so completing a seasonal set feels rewarding
    return owned === 0 ? baseWeight * 1.45 : baseWeight;
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * totalWeight;
  let picked = pack.stickers[0];
  for (let i = 0; i < pack.stickers.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      picked = pack.stickers[i];
      break;
    }
  }

  const prevOwned = collection[picked.id] ?? 0;
  return {
    packId: pack.id,
    packName: pack.name,
    sticker: picked,
    isNew: prevOwned === 0,
    totalOwned: prevOwned + 1,
    droppedAt: Date.now(),
  };
}

/**
 * Rolls a featured festival-limited charm for the active meteorological season's festival
 * (e.g., Christmas snowflake foil / wreath in Winter, Halloween ghost / pumpkin in Autumn).
 */
export function rollFestivalEventDrop(
  season: MeteorologicalSeason,
  collection: SeasonalStickerCollection
): SeasonalDropResult {
  const event = FESTIVAL_EVENTS[season];
  const festPack = getSeasonalPackById('festival-limited');
  const pool = festPack.stickers.filter((st) => event.featuredStickerIds.includes(st.id));
  const candidates = pool.length > 0 ? pool : festPack.stickers;

  const weights = candidates.map((item) => {
    const owned = collection[item.id] ?? 0;
    return owned === 0 ? 70 : 30;
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * totalWeight;
  let picked = candidates[0];
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      picked = candidates[i];
      break;
    }
  }

  const prevOwned = collection[picked.id] ?? 0;
  return {
    packId: 'festival-limited',
    packName: `${event.festivalName}限定礼盒`,
    sticker: picked,
    isNew: prevOwned === 0,
    totalOwned: prevOwned + 1,
    droppedAt: Date.now(),
  };
}

export const SALON_ORDERS: SalonOrder[] = [
  {
    id: 'order-sakura-date',
    guestName: '林浅浅',
    occasion: '初春樱花下午茶',
    avatarUrl: ASSETS.avatarSakura,
    dialogue: '今天和朋友去赏樱，想要温柔显白的樱花粉杏仁甲，点缀几朵小樱花或淡水珍珠，最后照灯做出水光感哦～',
    skinTone: 'porcelain',
    targetShape: 'almond',
    targetFinish: 'gloss',
    targetColorIds: ['sakura-milk', 'peach-jelly', 'rose-quartz'],
    targetAccentLabel: '樱花粉系 · 珍珠或樱花饰品',
    requiredCharms: ['sakura', 'pearl', 'heart'],
    minCharmsTotal: 3,
    rewardCoins: 180,
  },
  {
    id: 'order-velvet-gala',
    guestName: '苏晚晴',
    occasion: '法式红毯晚宴',
    avatarUrl: ASSETS.avatarVelvet,
    dialogue: '晚上有一场音乐会，请帮我做精致显气场的车厘子红或红酒色芭蕾甲，搭配丝绒或水光封层，加点水钻或金箔！',
    skinTone: 'ivory',
    targetShape: 'coffin',
    targetFinish: 'gloss',
    targetColorIds: ['cherry-velvet', 'hawthorn-red', 'burgundy-wine', 'fig-jam'],
    targetAccentLabel: '复古浆果红 · 水钻或金箔点缀',
    requiredCharms: ['crystal', 'goldfoil', 'pearl', 'bow'],
    minCharmsTotal: 4,
    rewardCoins: 240,
  },
  {
    id: 'order-pearl-french',
    guestName: '林浅浅',
    occasion: '温柔奶白珠光法式',
    avatarUrl: ASSETS.avatarSakura,
    dialogue: '想换一款日常通勤也超精致的方圆甲！用奶白或燕麦奶茶色打底，加上细腻珠光封层，画一点法式边或贴上蝴蝶结与珍珠。',
    skinTone: 'ivory',
    targetShape: 'squoval',
    targetFinish: 'pearl',
    targetColorIds: ['milk-ivory', 'oat-beige', 'champagne-nude', 'sakura-milk'],
    targetAccentLabel: '奶白奶茶系 · 珠光封层 · 珍珠/蝴蝶结',
    requireFrenchOrArt: true,
    requiredCharms: ['pearl', 'bow', 'daisy'],
    minCharmsTotal: 2,
    rewardCoins: 260,
  },
  {
    id: 'order-aurora-cateye',
    guestName: '苏晚晴',
    occasion: '星河极光派对',
    avatarUrl: ASSETS.avatarVelvet,
    dialogue: '周末想去星空展！帮我做尖杏甲，涂星河黛紫、午夜蓝或香芋色，叠加梦幻猫眼封层和碎钻闪片，再贴点弯月和星芒！',
    skinTone: 'warm',
    targetShape: 'stiletto',
    targetFinish: 'cateye',
    targetColorIds: ['starry-plum', 'midnight-navy', 'lavender-mist', 'sea-salt-blue', 'emerald-jade'],
    targetAccentLabel: '夜色/极光系 · 猫眼封层 · 碎钻与星月',
    requireGlitter: true,
    requiredCharms: ['star', 'moon', 'crystal'],
    minCharmsTotal: 3,
    rewardCoins: 300,
  },
  {
    id: 'order-amber-latte',
    guestName: '林浅浅',
    occasion: '秋日焦糖拿铁漫步',
    avatarUrl: ASSETS.avatarSakura,
    dialogue: '想要温暖显手白的焦糖琥珀或榛果拿铁色短圆甲，做成高级丝绒磨砂质感，再贴上鎏金金箔或小雏菊吧！',
    skinTone: 'honey',
    targetShape: 'round',
    targetFinish: 'matte',
    targetColorIds: ['caramel-amber', 'cocoa-latte', 'oat-beige', 'champagne-nude'],
    targetAccentLabel: '焦糖拿铁系 · 丝绒磨砂 · 金箔或雏菊',
    requiredCharms: ['goldfoil', 'daisy', 'pearl'],
    minCharmsTotal: 3,
    rewardCoins: 340,
  },
];

export function getColorById(id: string): PolishColor {
  return POLISH_COLORS.find((c) => c.id === id) || POLISH_COLORS[0];
}

export function getSkinToneById(id: string): SkinTone {
  return SKIN_TONES.find((s) => s.id === id) || SKIN_TONES[1];
}

export function getShapeLabel(shape: NailShape): string {
  return NAIL_SHAPES.find((s) => s.id === shape)?.name ?? shape;
}

export function getFinishLabel(finish: FinishType): string {
  return FINISH_TYPES.find((f) => f.id === finish)?.name ?? finish;
}

export function getCharmLabel(charm: CharmType): string {
  const base = CHARM_CATALOG.find((c) => c.id === charm);
  if (base) return base.name;
  const seasonal = ALL_SEASONAL_STICKERS.find((s) => s.id === charm);
  return seasonal?.name ?? charm;
}
