import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AtelierHUD } from './components/AtelierHUD';
import { CareerDayEndModal } from './components/CareerDayEndModal';
import { CareerGalleryModal } from './components/CareerGalleryModal';
import { CareerShopModal } from './components/CareerShopModal';
import { FestivalEventModal } from './components/FestivalEventModal';
import { PauseModal } from './components/PauseModal';
import { SalonLobby } from './components/SalonLobby';
import { SettingsModal } from './components/SettingsModal';
import { SummaryModal } from './components/SummaryModal';
import { TitleScreen } from './components/TitleScreen';
import { BGM_TRACKS, BgmTrackId, salonAudio } from './game/audio';
import {
  applyExpGain,
  computeDailyGuestCount,
  computeLiveCareerChecks,
  evaluateCareerOrder,
  generateCareerOrder,
  loadCareerSave,
  makeInitialCareerSave,
  persistCareerSave,
} from './game/careerEngine';
import {
  AppEntryMode,
  CareerEvaluation,
  CareerOrder,
  CareerPhase,
  CareerSaveState,
  CareerShopItem,
  DaySummaryRecord,
  GalleryEntry,
} from './game/careerTypes';
import {
  BRACELET_CATALOG,
  FINGER_NAMES,
  HAND_POSES,
  POLISH_OVERLAY_TEXTURES,
  RING_CATALOG,
  SALON_ORDERS,
  getColorById,
  getFestivalEventForSeason,
  getSeasonalPackById,
  getSeasonalPackForSeason,
  preloadSalonAssets,
  rollFestivalEventDrop,
  rollSeasonalStickerDrop,
} from './game/catalog';
import { evaluateOrder } from './game/evaluator';
import { SalonCanvas, SalonCanvasHandle } from './game/SalonCanvas';
import {
  BraceletId,
  CharmType,
  ColorLabMoodId,
  CustomSessionSwatch,
  EvaluationBreakdown,
  FestivalEventConfig,
  FinishType,
  GameMode,
  GameState,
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
  SeasonalDropResult,
  SeasonalStickerCollection,
  SeasonId,
  SkinToneId,
  ToolType,
  WeatherKind,
  WeatherRegionId,
} from './game/types';
import { generateMoodPalette, getColorLabMoodById } from './game/colorLab';
import {
  detectDefaultWeatherRegion,
  resolveWeatherEnvironment,
} from './game/weatherSystem';

const SEASONAL_COLLECTION_STORAGE_KEY = 'nail_atelier_seasonal_collection_v1';
const YOGA_POSES_UNLOCKED_STORAGE_KEY = 'nail_atelier_yoga_poses_unlocked_v1';

function loadSeasonalCollection(): SeasonalStickerCollection {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SEASONAL_COLLECTION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as SeasonalStickerCollection) : {};
  } catch {
    return {};
  }
}

function loadYogaPosesUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(YOGA_POSES_UNLOCKED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function makeEmptyHandCare(): HandCareState {
  return {
    creamProgress: 0,
    cuticleOiled: [false, false, false, false, false],
    exfoliatedNails: [false, false, false, false, false],
    brightenedNails: [false, false, false, false, false],
    yogaStep: 0,
    yogaCompleted: false,
    completed: false,
  };
}

function makeInitialSummaries(shape: NailShape = 'almond'): NailSummary[] {
  return [0, 1, 2, 3, 4].map((idx) => ({
    fingerIndex: idx,
    shape,
    finish: 'gloss',
    cured: false,
    coverage: 0,
    dominantHex: null,
    hasFrenchOrArt: false,
    glitterAmount: 0,
    charmCount: 0,
    charmTypes: [],
  }));
}

function makeEmptyDaySummary(day: number): DaySummaryRecord {
  return {
    day,
    servedCount: 0,
    declinedCount: 0,
    sCount: 0,
    aCount: 0,
    baseCoins: 0,
    tipCoins: 0,
    expEarned: 0,
    leveledUpTo: null,
    reputationGained: 0,
    nextDayExtraGuests: 0,
    highlights: [],
  };
}

export default function App() {
  const canvasRef = useRef<SalonCanvasHandle | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [entryMode, setEntryMode] = useState<AppEntryMode>('TITLE');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('ORDERS');
  const [orderIndex, setOrderIndex] = useState(0);
  const [coins, setCoins] = useState(0);

  // Career Mode (门窗迎客养成) state
  const [careerSave, setCareerSave] = useState<CareerSaveState>(
    () => loadCareerSave() ?? makeInitialCareerSave()
  );
  const [hasCareerProgress, setHasCareerProgress] = useState<boolean>(() => {
    const saved = loadCareerSave();
    return Boolean(saved && (saved.totalServed > 0 || saved.day > 1 || saved.shopLevel > 1));
  });
  const [careerPhase, setCareerPhase] = useState<CareerPhase>('LOBBY_GREET');
  const [activeCareerOrder, setActiveCareerOrder] = useState<CareerOrder | null>(null);
  const [careerEvaluation, setCareerEvaluation] = useState<CareerEvaluation | null>(null);
  const [daySummary, setDaySummary] = useState<DaySummaryRecord>(() =>
    makeEmptyDaySummary(careerSave.day)
  );
  const [hadEventGuestToday, setHadEventGuestToday] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [skinToneId, setSkinToneId] = useState<SkinToneId>('porcelain');
  const [handPose, setHandPose] = useState<HandPose>('open');
  const [yogaPosesUnlocked, setYogaPosesUnlocked] = useState<boolean>(() => loadYogaPosesUnlocked());
  const [accessories, setAccessories] = useState<HandAccessories>({
    bracelet: 'akoya-pearl',
    rings: { 3: 'solitaire' },
  });
  const [handCare, setHandCare] = useState<HandCareState>(() => makeEmptyHandCare());
  const [textureIntensity, setTextureIntensity] = useState<number>(0.8);
  const [macroUltra, setMacroUltra] = useState(false);
  const [focusedFinger, setFocusedFinger] = useState<number | null>(null);
  const [summaries, setSummaries] = useState<NailSummary[]>(() => makeInitialSummaries('almond'));

  const [activeTool, setActiveTool] = useState<ToolType>('cream');
  const [activeColorId, setActiveColorId] = useState<string>('sakura-milk');
  const [activePolishOverlay, setActivePolishOverlay] = useState<PolishOverlayType>('none');
  const [customSwatches, setCustomSwatches] = useState<CustomSessionSwatch[]>([]);
  const [customLiveHex, setCustomLiveHex] = useState<string>('#F6C7D2');
  const customSwatchSeqRef = useRef<number>(1);
  const [colorLabMoodId, setColorLabMoodId] = useState<ColorLabMoodId>('spring-awakening');
  const [colorLabVariation, setColorLabVariation] = useState<number>(0);
  const [colorLabLockedHexes, setColorLabLockedHexes] = useState<Partial<Record<number, string>>>(
    {}
  );
  const colorLabPalette = useMemo(
    () => generateMoodPalette(colorLabMoodId, colorLabVariation, colorLabLockedHexes),
    [colorLabMoodId, colorLabVariation, colorLabLockedHexes]
  );
  const [gradientColorAId, setGradientColorAId] = useState<string>('sakura-milk');
  const [gradientLiveHexA, setGradientLiveHexA] = useState<string>('#F6C7D2');
  const [gradientColorBId, setGradientColorBId] = useState<string>('milk-ivory');
  const [gradientLiveHexB, setGradientLiveHexB] = useState<string>('#FAF4EC');
  const [gradientActiveSlot, setGradientActiveSlot] = useState<'a' | 'b'>('a');
  const [gradientStyle, setGradientStyle] = useState<GradientStyle>('linear');
  const [gradientScope, setGradientScope] = useState<GradientScope>('full');
  const [activeGlitterId, setActiveGlitterId] = useState<string>('champagne');
  const [activeCharm, setActiveCharm] = useState<CharmType>('sakura');
  const [brushSize, setBrushSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [airbrushSpread, setAirbrushSpread] = useState<number>(0.62);
  const [airbrushDensity, setAirbrushDensity] = useState<number>(0.52);
  const [airbrushPressureEnabled, setAirbrushPressureEnabled] = useState<boolean>(true);
  const [hardwarePressureDetected, setHardwarePressureDetected] = useState<boolean>(false);
  const [weatherRegionId, setWeatherRegionId] = useState<WeatherRegionId>(() =>
    detectDefaultWeatherRegion()
  );
  const [manualWeather, setManualWeather] = useState<WeatherKind | null>(null);
  const [manualSeason, setManualSeason] = useState<MeteorologicalSeason | null>(null);
  const weatherEnv = useMemo(
    () => resolveWeatherEnvironment(new Date(), weatherRegionId, manualWeather, manualSeason),
    [weatherRegionId, manualWeather, manualSeason]
  );
  const currentSeasonPack = useMemo(
    () => getSeasonalPackForSeason(weatherEnv.season),
    [weatherEnv.season]
  );
  const activeFestivalEvent = useMemo(
    () => getFestivalEventForSeason(weatherEnv.season),
    [weatherEnv.season]
  );
  const [festivalPromptEvent, setFestivalPromptEvent] = useState<FestivalEventConfig | null>(null);
  const [openFestivalAlbumSignal, setOpenFestivalAlbumSignal] = useState(0);
  const initialFestivalPromptShownRef = useRef(false);
  const [seasonalCollection, setSeasonalCollection] = useState<SeasonalStickerCollection>(() =>
    loadSeasonalCollection()
  );
  const [latestSeasonalDrop, setLatestSeasonalDrop] = useState<SeasonalDropResult | null>(null);
  const dropRevealTimerRef = useRef<number | null>(null);

  const [isUvCuring, setIsUvCuring] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [undoCount, setUndoCount] = useState(0);
  const pendingStartToastRef = useRef<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => salonAudio.isMuted());
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>(() => salonAudio.getBgmTrack());
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(() => salonAudio.isBgmEnabled());
  const [bgmVolume, setBgmVolume] = useState<number>(() => salonAudio.getBgmVolume());
  const [evaluation, setEvaluation] = useState<EvaluationBreakdown | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);

  const currentOrder = mode === 'ORDERS' ? SALON_ORDERS[orderIndex] ?? SALON_ORDERS[0] : null;
  const resolveSwatchColor = (colorId: string, liveHex: string) => {
    if (colorId === 'custom-live') {
      const upper = liveHex.toUpperCase();
      return {
        id: 'custom-live',
        name: `自由调色 ${upper}`,
        hex: upper,
        opacity: 0.94,
      };
    }
    const saved = customSwatches.find((s) => s.id === colorId);
    if (saved) {
      return {
        id: saved.id,
        name: saved.name,
        hex: saved.hex,
        opacity: 0.94,
      };
    }
    return getColorById(colorId);
  };
  const activeColor = resolveSwatchColor(activeColorId, customLiveHex);
  const gradientColorA = resolveSwatchColor(gradientColorAId, gradientLiveHexA);
  const gradientColorB = resolveSwatchColor(gradientColorBId, gradientLiveHexB);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    preloadSalonAssets();
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (dropRevealTimerRef.current !== null) {
        window.clearTimeout(dropRevealTimerRef.current);
      }
    };
  }, []);

  const handleOpenSeasonalPack = useCallback(
    (packId: SeasonId) => {
      const pack = getSeasonalPackById(packId);
      const drop = rollSeasonalStickerDrop(pack, seasonalCollection);
      const nextCollection: SeasonalStickerCollection = {
        ...seasonalCollection,
        [drop.sticker.id]: drop.totalOwned,
      };
      setSeasonalCollection(nextCollection);
      try {
        window.localStorage.setItem(SEASONAL_COLLECTION_STORAGE_KEY, JSON.stringify(nextCollection));
      } catch {
        // Ignore storage quota errors
      }
      setLatestSeasonalDrop(drop);
      setActiveTool('charm');
      setActiveCharm(drop.sticker.id);

      if (drop.isNew) {
        salonAudio.playOrderComplete(3);
      } else {
        salonAudio.playCharmPlace();
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(drop.isNew ? [12, 24, 16] : 10);
        } catch {
          // ignore
        }
      }

      if (dropRevealTimerRef.current !== null) {
        window.clearTimeout(dropRevealTimerRef.current);
      }
      dropRevealTimerRef.current = window.setTimeout(() => {
        setLatestSeasonalDrop(null);
        dropRevealTimerRef.current = null;
      }, 3600);

      showToast(
        drop.isNew
          ? `${pack.name}掉落「${drop.sticker.name}」[${drop.sticker.rarityLabel}] · 新收录！已自动装备`
          : `${pack.name}掉落「${drop.sticker.name}」[${drop.sticker.rarityLabel}] · 收藏 ×${drop.totalOwned}`
      );
    },
    [seasonalCollection, showToast]
  );

  const handleOpenFestivalDrop = useCallback(
    (season: MeteorologicalSeason) => {
      const drop = rollFestivalEventDrop(season, seasonalCollection);
      const nextCollection: SeasonalStickerCollection = {
        ...seasonalCollection,
        [drop.sticker.id]: drop.totalOwned,
      };
      setSeasonalCollection(nextCollection);
      try {
        window.localStorage.setItem(SEASONAL_COLLECTION_STORAGE_KEY, JSON.stringify(nextCollection));
      } catch {
        // Ignore storage quota errors
      }
      setLatestSeasonalDrop(drop);
      setActiveTool('charm');
      setActiveCharm(drop.sticker.id);

      if (drop.isNew) {
        salonAudio.playOrderComplete(3);
      } else {
        salonAudio.playCharmPlace();
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(drop.isNew ? [12, 24, 16] : 10);
        } catch {
          // ignore
        }
      }

      if (dropRevealTimerRef.current !== null) {
        window.clearTimeout(dropRevealTimerRef.current);
      }
      dropRevealTimerRef.current = window.setTimeout(() => {
        setLatestSeasonalDrop(null);
        dropRevealTimerRef.current = null;
      }, 4200);

      showToast(
        drop.isNew
          ? `${drop.packName}掉落「${drop.sticker.name}」[${drop.sticker.rarityLabel}] · 新收录！已自动装备`
          : `${drop.packName}掉落「${drop.sticker.name}」[${drop.sticker.rarityLabel}] · 收藏 ×${drop.totalOwned}`
      );
    },
    [seasonalCollection, showToast]
  );

  const isWorkshopVisible =
    entryMode === 'CLASSIC' || (entryMode === 'CAREER' && careerPhase === 'WORKSHOP');

  // Auto-show the current season's festival activity prompt once when entering the workshop
  useEffect(() => {
    if (!isWorkshopVisible || !canvasReady || gameState !== 'PLAYING') return;
    if (initialFestivalPromptShownRef.current) return;
    initialFestivalPromptShownRef.current = true;
    const timer = window.setTimeout(() => {
      setFestivalPromptEvent(getFestivalEventForSeason(weatherEnv.season));
    }, 520);
    return () => window.clearTimeout(timer);
  }, [isWorkshopVisible, canvasReady, gameState, weatherEnv.season]);

  const setupOrderWorkspace = useCallback(
    (nextMode: GameMode, nextOrderIdx: number) => {
      setMode(nextMode);
      setOrderIndex(nextOrderIdx);
      setFocusedFinger(null);
      setEvaluation(null);
      setHandCare(makeEmptyHandCare());
      setActiveTool('cream');
      if (nextMode === 'ORDERS') {
        const ord = SALON_ORDERS[nextOrderIdx] ?? SALON_ORDERS[0];
        const primaryId = ord.targetColorIds[0] || 'sakura-milk';
        const secondaryId = ord.targetColorIds[1] || 'milk-ivory';
        setSkinToneId(ord.skinTone);
        setActiveColorId(primaryId);
        setGradientColorAId(primaryId);
        setGradientLiveHexA(getColorById(primaryId).hex);
        setGradientColorBId(secondaryId);
        setGradientLiveHexB(getColorById(secondaryId).hex);
        setActiveCharm(ord.requiredCharms[0] || 'pearl');
        requestAnimationFrame(() => {
          canvasRef.current?.resetAllNails('almond');
        });
      } else {
        setSkinToneId('porcelain');
        requestAnimationFrame(() => {
          canvasRef.current?.resetAllNails('almond');
        });
      }
    },
    []
  );

  const handleStartClassic = useCallback(
    (selectedMode: GameMode) => {
      salonAudio.playClick(1.08);
      setEntryMode('CLASSIC');
      setCanvasReady(false);
      setGameState('PLAYING');
      setupOrderWorkspace(selectedMode, 0);
      pendingStartToastRef.current =
        selectedMode === 'ORDERS'
          ? '可先完成护手霜、指缘油与甲面亮白三步护理，解锁 +15 额外积分'
          : '欢迎来到自由工坊，先做一套凝脂护手与甲面亮白，或直接绘制你的专属美甲吧';
    },
    [setupOrderWorkspace]
  );

  const spawnDayFirstGuest = useCallback((save: CareerSaveState) => {
    const totalGuests = computeDailyGuestCount(save);
    const firstOrder = generateCareerOrder(save, 0, totalGuests, false);
    setActiveCareerOrder(firstOrder);
    setCareerEvaluation(null);
    setHadEventGuestToday(firstOrder.isEventGuest);
    setDaySummary(makeEmptyDaySummary(save.day));
    setCareerPhase('LOBBY_GREET');
  }, []);

  const handleStartCareer = useCallback(
    (reset = false) => {
      salonAudio.playClick(1.08);
      let nextSave = careerSave;
      if (reset) {
        nextSave = makeInitialCareerSave();
        setCareerSave(nextSave);
        persistCareerSave(nextSave);
        setHasCareerProgress(false);
        showToast('已开启全新沙龙经营存档，欢迎第 1 天开店迎客');
      } else if (!hasCareerProgress) {
        persistCareerSave(nextSave);
      }
      setEntryMode('CAREER');
      setGameState('PLAYING');
      setShopOpen(false);
      setGalleryOpen(false);
      spawnDayFirstGuest(nextSave);
    },
    [careerSave, hasCareerProgress, showToast, spawnDayFirstGuest]
  );

  const handleAcceptCareerOrder = useCallback(() => {
    if (!activeCareerOrder) return;
    salonAudio.playClick(1.1);
    const primaryId = activeCareerOrder.targetColorIds[0] || 'sakura-milk';
    const secondaryId = activeCareerOrder.targetColorIds[1] || 'milk-ivory';
    setSkinToneId(activeCareerOrder.skinTone);
    setActiveColorId(primaryId);
    setGradientColorAId(primaryId);
    setGradientLiveHexA(getColorById(primaryId).hex);
    setGradientColorBId(secondaryId);
    setGradientLiveHexB(getColorById(secondaryId).hex);
    setActiveCharm(activeCareerOrder.requiredCharms[0] || 'pearl');
    setFocusedFinger(null);
    setHandCare(makeEmptyHandCare());
    setActiveTool('cream');
    setSummaries(makeInitialSummaries('almond'));
    setCanvasReady(false);
    setGameState('PLAYING');
    setCareerPhase('WORKSHOP');
    pendingStartToastRef.current = `已入座工作台：完成「${activeCareerOrder.guestName}」的四项美甲心愿后点击呈献验收`;
  }, [activeCareerOrder]);

  const handleDeclineCareerOrder = useCallback(
    (timedOut = false) => {
      if (!activeCareerOrder) return;
      salonAudio.playClick(0.84);
      const nextSave: CareerSaveState = {
        ...careerSave,
        reputation: Math.max(0, careerSave.reputation - 2),
      };
      setCareerSave(nextSave);
      persistCareerSave(nextSave);
      setDaySummary((prev) => ({
        ...prev,
        declinedCount: prev.declinedCount + 1,
      }));
      showToast(
        timedOut
          ? `${activeCareerOrder.guestName}久等离开，沙龙口碑 -2`
          : `已婉拒 ${activeCareerOrder.guestName} 的预约，沙龙口碑 -2`
      );

      const nextIdx = activeCareerOrder.guestIndexInDay + 1;
      if (nextIdx < activeCareerOrder.totalGuestsToday) {
        const nextOrder = generateCareerOrder(
          nextSave,
          nextIdx,
          activeCareerOrder.totalGuestsToday,
          hadEventGuestToday
        );
        setActiveCareerOrder(nextOrder);
        if (nextOrder.isEventGuest) setHadEventGuestToday(true);
        setCareerPhase('LOBBY_GREET');
      } else {
        setCareerPhase('DAY_END');
      }
    },
    [activeCareerOrder, careerSave, hadEventGuestToday, showToast]
  );

  const handleContinueAfterCheckout = useCallback(() => {
    if (!activeCareerOrder) return;
    salonAudio.playClick(1.06);
    const nextIdx = activeCareerOrder.guestIndexInDay + 1;
    if (nextIdx < activeCareerOrder.totalGuestsToday) {
      const nextOrder = generateCareerOrder(
        careerSave,
        nextIdx,
        activeCareerOrder.totalGuestsToday,
        hadEventGuestToday
      );
      setActiveCareerOrder(nextOrder);
      setCareerEvaluation(null);
      if (nextOrder.isEventGuest) setHadEventGuestToday(true);
      setCareerPhase('LOBBY_GREET');
    } else {
      setCareerPhase('DAY_END');
    }
  }, [activeCareerOrder, careerSave, hadEventGuestToday]);

  const handleStartNextDay = useCallback(() => {
    salonAudio.playClick(1.12);
    const nextDaySave: CareerSaveState = {
      ...careerSave,
      day: careerSave.day + 1,
    };
    const totalGuests = computeDailyGuestCount(nextDaySave);
    const consumedSave: CareerSaveState = {
      ...nextDaySave,
      pendingExtraGuestsNextDay: 0,
    };
    setCareerSave(consumedSave);
    persistCareerSave(consumedSave);
    setHasCareerProgress(true);
    const firstOrder = generateCareerOrder(consumedSave, 0, totalGuests, false);
    setActiveCareerOrder(firstOrder);
    setCareerEvaluation(null);
    setHadEventGuestToday(firstOrder.isEventGuest);
    setDaySummary(makeEmptyDaySummary(consumedSave.day));
    setShopOpen(false);
    setCareerPhase('LOBBY_GREET');
    showToast(`第 ${consumedSave.day} 天开门迎客！今日预计接待 ${totalGuests} 位客人`);
  }, [careerSave, showToast]);

  const handleBuyCareerItem = useCallback(
    (item: CareerShopItem) => {
      if (careerSave.shopLevel < item.unlockLevel) {
        salonAudio.playClick(0.78);
        showToast(`需店铺达到 Lv.${item.unlockLevel} 才可解锁「${item.name}」`);
        return;
      }
      if (careerSave.coins < item.price) {
        salonAudio.playClick(0.78);
        showToast(`樱花金币不足，购入「${item.name}」需 ${item.price} 币`);
        return;
      }
      if (careerSave.ownedItemIds.includes(item.id)) return;

      const nextSave: CareerSaveState = {
        ...careerSave,
        coins: careerSave.coins - item.price,
        ownedItemIds: [...careerSave.ownedItemIds, item.id],
      };
      setCareerSave(nextSave);
      persistCareerSave(nextSave);
      setHasCareerProgress(true);
      salonAudio.playCoinChime();
      showToast(`已购入「${item.name}」并摆入工坊 · ${item.effectLabel}`);
    },
    [careerSave, showToast]
  );

  const liveCareerChecks = useMemo(() => {
    if (entryMode !== 'CAREER' || !activeCareerOrder) return [];
    return computeLiveCareerChecks(
      activeCareerOrder,
      summaries,
      careerSave.ownedItemIds.includes('item_french_brush')
    );
  }, [activeCareerOrder, careerSave.ownedItemIds, entryMode, summaries]);

  const handleCanvasReadyChange = useCallback(
    (ready: boolean) => {
      setCanvasReady(ready);
      if (ready && pendingStartToastRef.current) {
        const msg = pendingStartToastRef.current;
        pendingStartToastRef.current = null;
        showToast(msg);
      }
    },
    [showToast]
  );

  const handleRenderShapePreview = useCallback(
    (canvas: HTMLCanvasElement, fingerIndex: number, candidateShape: NailShape) => {
      canvasRef.current?.renderNailShapePreview(canvas, fingerIndex, candidateShape);
    },
    []
  );

  const handleOnboardingPrepareBrush = useCallback(() => {
    setActiveTool((prev) =>
      prev === 'cream' || prev === 'oil' || prev === 'exfoliate' ? 'polish' : prev
    );
  }, []);

  const handleHandCareChange = useCallback(
    (next: HandCareState) => {
      setHandCare((prev) => {
        const prevOiled = prev.cuticleOiled.filter(Boolean).length;
        const nextOiled = next.cuticleOiled.filter(Boolean).length;
        const prevExf = prev.exfoliatedNails.filter(Boolean).length;
        const nextExf = next.exfoliatedNails.filter(Boolean).length;
        const prevBright = prev.brightenedNails.filter(Boolean).length;
        const nextBright = next.brightenedNails.filter(Boolean).length;

        if (!prev.completed && next.completed) {
          salonAudio.playOrderComplete(3);
          showToast('凝脂玉手护理全部完成！甲缘晶莹透亮，结算将获 +15 额外积分与 +60 金币');
        } else if (nextBright > prevBright) {
          salonAudio.playOrderComplete(2);
          showToast(
            nextBright >= 5
              ? 'UV 照灯亮白完成！五指暗沉边缘已焕现晶莹透亮质感'
              : `UV 照灯亮白已激活 ${nextBright}/5 指，指甲边缘焕现透亮光泽`
          );
        } else if (prevExf < 5 && nextExf >= 5 && nextBright < 5) {
          showToast('五指去角质霜涂抹完成，点击「UV 照灯」即可激活甲面透亮效果');
        } else if (prevOiled < 5 && nextOiled >= 5 && nextBright < 5) {
          showToast('五指指缘油已滋润完毕，可继续「3. 甲面亮白」涂抹去角质霜并照灯透亮');
        } else if (prev.creamProgress < 100 && next.creamProgress >= 100) {
          showToast('护手霜已完全吸收，继续「按摩指缘油」「甲面亮白」或「指尖瑜伽」吧');
        } else if (!prev.yogaCompleted && next.yogaCompleted) {
          setYogaPosesUnlocked(true);
          try {
            window.localStorage.setItem(YOGA_POSES_UNLOCKED_STORAGE_KEY, '1');
          } catch {
            // ignore storage errors
          }
          showToast('指尖瑜伽完成！获得护理加成，已解锁「兰花轻舒」「天鹅漫舞」动态艺术照姿态！');
        }
        return next;
      });
    },
    [showToast]
  );

  const handleRestartYoga = useCallback(() => {
    salonAudio.playClick(1.04);
    setFocusedFinger(null);
    setActiveTool('yoga');
    setHandCare((prev) => ({
      ...prev,
      yogaStep: 0,
      yogaCompleted: false,
    }));
    showToast('已重置指尖瑜伽拉伸序列，跟随画布光环依次点击开始练习');
  }, [showToast]);

  const handleSelectPolishOverlay = useCallback(
    (overlay: PolishOverlayType) => {
      salonAudio.playClick(overlay === 'none' ? 0.94 : 1.08);
      setActivePolishOverlay(overlay);
      const meta = POLISH_OVERLAY_TEXTURES.find((t) => t.id === overlay);
      if (meta) {
        showToast(
          overlay === 'none'
            ? '已切换为纯净甲油底色（不叠加额外纹理）'
            : `已选择叠色纹理「${meta.name}」· 轻刷已上色甲面或点击一键叠涂`
        );
      }
    },
    [showToast]
  );

  const handleApplyPolishOverlay = useCallback(
    (applyAll: boolean) => {
      canvasRef.current?.applyPolishOverlay(activePolishOverlay, applyAll);
      const meta = POLISH_OVERLAY_TEXTURES.find((t) => t.id === activePolishOverlay);
      if (activePolishOverlay === 'none') {
        showToast(applyAll ? '已清除全部五指的叠色纹理' : '已清除当前指甲的叠色纹理');
      } else if (meta) {
        showToast(
          applyAll
            ? `已为全部五指叠加「${meta.name}」质感层`
            : `已为当前指甲叠加「${meta.name}」质感层`
        );
      }
    },
    [activePolishOverlay, showToast]
  );

  const handleChangeHandPose = useCallback(
    (nextPose: HandPose) => {
      const meta = HAND_POSES.find((p) => p.id === nextPose);
      if (meta?.requiresYoga && !yogaPosesUnlocked) {
        salonAudio.playClick(0.88);
        setFocusedFinger(null);
        setActiveTool('yoga');
        showToast(`完成「手部护理 → 指尖瑜伽」5 步拉伸，即可解锁「${meta.name}」动态姿态！`);
        return;
      }
      setHandPose(nextPose);
      setFocusedFinger(null);
      salonAudio.playCharmPlace();
      if (meta) {
        showToast(`已切换手势：${meta.name} · ${meta.subtitle}`);
      }
    },
    [showToast, yogaPosesUnlocked]
  );

  const handleChangeBracelet = useCallback(
    (braceletId: BraceletId) => {
      setAccessories((prev) => ({ ...prev, bracelet: braceletId }));
      if (braceletId === 'none') {
        salonAudio.playClick(0.92);
        showToast('已摘下腕间手链');
      } else {
        salonAudio.playCharmPlace();
        const meta = BRACELET_CATALOG.find((b) => b.id === braceletId);
        if (meta) {
          showToast(`已佩戴手链：${meta.name} · ${meta.desc}`);
        }
      }
    },
    [showToast]
  );

  const handleChangeRing = useCallback(
    (fingerIndex: number, style: RingStyleId) => {
      setAccessories((prev) => ({
        ...prev,
        rings: {
          ...prev.rings,
          [fingerIndex]: style,
        },
      }));
      const fingerLabel = FINGER_NAMES[fingerIndex] ?? '';
      if (style === 'none') {
        salonAudio.playClick(0.92);
        showToast(`已摘下${fingerLabel}戒指`);
      } else {
        salonAudio.playCharmPlace();
        const meta = RING_CATALOG.find((r) => r.id === style);
        if (meta) {
          showToast(`${fingerLabel}已佩戴：${meta.name}`);
        }
      }
    },
    [showToast]
  );

  const handleToggleMacroUltra = useCallback(() => {
    setMacroUltra((prev) => {
      const next = !prev;
      salonAudio.playClick(next ? 1.12 : 0.98);
      showToast(next ? '已切换 4.7× 超清微距 · 甲面肌理细节增强' : '已切换 3.2× 精绘视角 · 点击旁指即可顺滑切换');
      return next;
    });
  }, [showToast]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = salonAudio.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleSelectBgmTrack = useCallback(
    (track: BgmTrackId) => {
      salonAudio.setBgmTrack(track);
      setBgmTrack(track);
      setBgmEnabled(true);
      setMuted(false);
      const meta = BGM_TRACKS.find((t) => t.id === track);
      if (meta) {
        showToast(`已切换背景音乐：「${meta.name}」 · ${meta.instrumentsLabel}`);
      }
    },
    [showToast]
  );

  const handleToggleBgm = useCallback(() => {
    const currentlyActive = bgmEnabled && !muted;
    if (currentlyActive) {
      salonAudio.setBgmEnabled(false);
      setBgmEnabled(false);
      showToast('已关闭背景轻音乐');
    } else {
      if (muted) {
        salonAudio.setMuted(false);
        setMuted(false);
      }
      salonAudio.setBgmEnabled(true);
      setBgmEnabled(true);
      const meta = BGM_TRACKS.find((t) => t.id === bgmTrack);
      showToast(meta ? `已开启背景音乐：「${meta.name}」` : '已开启背景轻音乐');
    }
  }, [bgmEnabled, bgmTrack, muted, showToast]);

  const handleChangeBgmVolume = useCallback((volume: number) => {
    salonAudio.setBgmVolume(volume);
    setBgmVolume(volume);
  }, []);

  const handleChangeWeatherRegion = useCallback(
    (regionId: WeatherRegionId) => {
      setWeatherRegionId(regionId);
      setManualWeather(null);
      const resolved = resolveWeatherEnvironment(new Date(), regionId, null, manualSeason);
      salonAudio.playClick(1.04);
      showToast(
        `已定位至${resolved.region.name} · 今日${resolved.seasonLabel}${resolved.weatherLabel} ${resolved.tempC}°C`
      );
    },
    [manualSeason, showToast]
  );

  const handleChangeWeather = useCallback(
    (nextWeather: WeatherKind | null) => {
      setManualWeather(nextWeather);
      const resolved = resolveWeatherEnvironment(
        new Date(),
        weatherRegionId,
        nextWeather,
        manualSeason
      );
      salonAudio.playClick(nextWeather === null ? 0.96 : 1.06);
      showToast(
        nextWeather === null
          ? `已恢复${resolved.region.name}当日气象模拟：${resolved.seasonLabel}${resolved.weatherLabel}`
          : `已切换${resolved.seasonLabel}${resolved.weatherLabel}自然光影滤镜`
      );
    },
    [manualSeason, showToast, weatherRegionId]
  );

  const handleChangeSeason = useCallback(
    (nextSeason: MeteorologicalSeason | null) => {
      const prevSeason = weatherEnv.season;
      setManualSeason(nextSeason);
      const resolved = resolveWeatherEnvironment(
        new Date(),
        weatherRegionId,
        manualWeather,
        nextSeason
      );
      const festEvent = getFestivalEventForSeason(resolved.season);
      if (resolved.season !== prevSeason) {
        salonAudio.playCharmPlace();
        setFestivalPromptEvent(festEvent);
        showToast(`已切换至${resolved.seasonLabel} · ${festEvent.eventTitle}开启`);
      } else if (nextSeason === null) {
        salonAudio.playClick(0.96);
        showToast(`已恢复当前节气：${resolved.seasonLabel}`);
      } else {
        salonAudio.playClick(1.04);
        setFestivalPromptEvent(festEvent);
      }
    },
    [manualWeather, showToast, weatherEnv.season, weatherRegionId]
  );

  const handleSelectColorId = useCallback(
    (id: string) => {
      salonAudio.playDip();
      const saved = customSwatches.find((s) => s.id === id);
      const nextHex = (saved ? saved.hex : getColorById(id).hex).toUpperCase();
      if (activeTool === 'gradient') {
        if (gradientActiveSlot === 'a') {
          setGradientColorAId(id);
          setGradientLiveHexA(nextHex);
        } else {
          setGradientColorBId(id);
          setGradientLiveHexB(nextHex);
        }
        setCustomLiveHex(nextHex);
        return;
      }
      setActiveColorId(id);
      setCustomLiveHex(nextHex);
    },
    [activeTool, customSwatches, gradientActiveSlot]
  );

  const handleChangeCustomLiveColor = useCallback(
    (hex: string) => {
      const upper = hex.toUpperCase();
      setCustomLiveHex(upper);
      if (activeTool === 'gradient') {
        if (gradientActiveSlot === 'a') {
          setGradientColorAId('custom-live');
          setGradientLiveHexA(upper);
        } else {
          setGradientColorBId('custom-live');
          setGradientLiveHexB(upper);
        }
        return;
      }
      setActiveColorId('custom-live');
    },
    [activeTool, gradientActiveSlot]
  );

  const handleSelectGradientSlot = useCallback(
    (slot: 'a' | 'b') => {
      salonAudio.playClick(slot === 'a' ? 1.04 : 1.08);
      setGradientActiveSlot(slot);
      const slotHex = slot === 'a' ? gradientColorA.hex : gradientColorB.hex;
      setCustomLiveHex(slotHex);
    },
    [gradientColorA.hex, gradientColorB.hex]
  );

  const handleSwapGradientColors = useCallback(() => {
    salonAudio.playClick(1.1);
    setGradientColorAId(gradientColorBId);
    setGradientLiveHexA(gradientLiveHexB);
    setGradientColorBId(gradientColorAId);
    setGradientLiveHexB(gradientLiveHexA);
    const nextSlotHex = gradientActiveSlot === 'a' ? gradientColorB.hex : gradientColorA.hex;
    setCustomLiveHex(nextSlotHex);
  }, [
    gradientActiveSlot,
    gradientColorA.hex,
    gradientColorAId,
    gradientColorB.hex,
    gradientColorBId,
    gradientLiveHexA,
    gradientLiveHexB,
  ]);

  const handleSaveCustomSwatch = useCallback(
    (swatch: { r: number; g: number; b: number; hex: string }) => {
      const upperHex = swatch.hex.toUpperCase();
      const existing = customSwatches.find((s) => s.hex.toUpperCase() === upperHex);
      if (existing) {
        salonAudio.playDip();
        if (activeTool === 'gradient') {
          if (gradientActiveSlot === 'a') {
            setGradientColorAId(existing.id);
            setGradientLiveHexA(existing.hex);
          } else {
            setGradientColorBId(existing.id);
            setGradientLiveHexB(existing.hex);
          }
        } else {
          setActiveColorId(existing.id);
        }
        setCustomLiveHex(existing.hex);
        showToast(`色卡「${existing.name}」已在本次会话中，已直接选中`);
        return;
      }
      if (customSwatches.length >= 16) {
        salonAudio.playClick(0.78);
        showToast('本次会话最多保存 16 枚临时色卡，可先移除不需要的色卡');
        return;
      }
      const seq = customSwatchSeqRef.current++;
      const nextSwatch: CustomSessionSwatch = {
        id: `custom-${Date.now()}-${seq}`,
        name: `自调色 ${String(seq).padStart(2, '0')}`,
        hex: upperHex,
        r: swatch.r,
        g: swatch.g,
        b: swatch.b,
      };
      setCustomSwatches((prev) => [...prev, nextSwatch]);
      if (activeTool === 'gradient') {
        if (gradientActiveSlot === 'a') {
          setGradientColorAId(nextSwatch.id);
          setGradientLiveHexA(upperHex);
        } else {
          setGradientColorBId(nextSwatch.id);
          setGradientLiveHexB(upperHex);
        }
      } else {
        setActiveColorId(nextSwatch.id);
      }
      setCustomLiveHex(upperHex);
      salonAudio.playCharmPlace();
      showToast(`已保存临时色卡 ${upperHex}，可随时快速取色`);
    },
    [activeTool, customSwatches, gradientActiveSlot, showToast]
  );

  const handleDeleteCustomSwatch = useCallback(
    (id: string) => {
      salonAudio.playClick(0.92);
      const target = customSwatches.find((s) => s.id === id);
      setCustomSwatches((prev) => prev.filter((s) => s.id !== id));
      if (target) {
        if (activeColorId === id) {
          setCustomLiveHex(target.hex);
          setActiveColorId('custom-live');
        }
        if (gradientColorAId === id) {
          setGradientLiveHexA(target.hex);
          setGradientColorAId('custom-live');
        }
        if (gradientColorBId === id) {
          setGradientLiveHexB(target.hex);
          setGradientColorBId('custom-live');
        }
      }
    },
    [activeColorId, customSwatches, gradientColorAId, gradientColorBId]
  );

  const handleSelectColorLabMood = useCallback(
    (moodId: ColorLabMoodId) => {
      setColorLabMoodId(moodId);
      setColorLabVariation(0);
      setColorLabLockedHexes({});
      const mood = getColorLabMoodById(moodId);
      salonAudio.playClick(1.06);
      showToast(`配色实验室已生成「${mood.name}」五色和谐调色盘`);
    },
    [showToast]
  );

  const handleRemixColorLab = useCallback(() => {
    setColorLabVariation((v) => v + 1);
    salonAudio.playDip();
    showToast(`已为「${colorLabPalette.moodName}」重新演算一组和谐配色`);
  }, [colorLabPalette.moodName, showToast]);

  const handleToggleColorLabLock = useCallback(
    (fingerIndex: number) => {
      const targetSwatch = colorLabPalette.swatches[fingerIndex];
      if (!targetSwatch) return;
      salonAudio.playClick(targetSwatch.locked ? 0.94 : 1.1);
      setColorLabLockedHexes((prev) => {
        const next = { ...prev };
        if (next[fingerIndex]) {
          delete next[fingerIndex];
        } else {
          next[fingerIndex] = targetSwatch.hex;
        }
        return next;
      });
    },
    [colorLabPalette.swatches]
  );

  const handlePickColorLabSwatch = useCallback(
    (hex: string, name: string) => {
      const upper = hex.toUpperCase();
      salonAudio.playDip();
      handleChangeCustomLiveColor(upper);
      showToast(`已蘸取「${name}」(${upper})`);
    },
    [handleChangeCustomLiveColor, showToast]
  );

  const handleApplyColorLabToFiveFingers = useCallback(() => {
    const hexes = colorLabPalette.swatches.map((s) => s.hex);
    canvasRef.current?.applyFiveFingerPalette(
      hexes,
      0.94,
      `${colorLabPalette.moodName}五指配色`
    );
    showToast(`已将「${colorLabPalette.moodName}」五色调色盘同步试色至五指（Ctrl+Z 可撤回）`);
  }, [colorLabPalette, showToast]);

  const handleSaveColorLabPalette = useCallback(() => {
    const existingHexSet = new Set(customSwatches.map((s) => s.hex.toUpperCase()));
    const toAdd: CustomSessionSwatch[] = [];
    for (const sw of colorLabPalette.swatches) {
      const upper = sw.hex.toUpperCase();
      if (existingHexSet.has(upper)) continue;
      existingHexSet.add(upper);
      const seq = customSwatchSeqRef.current++;
      toAdd.push({
        id: `lab-${Date.now()}-${seq}`,
        name: `${colorLabPalette.moodName}·${sw.name}`,
        hex: upper,
        r: sw.r,
        g: sw.g,
        b: sw.b,
      });
    }
    if (toAdd.length === 0) {
      salonAudio.playClick(0.95);
      showToast(`「${colorLabPalette.moodName}」五色已全部保存在本次会话色卡中`);
      return;
    }
    setCustomSwatches((prev) => {
      const merged = [...prev, ...toAdd];
      return merged.length > 16 ? merged.slice(merged.length - 16) : merged;
    });
    salonAudio.playCharmPlace();
    showToast(`已将「${colorLabPalette.moodName}」${toAdd.length} 枚配色存入本次会话色卡`);
  }, [colorLabPalette, customSwatches, showToast]);

  const handleUvCure = useCallback(() => {
    if (isUvCuring) return;
    canvasRef.current?.triggerUvCure();
    const hasPendingBrighten = handCare.exfoliatedNails.some(
      (applied, idx) => applied && !handCare.brightenedNails[idx]
    );
    showToast(
      hasPendingBrighten
        ? 'UV 照灯激活去角质亮白中，暗沉指甲边缘即将焕现透亮光泽...'
        : 'UV 光疗照灯固化中，镜面封层即将定格...'
    );
  }, [handCare.brightenedNails, handCare.exfoliatedNails, isUvCuring, showToast]);

  const handleFinishOrder = useCallback(() => {
    if (!canvasRef.current) return;
    const latestSummaries = canvasRef.current.getSummaries();
    const totalPainted = latestSummaries.reduce((acc, n) => acc + n.coverage, 0);
    if (totalPainted < 25) {
      salonAudio.playClick(0.75);
      showToast('请先为客人涂抹至少几根指甲的甲油再呈献作品哦');
      return;
    }

    if (entryMode === 'CAREER' && activeCareerOrder) {
      const snapshot = canvasRef.current.captureSnapshot();
      const result = evaluateCareerOrder(
        activeCareerOrder,
        latestSummaries,
        careerSave,
        handCare,
        snapshot
      );

      const archId = activeCareerOrder.archetypeId;
      const prevAff = careerSave.customerAffinity[archId];
      const nextHighGrades =
        prevAff.highGrades + (result.grade === 'S' || result.grade === 'A' ? 1 : 0);
      const nextBadges =
        result.unlockedBadge && !careerSave.unlockedBadges.includes(result.unlockedBadge)
          ? [...careerSave.unlockedBadges, result.unlockedBadge]
          : careerSave.unlockedBadges;

      let nextGallery = careerSave.gallery;
      if (result.grade === 'S') {
        const newEntry: GalleryEntry = {
          id: `gal-${Date.now()}`,
          day: careerSave.day,
          guestName: result.revealedCritic ? '林小姐（匿名测评师）' : activeCareerOrder.guestName,
          occasion: activeCareerOrder.occasion,
          grade: result.grade,
          score: result.totalScore,
          snapshotDataUrl: snapshot,
          createdAt: Date.now(),
        };
        nextGallery = [newEntry, ...careerSave.gallery].slice(0, 12);
      }

      const { nextLevel, nextExp, leveledUpTo } = applyExpGain(
        careerSave.shopLevel,
        careerSave.exp,
        result.expGained
      );

      const nextSave: CareerSaveState = {
        ...careerSave,
        shopLevel: nextLevel,
        exp: nextExp,
        coins: careerSave.coins + result.totalCoinsEarned,
        reputation: Math.max(0, careerSave.reputation + result.reputationDelta),
        totalServed: careerSave.totalServed + 1,
        unlockedBadges: nextBadges,
        pendingExtraGuestsNextDay: Math.min(
          4,
          careerSave.pendingExtraGuestsNextDay + result.triggeredNextDayTrafficBoost
        ),
        gallery: nextGallery,
        customerAffinity: {
          ...careerSave.customerAffinity,
          [archId]: {
            visits: prevAff.visits + 1,
            highGrades: nextHighGrades,
            isRegular: prevAff.isRegular || result.promotedToRegular || result.promotedToBestie,
            isBestie: prevAff.isBestie || result.promotedToBestie,
          },
        },
      };

      setCareerSave(nextSave);
      persistCareerSave(nextSave);
      setHasCareerProgress(true);
      setCareerEvaluation(result);

      setDaySummary((prev) => {
        const nextHighlights = [...prev.highlights];
        if (result.promotedToBestie) {
          nextHighlights.push(`${activeCareerOrder.guestName}晋升为沙龙闺蜜熟客！`);
        } else if (result.promotedToRegular) {
          nextHighlights.push(`${activeCareerOrder.guestName}晋升为沙龙常客！`);
        }
        if (result.revealedCritic) {
          nextHighlights.push(`匿名测评师江小姐揭晓身份！口碑爆发 +${result.reputationDelta}`);
        }
        if (result.triggeredNextDayTrafficBoost > 0) {
          nextHighlights.push(`指尖社区探店打卡爆火！明日额外客流 +${result.triggeredNextDayTrafficBoost}`);
        }
        if (result.unlockedBadge) {
          nextHighlights.push(`解锁荣誉勋章：${result.unlockedBadge}`);
        }
        return {
          ...prev,
          servedCount: prev.servedCount + 1,
          sCount: prev.sCount + (result.grade === 'S' ? 1 : 0),
          aCount: prev.aCount + (result.grade === 'A' ? 1 : 0),
          baseCoins: prev.baseCoins + result.baseFeeEarned,
          tipCoins: prev.tipCoins + result.tipEarned,
          expEarned: prev.expEarned + result.expGained,
          leveledUpTo: leveledUpTo ?? prev.leveledUpTo,
          reputationGained: prev.reputationGained + result.reputationDelta,
          nextDayExtraGuests: prev.nextDayExtraGuests + result.triggeredNextDayTrafficBoost,
          highlights: nextHighlights,
        };
      });

      setCareerPhase('LOBBY_CHECKOUT');
      salonAudio.playOrderComplete(result.grade === 'S' ? 3 : result.grade === 'A' ? 2 : 1);
      window.setTimeout(() => salonAudio.playCoinChime(), 260);
      return;
    }

    if (!currentOrder) return;
    const snapshot = canvasRef.current.captureSnapshot();
    const result = evaluateOrder(currentOrder, latestSummaries, snapshot, handCare);
    setEvaluation(result);
    setCoins((prev) => prev + result.coinsEarned);
    setGameState('ROUND_SUMMARY');
    salonAudio.playOrderComplete(result.stars);
  }, [activeCareerOrder, careerSave, currentOrder, entryMode, handCare, showToast]);

  const handleDownloadSnapshot = useCallback(
    (dataUrl?: string) => {
      const url = dataUrl || canvasRef.current?.captureSnapshot();
      if (!url) return;
      const link = document.createElement('a');
      link.href = url;
      link.download = `指尖花语-美甲作品-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      salonAudio.playCharmPlace();
      showToast('美甲高清大片已保存下载');
    },
    [showToast]
  );

  const handleNextOrder = useCallback(() => {
    salonAudio.playClick(1.1);
    const nextIdx = (orderIndex + 1) % SALON_ORDERS.length;
    setGameState('PLAYING');
    setupOrderWorkspace('ORDERS', nextIdx);
    showToast(`欢迎下一位客人：${SALON_ORDERS[nextIdx].guestName}`);
  }, [orderIndex, setupOrderWorkspace, showToast]);

  const handleRetryOrder = useCallback(() => {
    salonAudio.playClick(0.95);
    setGameState('PLAYING');
    setupOrderWorkspace('ORDERS', orderIndex);
    showToast('已重置甲面，重新为客人精致绘制');
  }, [orderIndex, setupOrderWorkspace, showToast]);

  // Global keyboard shortcuts during active canvas workshop play / pause
  const isWorkshopActive =
    entryMode === 'CLASSIC' || (entryMode === 'CAREER' && careerPhase === 'WORKSHOP');

  useEffect(() => {
    if (entryMode === 'TITLE' || !isWorkshopActive) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (gameState === 'PLAYING') {
          salonAudio.playClick(0.9);
          setGameState('PAUSED');
        } else if (gameState === 'PAUSED') {
          salonAudio.playClick(1.05);
          setGameState('PLAYING');
        }
        return;
      }

      if (gameState !== 'PLAYING') return;

      if (e.key >= '1' && e.key <= '5') {
        const idx = Number(e.key) - 1;
        salonAudio.playClick(1.04 + idx * 0.04);
        setFocusedFinger(idx);
      } else if (e.key === '0') {
        salonAudio.playClick(0.95);
        setFocusedFinger(null);
      } else if (e.key === 'ArrowLeft' && focusedFinger !== null) {
        e.preventDefault();
        const nextIdx = (focusedFinger + 4) % 5;
        salonAudio.playClick(1.04 + nextIdx * 0.04);
        setFocusedFinger(nextIdx);
      } else if (e.key === 'ArrowRight' && focusedFinger !== null) {
        e.preventDefault();
        const nextIdx = (focusedFinger + 1) % 5;
        salonAudio.playClick(1.04 + nextIdx * 0.04);
        setFocusedFinger(nextIdx);
      } else if (e.key.toLowerCase() === 'u') {
        handleUvCure();
      } else if (e.key.toLowerCase() === 'p') {
        const availablePoses = HAND_POSES.filter((p) => !p.requiresYoga || yogaPosesUnlocked);
        const idx = availablePoses.findIndex((p) => p.id === handPose);
        const nextPose = availablePoses[(idx + 1) % availablePoses.length].id;
        handleChangeHandPose(nextPose);
      } else if (e.key.toLowerCase() === 'm' && focusedFinger !== null) {
        handleToggleMacroUltra();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    entryMode,
    isWorkshopActive,
    gameState,
    handleUvCure,
    handPose,
    yogaPosesUnlocked,
    handleChangeHandPose,
    focusedFinger,
    handleToggleMacroUltra,
  ]);

  if (entryMode === 'TITLE') {
    return (
      <>
        <TitleScreen
          careerSave={hasCareerProgress ? careerSave : null}
          onStartCareer={handleStartCareer}
          onStartClassic={handleStartClassic}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => {
            salonAudio.playClick(1.04);
            setSettingsOpen(true);
          }}
        />
        {settingsOpen && (
          <SettingsModal
            bgmTrack={bgmTrack}
            bgmEnabled={bgmEnabled}
            bgmVolume={bgmVolume}
            muted={muted}
            onSelectTrack={handleSelectBgmTrack}
            onToggleBgm={handleToggleBgm}
            onChangeBgmVolume={handleChangeBgmVolume}
            onToggleMute={handleToggleMute}
            onClose={() => {
              salonAudio.playClick(0.95);
              setSettingsOpen(false);
            }}
          />
        )}
      </>
    );
  }

  // Career Reception Lobby / Checkout / Day-End Ledger Views
  if (entryMode === 'CAREER' && careerPhase !== 'WORKSHOP') {
    return (
      <main className="relative w-screen h-screen overflow-hidden bg-[#F6EFE8]">
        {activeCareerOrder && (
          <SalonLobby
            save={careerSave}
            phase={careerPhase === 'LOBBY_CHECKOUT' ? 'LOBBY_CHECKOUT' : 'LOBBY_GREET'}
            pausePatience={careerPhase === 'DAY_END' || shopOpen || galleryOpen || settingsOpen}
            order={activeCareerOrder}
            evaluation={careerEvaluation}
            muted={muted}
            onToggleMute={handleToggleMute}
            onAcceptOrder={handleAcceptCareerOrder}
            onDeclineOrder={handleDeclineCareerOrder}
            onContinueAfterCheckout={handleContinueAfterCheckout}
            onOpenShop={() => {
              salonAudio.playClick(1.04);
              setShopOpen(true);
            }}
            onOpenGallery={() => {
              salonAudio.playClick(1.04);
              setGalleryOpen(true);
            }}
            onOpenSettings={() => {
              salonAudio.playClick(1.04);
              setSettingsOpen(true);
            }}
            onSwitchToClassic={() => handleStartClassic('FREE')}
            onReturnTitle={() => {
              salonAudio.playClick(0.92);
              setEntryMode('TITLE');
              setGameState('TITLE_MENU');
            }}
            onNotify={showToast}
          />
        )}

        {careerPhase === 'DAY_END' && (
          <CareerDayEndModal
            save={careerSave}
            summary={daySummary}
            onOpenShop={() => {
              salonAudio.playClick(1.04);
              setShopOpen(true);
            }}
            onStartNextDay={handleStartNextDay}
          />
        )}

        {shopOpen && (
          <CareerShopModal
            save={careerSave}
            onBuyItem={handleBuyCareerItem}
            onClose={() => {
              salonAudio.playClick(0.95);
              setShopOpen(false);
            }}
          />
        )}

        {galleryOpen && (
          <CareerGalleryModal
            save={careerSave}
            onDownload={(url) => handleDownloadSnapshot(url)}
            onClose={() => {
              salonAudio.playClick(0.95);
              setGalleryOpen(false);
            }}
          />
        )}

        {settingsOpen && (
          <SettingsModal
            bgmTrack={bgmTrack}
            bgmEnabled={bgmEnabled}
            bgmVolume={bgmVolume}
            muted={muted}
            onSelectTrack={handleSelectBgmTrack}
            onToggleBgm={handleToggleBgm}
            onChangeBgmVolume={handleChangeBgmVolume}
            onToggleMute={handleToggleMute}
            onClose={() => {
              salonAudio.playClick(0.95);
              setSettingsOpen(false);
            }}
          />
        )}

        {toastText && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] pointer-events-none px-4 py-2 rounded-xl bg-[#2E2220]/92 text-[#FFFDFB] text-xs font-medium shadow-lg whitespace-nowrap">
            {toastText}
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#F5EFE9]">
      {/* Isolated 60fps interactive salon canvas */}
      <SalonCanvas
        ref={canvasRef}
        skinToneId={skinToneId}
        handPose={handPose}
        accessories={accessories}
        handCare={handCare}
        onHandCareChange={handleHandCareChange}
        textureIntensity={textureIntensity}
        weatherEnv={weatherEnv}
        macroUltra={macroUltra}
        activeTool={activeTool}
        activeColorHex={activeColor.hex}
        activeColorOpacity={activeColor.opacity ?? 0.92}
        activePolishOverlay={activePolishOverlay}
        gradientColorStartHex={gradientColorA.hex}
        gradientColorEndHex={gradientColorB.hex}
        gradientStyle={gradientStyle}
        gradientScope={gradientScope}
        activeGlitterId={activeGlitterId}
        activeCharm={activeCharm}
        brushSize={brushSize}
        airbrushSpread={airbrushSpread}
        airbrushDensity={airbrushDensity}
        airbrushPressureEnabled={airbrushPressureEnabled}
        onHardwarePressureDetected={setHardwarePressureDetected}
        focusedFinger={focusedFinger}
        paused={gameState !== 'PLAYING'}
        onFocusFinger={setFocusedFinger}
        onSetMacroUltra={setMacroUltra}
        onGestureFeedback={showToast}
        onUndoStackChange={setUndoCount}
        onSummariesChange={setSummaries}
        onUvStateChange={setIsUvCuring}
        onReadyChange={handleCanvasReadyChange}
        onOnboardingPrepareBrush={handleOnboardingPrepareBrush}
      />

      {/* Low-occlusion perimeter HUD (revealed cleanly once all hand models & textures render) */}
      <div
        className={`transition-opacity duration-300 ease-out ${
          canvasReady ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <AtelierHUD
        mode={entryMode === 'CAREER' ? 'ORDERS' : mode}
        order={entryMode === 'CAREER' ? null : currentOrder}
        orderIndex={orderIndex}
        totalOrders={SALON_ORDERS.length}
        coins={entryMode === 'CAREER' ? careerSave.coins : coins}
        careerOrder={entryMode === 'CAREER' ? activeCareerOrder : null}
        careerChecks={liveCareerChecks}
        careerReputation={careerSave.reputation}
        careerDay={careerSave.day}
        careerShopLevel={careerSave.shopLevel}
        onBackToLobby={
          entryMode === 'CAREER'
            ? () => {
                salonAudio.playClick(0.95);
                setGameState('PLAYING');
                setCareerPhase('LOBBY_GREET');
              }
            : undefined
        }
        skinToneId={skinToneId}
        onChangeSkinTone={(id) => {
          salonAudio.playClick(1.02);
          setSkinToneId(id);
        }}
        handPose={handPose}
        onChangeHandPose={handleChangeHandPose}
        yogaPosesUnlocked={yogaPosesUnlocked}
        onRestartYoga={handleRestartYoga}
        accessories={accessories}
        onChangeBracelet={handleChangeBracelet}
        onChangeRing={handleChangeRing}
        handCare={handCare}
        textureIntensity={textureIntensity}
        onChangeTextureIntensity={setTextureIntensity}
        weatherEnv={weatherEnv}
        onChangeWeatherRegion={handleChangeWeatherRegion}
        onChangeWeather={handleChangeWeather}
        onChangeSeason={handleChangeSeason}
        activeFestivalEvent={activeFestivalEvent}
        onOpenFestivalPrompt={() => {
          salonAudio.playClick(1.04);
          setFestivalPromptEvent(activeFestivalEvent);
        }}
        onOpenFestivalDrop={handleOpenFestivalDrop}
        openFestivalAlbumSignal={openFestivalAlbumSignal}
        macroUltra={macroUltra}
        onToggleMacroUltra={handleToggleMacroUltra}
        focusedFinger={focusedFinger}
        onFocusFinger={(idx) => {
          salonAudio.playClick(idx === null ? 0.95 : 1.05 + idx * 0.03);
          setFocusedFinger(idx);
        }}
        summaries={summaries}
        activeTool={activeTool}
        onSelectTool={(t) => {
          salonAudio.playClick(1.02);
          setActiveTool(t);
          if (t === 'yoga') {
            setFocusedFinger(null);
          }
        }}
        activeColorId={activeColorId}
        activeColorHex={activeColor.hex}
        activeColorName={activeColor.name}
        onSelectColorId={handleSelectColorId}
        activePolishOverlay={activePolishOverlay}
        onSelectPolishOverlay={handleSelectPolishOverlay}
        onApplyPolishOverlay={handleApplyPolishOverlay}
        gradientColorAId={gradientColorAId}
        gradientColorAHex={gradientColorA.hex}
        gradientColorAName={gradientColorA.name}
        gradientColorBId={gradientColorBId}
        gradientColorBHex={gradientColorB.hex}
        gradientColorBName={gradientColorB.name}
        gradientActiveSlot={gradientActiveSlot}
        onSelectGradientSlot={handleSelectGradientSlot}
        onSwapGradientColors={handleSwapGradientColors}
        gradientStyle={gradientStyle}
        onChangeGradientStyle={(st) => {
          salonAudio.playClick(1.04);
          setGradientStyle(st);
        }}
        gradientScope={gradientScope}
        onChangeGradientScope={(sc) => {
          salonAudio.playClick(1.04);
          setGradientScope(sc);
        }}
        customSwatches={customSwatches}
        customLiveHex={customLiveHex}
        onChangeCustomLiveColor={handleChangeCustomLiveColor}
        onSaveCustomSwatch={handleSaveCustomSwatch}
        onDeleteCustomSwatch={handleDeleteCustomSwatch}
        colorLabPalette={colorLabPalette}
        onSelectColorLabMood={handleSelectColorLabMood}
        onRemixColorLab={handleRemixColorLab}
        onToggleColorLabLock={handleToggleColorLabLock}
        onPickColorLabSwatch={handlePickColorLabSwatch}
        onApplyColorLabToFiveFingers={handleApplyColorLabToFiveFingers}
        onSaveColorLabPalette={handleSaveColorLabPalette}
        activeGlitterId={activeGlitterId}
        onSelectGlitterId={(id) => {
          salonAudio.playDip();
          setActiveGlitterId(id);
        }}
        activeCharm={activeCharm}
        onSelectCharm={(ch) => {
          salonAudio.playClick(1.1);
          setActiveCharm(ch);
        }}
        currentSeasonPack={currentSeasonPack}
        seasonalCollection={seasonalCollection}
        latestSeasonalDrop={latestSeasonalDrop}
        onOpenSeasonalPack={handleOpenSeasonalPack}
        brushSize={brushSize}
        onChangeBrushSize={(sz) => {
          salonAudio.playClick(1.0);
          setBrushSize(sz);
        }}
        airbrushSpread={airbrushSpread}
        onChangeAirbrushSpread={setAirbrushSpread}
        airbrushDensity={airbrushDensity}
        onChangeAirbrushDensity={setAirbrushDensity}
        airbrushPressureEnabled={airbrushPressureEnabled}
        onToggleAirbrushPressure={() => {
          setAirbrushPressureEnabled((prev) => {
            const next = !prev;
            salonAudio.playClick(next ? 1.08 : 0.94);
            showToast(
              next
                ? '已开启喷笔压感适配：支持触控笔按压力度实时调控薄雾浓淡'
                : '已关闭喷笔压感适配：保持均匀恒定雾量输出'
            );
            return next;
          });
        }}
        hardwarePressureDetected={hardwarePressureDetected}
        onApplyShape={(shape, applyAll) => {
          canvasRef.current?.setNailShape(shape, applyAll);
        }}
        onRenderShapePreview={handleRenderShapePreview}
        onApplyFinish={(finish, applyAll) => {
          canvasRef.current?.setNailFinish(finish, applyAll);
        }}
        onQuickFill={(applyAll) => {
          canvasRef.current?.quickFillCurrentOrAll(
            activeColor.hex,
            activeColor.opacity ?? 0.92,
            applyAll
          );
          showToast(applyAll ? '已均匀涂满全部五指' : '已均匀涂满当前指甲');
        }}
        onCloneToAll={() => {
          canvasRef.current?.cloneFocusedToAll();
          showToast('已将当前指甲样式同步至全部五指');
        }}
        onClearFinger={(idx) => {
          canvasRef.current?.clearFinger(idx);
          showToast(idx === null ? '已清空全部五指' : '已卸除当前指甲');
        }}
        onUndo={() => {
          canvasRef.current?.undo();
        }}
        undoCount={undoCount}
        onUvCure={handleUvCure}
        isUvCuring={isUvCuring}
        onFinishOrder={handleFinishOrder}
        onExportPhoto={() => handleDownloadSnapshot()}
        muted={muted}
        onToggleMute={handleToggleMute}
        onPause={() => {
          salonAudio.playClick(0.9);
          setGameState('PAUSED');
        }}
        toastText={toastText}
      />
      </div>

      {/* Pause & Settings Modal */}
      {gameState === 'PAUSED' && (
        <PauseModal
          mode={mode}
          isCareerMode={entryMode === 'CAREER'}
          bgmTrack={bgmTrack}
          bgmEnabled={bgmEnabled}
          bgmVolume={bgmVolume}
          muted={muted}
          onSelectBgmTrack={handleSelectBgmTrack}
          onToggleBgm={handleToggleBgm}
          onChangeBgmVolume={handleChangeBgmVolume}
          onToggleMute={handleToggleMute}
          onResume={() => {
            salonAudio.playClick(1.06);
            setGameState('PLAYING');
          }}
          onSwitchMode={(nextMode) => {
            salonAudio.playClick(1.04);
            setGameState('PLAYING');
            setupOrderWorkspace(nextMode, 0);
          }}
          onReturnLobby={
            entryMode === 'CAREER'
              ? () => {
                  salonAudio.playClick(0.96);
                  setGameState('PLAYING');
                  setCareerPhase('LOBBY_GREET');
                }
              : undefined
          }
          onResetNails={() => {
            canvasRef.current?.clearFinger(null);
            setGameState('PLAYING');
            showToast('已卸除全部甲油，可以重新开始绘制');
          }}
          onReturnTitle={() => {
            salonAudio.playClick(0.9);
            setEntryMode('TITLE');
            setGameState('TITLE_MENU');
          }}
        />
      )}

      {/* Classic Order Evaluation / Round Summary Modal */}
      {entryMode === 'CLASSIC' && gameState === 'ROUND_SUMMARY' && currentOrder && evaluation && (
        <SummaryModal
          order={currentOrder}
          evaluation={evaluation}
          hasNextOrder={orderIndex < SALON_ORDERS.length - 1}
          onNextOrder={handleNextOrder}
          onRetryOrder={handleRetryOrder}
          onDownloadSnapshot={(url) => handleDownloadSnapshot(url)}
          onReturnTitle={() => {
            salonAudio.playClick(0.9);
            setEntryMode('TITLE');
            setGameState('TITLE_MENU');
          }}
        />
      )}

      {/* Season-Triggered Festival Limited Activity Prompt */}
      {festivalPromptEvent && gameState === 'PLAYING' && (
        <FestivalEventModal
          event={festivalPromptEvent}
          activeSeason={weatherEnv.season}
          seasonalCollection={seasonalCollection}
          latestDrop={latestSeasonalDrop}
          onSwitchSeason={(season) => handleChangeSeason(season)}
          onRollFestivalDrop={handleOpenFestivalDrop}
          onEquipCharm={(charm) => {
            salonAudio.playClick(1.1);
            setActiveTool('charm');
            setActiveCharm(charm);
            showToast('已装备节日限定饰品，点击甲面即可贴上');
          }}
          onOpenFestivalAlbum={() => {
            salonAudio.playClick(1.04);
            setActiveTool('charm');
            setOpenFestivalAlbumSignal((n) => n + 1);
          }}
          onClose={() => {
            salonAudio.playClick(0.95);
            setFestivalPromptEvent(null);
          }}
        />
      )}
    </main>
  );
}
