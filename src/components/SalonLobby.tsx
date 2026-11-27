import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookImage,
  Check,
  ChevronRight,
  Clock,
  Heart,
  Home,
  Palette,
  Settings,
  Sparkles,
  Store,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { salonAudio } from '../game/audio';
import { getCharmLabel, getColorById, getFinishLabel, getShapeLabel } from '../game/catalog';
import { CAREER_ASSETS, TIME_SLOTS, getShopLevelSpec } from '../game/careerData';
import { getDayTimeSlot } from '../game/careerEngine';
import {
  CareerEvaluation,
  CareerOrder,
  CareerPhase,
  CareerSaveState,
} from '../game/careerTypes';

type MotionPhase = 'walk_outside' | 'pause_door' | 'enter_shop' | 'idle' | 'celebrate' | 'leave';

interface SalonLobbyProps {
  save: CareerSaveState;
  phase: Extract<CareerPhase, 'LOBBY_GREET' | 'LOBBY_CHECKOUT'>;
  pausePatience?: boolean;
  order: CareerOrder;
  evaluation: CareerEvaluation | null;
  chimeTrigger?: number;
  muted: boolean;
  onToggleMute: () => void;
  onAcceptOrder: () => void;
  onDeclineOrder: (timedOut?: boolean) => void;
  onContinueAfterCheckout: () => void;
  onOpenShop: () => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
  onSwitchToClassic: () => void;
  onReturnTitle: () => void;
  onNotify?: (msg: string) => void;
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
        const x = -210 + 154 * eased;
        const bob = -Math.abs(Math.sin(p * Math.PI * 3)) * 5.5;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${(bob + 20).toFixed(1)}px, 0) scale(0.68)`;
        el.style.opacity = Math.min(0.32 + p * 0.56, 0.86).toFixed(3);
        el.style.filter = 'blur(0.75px)';
        if (p < 1) rafId = requestAnimationFrame(tick);
        else cbRef.current?.();
      } else if (phase === 'pause_door') {
        const dur = 300;
        const p = Math.min(elapsed / dur, 1);
        const tilt = Math.sin(p * Math.PI) * -1.4;
        el.style.transform = `translate3d(-56px, 20px, 0) scale(0.68) rotate(${tilt.toFixed(2)}deg)`;
        el.style.opacity = '0.88';
        el.style.filter = 'blur(0.45px)';
        if (p < 1) rafId = requestAnimationFrame(tick);
        else cbRef.current?.();
      } else if (phase === 'enter_shop') {
        const dur = 760;
        const p = Math.min(elapsed / dur, 1);
        const eased = easeOutBack(p);
        const x = -56 * (1 - eased);
        const scale = 0.74 + 0.26 * eased;
        const bob = -Math.abs(Math.sin(p * Math.PI * 3)) * 8.5 * (1 - p * 0.55);
        const tilt = Math.sin(p * Math.PI * 3) * 1.15 * (1 - p);
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${bob.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${tilt.toFixed(2)}deg)`;
        el.style.opacity = Math.min(0.68 + p * 0.52, 1).toFixed(3);
        el.style.filter = 'none';
        if (p < 1) rafId = requestAnimationFrame(tick);
        else cbRef.current?.();
      } else if (phase === 'idle') {
        const breath = Math.sin((elapsed / 3400) * Math.PI * 2);
        const scaleY = 1 + breath * 0.011;
        const y = -breath * 1.6;
        el.style.transform = `translate3d(0px, ${y.toFixed(2)}px, 0) scaleY(${scaleY.toFixed(4)})`;
        el.style.opacity = '1';
        el.style.filter = 'none';
        rafId = requestAnimationFrame(tick);
      } else if (phase === 'celebrate') {
        const dur = 640;
        const p = Math.min(elapsed / dur, 1);
        const jump = -Math.abs(Math.sin(p * Math.PI * 2)) * 14 * (1 - p * 0.35);
        const tilt = Math.sin(p * Math.PI * 2) * 2.1;
        el.style.transform = `translate3d(0px, ${jump.toFixed(2)}px, 0) scale(1.03) rotate(${tilt.toFixed(2)}deg)`;
        el.style.opacity = '1';
        el.style.filter = 'none';
        if (p < 1) rafId = requestAnimationFrame(tick);
        else cbRef.current?.();
      } else if (phase === 'leave') {
        const dur = 640;
        const p = Math.min(elapsed / dur, 1);
        const eased = p * p * (3 - 2 * p);
        const x = 112 * eased;
        const scale = 1 - 0.24 * eased;
        const bob = -Math.abs(Math.sin(p * Math.PI * 2.5)) * 6;
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${bob.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        el.style.opacity = Math.max(0, 1 - eased).toFixed(3);
        el.style.filter = 'none';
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
// Hook 2：黄铜风铃衰减正弦物理摆动 θ(t) = A * e^(-λt) * cos(ωt)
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
// 子组件：窗外与室内樱花瓣 Canvas 对象池粒子层（支持平滑爆发，不闪烁重置）
// ============================================================================
interface SakuraPetalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  alpha: number;
  isBurst: boolean;
  life: number;
  maxLife: number;
}

const SakuraCanvas: React.FC<{
  count: number;
  burstRequest: { key: number; origin: 'door' | 'vase' | 'celebrate' };
}> = ({ count, burstRequest }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const petalsRef = useRef<SakuraPetalParticle[]>([]);
  const targetCountRef = useRef<number>(count);
  targetCountRef.current = count;

  // Append burst petals directly into live object pool without resetting existing ambient petals
  useEffect(() => {
    if (burstRequest.key === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.width || 1280;
    const h = canvas.height || 720;

    const originX =
      burstRequest.origin === 'vase'
        ? w * 0.16
        : burstRequest.origin === 'door'
          ? w * 0.45
          : w * 0.5;
    const originY =
      burstRequest.origin === 'vase'
        ? h * 0.72
        : burstRequest.origin === 'door'
          ? h * 0.18
          : h * 0.36;

    const burstCount = burstRequest.origin === 'celebrate' ? 22 : 14;
    for (let i = 0; i < burstCount; i++) {
      const theta =
        burstRequest.origin === 'vase'
          ? -Math.PI * 0.85 + Math.random() * Math.PI * 0.7
          : Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 2.4;
      petalsRef.current.push({
        x: originX + (Math.random() - 0.5) * 36,
        y: originY + (Math.random() - 0.5) * 24,
        vx: Math.cos(theta) * speed + 0.3,
        vy: Math.sin(theta) * speed - (burstRequest.origin === 'vase' ? 1.2 : 0.4),
        size: 4.5 + Math.random() * 4.5,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.08,
        alpha: 0.78 + Math.random() * 0.2,
        isBurst: true,
        life: 0,
        maxLife: 110 + Math.random() * 55,
      });
    }
  }, [burstRequest]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      canvas.width = canvas.offsetWidth || window.innerWidth;
      canvas.height = canvas.offsetHeight || window.innerHeight;
    };
    resize();

    const makeAmbientPetal = (randomY: boolean): SakuraPetalParticle => ({
      x: Math.random() * canvas.width,
      y: randomY ? Math.random() * canvas.height : -12,
      vx: 0.32 + Math.random() * 0.48,
      vy: 0.42 + Math.random() * 0.5,
      size: 4 + Math.random() * 4.2,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.028,
      alpha: 0.42 + Math.random() * 0.38,
      isBurst: false,
      life: 0,
      maxLife: 9999,
    });

    if (petalsRef.current.length === 0) {
      petalsRef.current = Array.from({ length: targetCountRef.current }, () =>
        makeAmbientPetal(true)
      );
    }

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Reconcile ambient petal count gently if time-of-day changed
      let ambientCount = 0;
      for (const p of petalsRef.current) {
        if (!p.isBurst) ambientCount++;
      }
      if (ambientCount < targetCountRef.current) {
        petalsRef.current.push(makeAmbientPetal(false));
      } else if (ambientCount > targetCountRef.current) {
        const idx = petalsRef.current.findIndex((p) => !p.isBurst);
        if (idx >= 0) petalsRef.current.splice(idx, 1);
      }

      const nextList: SakuraPetalParticle[] = [];
      for (const p of petalsRef.current) {
        if (p.isBurst) {
          p.life += 1;
          p.vx *= 0.985;
          p.vy = p.vy * 0.98 + 0.045; // Gentle floating gravity
          p.x += p.vx + Math.sin(p.angle) * 0.35;
          p.y += p.vy;
          p.angle += p.spin;
          const fade = Math.max(0, 1 - p.life / p.maxLife);
          if (p.life < p.maxLife && p.y < canvas.height + 20) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.fillStyle = `rgba(247, 174, 198, ${(p.alpha * fade).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.58, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            nextList.push(p);
          }
        } else {
          p.x += p.vx + Math.sin(p.angle) * 0.25;
          p.y += p.vy;
          p.angle += p.spin;
          if (p.y > canvas.height + 14) {
            p.y = -12;
            p.x = Math.random() * canvas.width;
          }
          if (p.x > canvas.width + 14) p.x = -12;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = `rgba(248, 188, 206, ${p.alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.58, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          nextList.push(p);
        }
      }
      petalsRef.current = nextList;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />;
};

// ============================================================================
// 子组件：手绘质感粉洋桔梗玻璃花瓶（桌面可点击彩蛋）
// ============================================================================
const LisianthusVaseArt: React.FC<{ upgraded: boolean }> = ({ upgraded }) => (
  <svg
    viewBox="0 0 72 88"
    className="w-12 sm:w-14 h-auto drop-shadow-[0_6px_12px_rgba(80,52,46,0.22)] transition-transform duration-200 group-hover:scale-105"
    aria-hidden="true"
  >
    {/* Stems & sage leaves */}
    <path d="M36 52 C33 38 26 28 22 22" fill="none" stroke="#6E9477" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M36 52 C37 36 39 24 38 15" fill="none" stroke="#5E8668" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M37 52 C42 40 48 30 52 24" fill="none" stroke="#6E9477" strokeWidth="2.2" strokeLinecap="round" />
    <ellipse cx="23" cy="36" rx="7" ry="3.4" fill="#84AA8A" transform="rotate(-34 23 36)" />
    <ellipse cx="49" cy="37" rx="7" ry="3.4" fill="#84AA8A" transform="rotate(32 49 37)" />

    {/* Pink Lisianthus blossoms */}
    <g transform="translate(22, 22)">
      <circle cx="0" cy="0" r="8.5" fill="#F7C1D0" />
      <circle cx="-2" cy="-2" r="5" fill="#FDE0E9" />
      <circle cx="1.5" cy="1" r="2.6" fill="#E38BA5" />
    </g>
    <g transform="translate(38, 15)">
      <circle cx="0" cy="0" r="10" fill="#F5B4C6" />
      <circle cx="-2" cy="-2" r="6" fill="#FEE6EE" />
      <circle cx="1" cy="1" r="3" fill="#DE7C99" />
    </g>
    <g transform="translate(52, 24)">
      <circle cx="0" cy="0" r="8" fill="#F8CAD7" />
      <circle cx="-1.5" cy="-1.5" r="4.8" fill="#FFF0F5" />
      <circle cx="1" cy="1" r="2.4" fill="#E595AD" />
    </g>
    {upgraded && (
      <g transform="translate(30, 29)">
        <circle cx="0" cy="0" r="6.5" fill="#FFF2F6" stroke="#F1B8C9" strokeWidth="0.8" />
        <circle cx="0" cy="0" r="2.2" fill="#E9A3B8" />
      </g>
    )}

    {/* Frosted glass vase body */}
    <path
      d="M27 46 L45 46 L43 54 C51 60 52 76 44 82 L28 82 C20 76 21 60 29 54 Z"
      fill="rgba(255, 252, 248, 0.78)"
      stroke={upgraded ? '#D4A55D' : '#D9C7BC'}
      strokeWidth={upgraded ? '1.8' : '1.4'}
    />
    {/* Water level & glass specular */}
    <path
      d="M25 65 Q36 68 47 65 C48 73 46 79 42 81 L30 81 C26 79 24 73 25 65 Z"
      fill="rgba(218, 238, 245, 0.55)"
    />
    <path
      d="M28 57 C26 64 26 71 29 76"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.2"
      strokeLinecap="round"
      opacity="0.82"
    />
    {upgraded && (
      <path d="M27 46 L45 46" stroke="#CFA056" strokeWidth="2.4" strokeLinecap="round" />
    )}
  </svg>
);

export const SalonLobby: React.FC<SalonLobbyProps> = ({
  save,
  phase,
  pausePatience = false,
  order,
  evaluation,
  chimeTrigger = 0,
  muted,
  onToggleMute,
  onAcceptOrder,
  onDeclineOrder,
  onContinueAfterCheckout,
  onOpenShop,
  onOpenGallery,
  onOpenSettings,
  onSwitchToClassic,
  onReturnTitle,
  onNotify,
}) => {
  const [patienceLeft, setPatienceLeft] = useState(order.patienceSec);
  const [motionPhase, setMotionPhase] = useState<MotionPhase>('walk_outside');
  const [localChimeCount, setLocalChimeCount] = useState(0);
  const [burstRequest, setBurstRequest] = useState<{
    key: number;
    origin: 'door' | 'vase' | 'celebrate';
  }>({ key: 0, origin: 'door' });

  const pendingExitRef = useRef<null | { type: 'decline'; timedOut: boolean } | { type: 'checkout' }>(
    null
  );
  const lastGreetOrderIdRef = useRef<string | null>(null);

  const triggerBurst = useCallback((origin: 'door' | 'vase' | 'celebrate') => {
    setBurstRequest((prev) => ({ key: prev.key + 1, origin }));
  }, []);

  const ringWindChime = useCallback(
    (playAudio = true) => {
      setLocalChimeCount((c) => c + 1);
      triggerBurst('door');
      if (playAudio) {
        salonAudio.playWindChime();
      }
    },
    [triggerBurst]
  );

  // Sync external chimeTrigger if bumped by parent
  useEffect(() => {
    if (chimeTrigger > 0) {
      setLocalChimeCount((c) => c + 1);
    }
  }, [chimeTrigger]);

  // Reset motion state cleanly when a brand-new order enters LOBBY_GREET or when entering LOBBY_CHECKOUT
  useEffect(() => {
    pendingExitRef.current = null;
    if (phase === 'LOBBY_GREET') {
      setPatienceLeft(order.patienceSec);
      if (lastGreetOrderIdRef.current !== order.id) {
        lastGreetOrderIdRef.current = order.id;
        setMotionPhase('walk_outside');
      } else {
        setMotionPhase('idle');
      }
    } else if (phase === 'LOBBY_CHECKOUT') {
      if (evaluation && (evaluation.grade === 'S' || evaluation.grade === 'A')) {
        setMotionPhase('celebrate');
        triggerBurst('celebrate');
      } else {
        setMotionPhase('idle');
      }
    }
  }, [phase, order.id, order.patienceSec, evaluation, triggerBurst]);

  const handleMotionPhaseComplete = useCallback(() => {
    if (motionPhase === 'walk_outside') {
      setMotionPhase('pause_door');
    } else if (motionPhase === 'pause_door') {
      ringWindChime(true);
      setMotionPhase('enter_shop');
    } else if (motionPhase === 'enter_shop') {
      setMotionPhase('idle');
    } else if (motionPhase === 'celebrate') {
      setMotionPhase('idle');
    } else if (motionPhase === 'leave') {
      const pending = pendingExitRef.current;
      pendingExitRef.current = null;
      if (pending?.type === 'decline') {
        onDeclineOrder(pending.timedOut);
      } else if (pending?.type === 'checkout') {
        onContinueAfterCheckout();
      }
    }
  }, [motionPhase, ringWindChime, onDeclineOrder, onContinueAfterCheckout]);

  const customerMotionRef = useSmoothCustomerMotion(motionPhase, handleMotionPhaseComplete);
  const chimeRef = useWindChimePhysics(localChimeCount);

  const beginLeaveDecline = useCallback(
    (timedOut: boolean) => {
      if (pendingExitRef.current) return;
      pendingExitRef.current = { type: 'decline', timedOut };
      setMotionPhase('leave');
    },
    []
  );

  const beginLeaveCheckout = useCallback(() => {
    if (pendingExitRef.current) return;
    pendingExitRef.current = { type: 'checkout' };
    setMotionPhase('leave');
  }, []);

  // Gentle patience countdown ONLY while customer is standing idle at counter
  useEffect(() => {
    if (phase !== 'LOBBY_GREET' || motionPhase !== 'idle' || pausePatience) return;
    const interval = window.setInterval(() => {
      setPatienceLeft((prev) => {
        if (prev <= 0.25) {
          window.clearInterval(interval);
          beginLeaveDecline(true);
          return 0;
        }
        return prev - 0.25;
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [phase, motionPhase, pausePatience, order.id, beginLeaveDecline]);

  // Desktop interactive easter egg: Click lisianthus vase for petals +6s patience
  const handleFlowerVaseClick = () => {
    salonAudio.playCharmPlace();
    triggerBurst('vase');
    const hasUpgradedVase = save.ownedItemIds.includes('item_lisianthus');
    const bonusSec = hasUpgradedVase ? 8 : 6;
    if (phase === 'LOBBY_GREET' && motionPhase === 'idle' && !pendingExitRef.current) {
      setPatienceLeft((p) => Math.min(order.patienceSec, p + bonusSec));
      onNotify?.(`洋桔梗花香飘散，${order.guestName}耐心 +${bonusSec} 秒`);
    } else {
      onNotify?.('洋桔梗花瓶轻摇，飘落了几片柔粉樱瓣');
    }
  };

  const handleWindChimeClick = () => {
    ringWindChime(true);
    onNotify?.(
      save.ownedItemIds.includes('item_brass_chime')
        ? '雕花黄铜风铃叮铃作响，街角暖风拂过花窗'
        : '门顶黄铜风铃发出清脆柔音'
    );
  };

  const timeSlot = getDayTimeSlot(order.guestIndexInDay, order.totalGuestsToday);
  const timeCfg = TIME_SLOTS[timeSlot];
  const levelSpec = getShopLevelSpec(save.shopLevel);
  const patiencePct = Math.max(0, Math.min(100, (patienceLeft / Math.max(1, order.patienceSec)) * 100));
  const expProgressPct = useMemo(() => {
    if (levelSpec.expToNext <= 0) return 100;
    return Math.min(100, Math.round((save.exp / levelSpec.expToNext) * 100));
  }, [save.exp, levelSpec.expToNext]);

  const isLastGuestToday = order.guestIndexInDay + 1 >= order.totalGuestsToday;

  const hasDualUv = save.ownedItemIds.includes('item_uv_dual');
  const hasCatEye = save.ownedItemIds.includes('item_cat_eye_gel') || save.ownedItemIds.includes('item_jelly_set');
  const hasCharmsBox =
    save.ownedItemIds.includes('item_charm_pearl') ||
    save.ownedItemIds.includes('item_charm_bow') ||
    save.ownedItemIds.includes('item_charm_y2k') ||
    save.ownedItemIds.includes('item_charm_crown');
  const hasFrenchBrush = save.ownedItemIds.includes('item_french_brush');
  const hasVipCard = save.ownedItemIds.includes('item_vip_card');
  const hasDiffuser = save.ownedItemIds.includes('item_diffuser');
  const hasLisianthus = save.ownedItemIds.includes('item_lisianthus');
  const hasBrassChime = save.ownedItemIds.includes('item_brass_chime');
  const hasRoseGarland = save.ownedItemIds.includes('item_rose_garland');

  const gradeBadgeStyle = (grade: CareerEvaluation['grade']) => {
    if (grade === 'S') return 'bg-[#C7496C] text-[#FFFDFB] border-[#9E2F4F]';
    if (grade === 'A') return 'bg-[#D39644] text-[#FFFDFB] border-[#AA7328]';
    if (grade === 'B') return 'bg-[#5F8B72] text-[#FFFDFB] border-[#426A53]';
    return 'bg-[#8A756E] text-[#FFFDFB] border-[#6B5750]';
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#F3E9E1] select-none">
      {/* LAYER 1 & 2: Full-bleed French-Window Storefront Scene + Time-of-Day Light + Object-Pool Sakura */}
      <div className="absolute inset-0">
        <img
          src={CAREER_ASSETS.lobbyBase}
          alt="指尖花语美甲工坊门窗迎客前台"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />

        {/* Smooth Time-of-Day Atmospheric Tint (清晨柔白 -> 午后暖金 -> 傍晚粉霞) */}
        <div
          className="absolute inset-0 pointer-events-none transition-all duration-[1400ms]"
          style={{ background: timeCfg.tintGradient }}
        />

        {/* Object-Pool Sakura Petals Canvas Layer (ambient + burst on door/vase/celebrate) */}
        <SakuraCanvas count={timeCfg.petalCount} burstRequest={burstRequest} />

        {/* Shop Level & Evening Interior Visual Upgrades (Tier 1 -> Tier 2 Floral -> Tier 3 Luxury) */}
        {(save.shopLevel >= 2 || timeCfg.warmLightsOn || hasRoseGarland) && (
          <div className="absolute inset-x-0 top-0 pointer-events-none" aria-hidden="true">
            <svg viewBox="0 0 1376 185" className="w-full h-auto opacity-95">
              {/* Warm fairy-light drape (Lv.2+ or evening or rose garland) */}
              <path
                d="M 140 12 Q 420 68 688 34 Q 956 68 1236 12"
                fill="none"
                stroke="#D9A86C"
                strokeWidth="1.6"
                strokeOpacity="0.7"
              />
              {[220, 320, 420, 520, 620, 756, 856, 956, 1056, 1156].map((cx, idx) => {
                const cy = 28 + Math.sin((idx + 1) * 0.7) * 16;
                const glowR = timeCfg.warmLightsOn ? 14 : 9;
                return (
                  <g key={cx}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={glowR}
                      fill="#FFE6A8"
                      fillOpacity={timeCfg.warmLightsOn ? 0.45 : 0.28}
                    />
                    <circle cx={cx} cy={cy} r="3.6" fill="#FFF9E0" />
                  </g>
                );
              })}

              {/* Lv.3+ or Rose Garland Item: Blooming Hanging Rose Garlands */}
              {(save.shopLevel >= 3 || hasRoseGarland) && (
                <g opacity="0.94">
                  {[
                    [260, 34],
                    [340, 46],
                    [450, 42],
                    [926, 42],
                    [1036, 46],
                    [1116, 34],
                  ].map(([rx, ry], i) => (
                    <g key={i} transform={`translate(${rx}, ${ry})`}>
                      <ellipse cx="-12" cy="4" rx="10" ry="5" fill="#7DA07E" transform="rotate(-24)" />
                      <ellipse cx="12" cy="4" rx="10" ry="5" fill="#7DA07E" transform="rotate(24)" />
                      <circle cx="0" cy="0" r="9" fill="#F29EB6" />
                      <circle cx="-3" cy="-2" r="5" fill="#FBC5D4" />
                      <circle cx="2" cy="2" r="3" fill="#E07595" />
                    </g>
                  ))}
                </g>
              )}

              {/* Lv.7+ Tier 3 Luxury: Grand Crystal Chandelier Silhouette */}
              {save.shopLevel >= 7 && (
                <g transform="translate(688, 6)">
                  <line x1="0" y1="0" x2="0" y2="34" stroke="#D5A664" strokeWidth="2.4" />
                  <path
                    d="M -72 58 Q -36 88 0 48 Q 36 88 72 58"
                    fill="none"
                    stroke="#E2B978"
                    strokeWidth="2.2"
                  />
                  <path
                    d="M -46 46 Q -23 68 0 36 Q 23 68 46 46"
                    fill="none"
                    stroke="#E8C689"
                    strokeWidth="1.6"
                  />
                  {[-72, -46, -23, 0, 23, 46, 72].map((dx, k) => (
                    <g
                      key={dx}
                      transform={`translate(${dx}, ${k === 3 ? 66 : Math.abs(dx) === 46 ? 58 : 70})`}
                    >
                      <circle cx="0" cy="0" r="11" fill="#FFF4CC" fillOpacity="0.4" />
                      <polygon
                        points="0,-6 4,0 0,8 -4,0"
                        fill="#FFFDF7"
                        stroke="#D8B478"
                        strokeWidth="0.9"
                      />
                    </g>
                  ))}
                </g>
              )}
            </svg>
          </div>
        )}

        {/* Interactive Damped-Physics Brass Storefront Wind Chime */}
        <button
          type="button"
          onClick={handleWindChimeClick}
          title="轻点摇响门顶黄铜风铃"
          aria-label="轻点摇响门顶黄铜风铃"
          className="absolute top-[10.5%] left-[44.2%] z-20 hidden sm:block cursor-pointer focus:outline-none group"
        >
          <div
            ref={chimeRef}
            style={{ transformOrigin: 'top center', willChange: 'transform' }}
            className="flex flex-col items-center"
          >
            <div className="w-0.5 h-4 bg-[#A57A3D]" />
            <div
              className={`w-6 h-6 rounded-full border shadow-sm flex items-center justify-center transition-transform group-hover:scale-105 ${
                hasBrassChime
                  ? 'bg-gradient-to-br from-[#FBE7AC] via-[#E1B25A] to-[#B07929] border-[#7E541A]'
                  : 'bg-gradient-to-br from-[#F7DE9F] to-[#B68236] border-[#7E5722]/70'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFFDF2]" />
            </div>
            <div className="w-0.5 h-3.5 bg-[#B68236]/85" />
            <div className="w-3 h-6 rounded-b-sm bg-[#FFF4DC] border border-[#C69B56]/75 shadow-xs flex flex-col items-center justify-center gap-0.5">
              {hasBrassChime && <span className="w-1.5 h-1.5 rounded-full bg-[#E592AB]" />}
            </div>
          </div>
        </button>
      </div>

      {/* LAYER 3: 5-Stage GPU-Accelerated Customer Portrait behind Marble Reception Counter */}
      <div className="absolute inset-x-0 bottom-[14%] sm:bottom-[15.5%] z-10 flex justify-center pointer-events-none">
        <div
          ref={customerMotionRef}
          style={{ transformOrigin: 'bottom center', willChange: 'transform, opacity' }}
          className="relative flex flex-col items-center"
        >
          {/* Special Event Guest Overhead Callout */}
          {order.archetypeId === 'bride' && motionPhase !== 'walk_outside' && (
            <div className="mb-[-14px] z-20 flex items-center gap-1 px-3 py-1 rounded-lg bg-[#FFFBF2]/95 border border-[#E5C787] text-[11px] font-semibold text-[#8E6220] shadow-xs">
              <Award className="w-3.5 h-3.5 text-[#C7933A]" />
              <span>婚礼前夜高定预约</span>
            </div>
          )}

          {/* Checkout Reaction Sparkle Halo */}
          {phase === 'LOBBY_CHECKOUT' &&
            evaluation &&
            (evaluation.grade === 'S' || evaluation.grade === 'A') && (
              <div className="absolute -top-6 inset-x-0 flex justify-center gap-12 pointer-events-none">
                <Sparkles className="w-7 h-7 text-[#E0A13B] drop-shadow-xs" />
                <Sparkles className="w-6 h-6 text-[#D86588] drop-shadow-xs mt-3" />
              </div>
            )}

          <img
            src={order.spriteUrl}
            alt={`${order.guestName} · ${order.roleTitle}`}
            referrerPolicy="no-referrer"
            className="h-[46vh] sm:h-[52vh] max-h-[470px] w-auto object-contain drop-shadow-[0_10px_22px_rgba(74,47,42,0.16)]"
            draggable={false}
          />
        </div>
      </div>

      {/* LAYER 4: Foreground Marble Reception Counter Mask + Interactive Easter Eggs & Owned Props */}
      <div className="absolute inset-x-0 bottom-0 h-[19.5%] z-20 pointer-events-none">
        <img
          src={CAREER_ASSETS.lobbyCounterFg}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top"
        />

        {/* Dynamic Desk Props & Interactive Easter Eggs mounted along counter edge */}
        <div className="absolute inset-x-0 -top-14 sm:-top-18 max-w-[1280px] mx-auto px-5 sm:px-14 flex items-end justify-between">
          {/* Left counter: Interactive Lisianthus Vase (always clickable!) + UV Lamp + Polish/Charms */}
          <div className="flex items-end gap-2.5 sm:gap-4">
            <button
              type="button"
              onClick={handleFlowerVaseClick}
              title={
                hasLisianthus
                  ? '粉洋桔梗玻璃花瓶：点击飘落樱瓣，安抚顾客耐心 +8 秒'
                  : '点击花瓶飘落樱瓣，安抚顾客耐心 +6 秒'
              }
              aria-label="点击洋桔梗花瓶安抚耐心"
              className="pointer-events-auto group relative flex flex-col items-center cursor-pointer focus:outline-none -mb-1"
            >
              <LisianthusVaseArt upgraded={hasLisianthus} />
            </button>

            {hasDualUv && (
              <img
                src={CAREER_ASSETS.icons.uvlamp}
                alt="双核珍珠 UV 固化灯"
                title="双核珍珠 UV 固化灯（UV 照灯亮泽 +5）"
                className="w-15 sm:w-20 h-auto drop-shadow-[0_6px_12px_rgba(80,52,46,0.22)]"
              />
            )}
            {hasCatEye && (
              <img
                src={CAREER_ASSETS.icons.cateye}
                alt="极光猫眼胶套组"
                className="hidden sm:block w-10 sm:w-12 h-auto drop-shadow-[0_5px_10px_rgba(80,52,46,0.2)]"
              />
            )}
            {hasCharmsBox && (
              <img
                src={CAREER_ASSETS.icons.charms}
                alt="立体饰品盒"
                className="hidden md:block w-14 sm:w-16 h-auto drop-shadow-[0_5px_10px_rgba(80,52,46,0.2)]"
              />
            )}
          </div>

          {/* Right counter: French Brush + VIP Card + Interactive Diffuser */}
          <div className="flex items-end gap-2.5 sm:gap-4">
            {hasFrenchBrush && (
              <img
                src={CAREER_ASSETS.icons.brush}
                alt="法式极细彩绘笔"
                className="hidden md:block w-11 sm:w-12 h-auto drop-shadow-[0_5px_10px_rgba(80,52,46,0.2)]"
              />
            )}
            {hasVipCard && (
              <img
                src={CAREER_ASSETS.icons.vipcard}
                alt="香槟金 VIP 预约卡"
                className="w-13 sm:w-16 h-auto drop-shadow-[0_5px_10px_rgba(80,52,46,0.2)]"
              />
            )}
            {hasDiffuser && (
              <button
                type="button"
                onClick={() => {
                  salonAudio.playDip();
                  onNotify?.('白桃樱花香薰正在持续安抚店内客人的情绪（耐心 +25%）');
                }}
                title="樱花干花香薰瓶（顾客耐心 +25%）"
                className="pointer-events-auto cursor-pointer transition-transform hover:-translate-y-0.5 focus:outline-none"
              >
                <img
                  src={CAREER_ASSETS.icons.diffuser}
                  alt="樱花干花香薰瓶"
                  className="w-12 sm:w-16 h-auto drop-shadow-[0_6px_12px_rgba(80,52,46,0.22)]"
                />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* LAYER 5A: Top Resource, EXP Progress & Navigation Bar */}
      <header className="absolute top-0 inset-x-0 z-30 px-4 sm:px-6 pt-3.5 pointer-events-none">
        <div className="max-w-[1320px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Left: Sakura Coins + Reputation + Day/Time/Level + EXP Bar */}
          <div className="pointer-events-auto flex items-center gap-3 bg-[#FFFDFB]/95 backdrop-blur-sm border border-[#E5D7CC] rounded-xl px-4 py-2 shadow-sm">
            <div className="flex items-center gap-1.5">
              <img src={CAREER_ASSETS.icons.coin} alt="樱花金币" className="w-5 h-5 object-contain" />
              <span className="text-sm font-bold text-[#9E6B24] tabular-nums">{save.coins}</span>
            </div>
            <span className="text-[#D8C9BE]" aria-hidden="true">|</span>
            <div className="flex items-center gap-1.5">
              <img src={CAREER_ASSETS.icons.reputation} alt="爱心口碑" className="w-5 h-5 object-contain" />
              <span className="text-sm font-bold text-[#B63C5F] tabular-nums">{save.reputation}</span>
            </div>
            <span className="hidden sm:inline text-[#D8C9BE]" aria-hidden="true">|</span>
            <div className="hidden sm:flex items-center gap-3 text-xs text-[#6B5751]">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[#2E2220] tabular-nums">第 {save.day} 天</span>
                <span aria-hidden="true">·</span>
                <span>{timeCfg.label}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  客流 {order.guestIndexInDay + 1}/{order.totalGuestsToday}
                </span>
              </div>
              <span className="text-[#D8C9BE]" aria-hidden="true">|</span>
              <div className="flex flex-col min-w-[116px]">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#8C2842] whitespace-nowrap">
                    Lv.{save.shopLevel} {levelSpec.name}
                  </span>
                  <span className="text-[10px] text-[#8B756E] tabular-nums">
                    {levelSpec.expToNext > 0 ? `${save.exp}/${levelSpec.expToNext}` : 'MAX'}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-[#EFE4DD] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#C7496C] to-[#E58AA3] transition-all duration-500"
                    style={{ width: `${expProgressPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right: Functional Controls */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenShop}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDFB]/95 border border-[#E5D7CC] hover:bg-[#FAF1EA] text-xs font-semibold text-[#2E2220] shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Store className="w-3.5 h-3.5 text-[#C7496C]" />
              <span>进货与装潢</span>
            </button>

            <button
              type="button"
              onClick={onOpenGallery}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFFDFB]/95 border border-[#E5D7CC] hover:bg-[#FAF1EA] text-xs font-medium text-[#4A3834] shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookImage className="w-3.5 h-3.5 text-[#C29656]" />
              <span>作品集 ({save.gallery.length})</span>
            </button>

            <button
              type="button"
              onClick={onSwitchToClassic}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFFDFB]/95 border border-[#E5D7CC] hover:bg-[#FAF1EA] text-xs font-medium text-[#4A3834] shadow-sm transition-colors cursor-pointer whitespace-nowrap"
              title="切换至经典自由美甲工坊（独立模式）"
            >
              <Palette className="w-3.5 h-3.5 text-[#5F8B72]" />
              <span>经典工坊</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="音乐与声音设置"
              title="背景音乐与声音设置"
              className="p-2 rounded-xl bg-[#FFFDFB]/95 border border-[#E5D7CC] hover:bg-[#FAF1EA] text-[#4A3834] shadow-sm transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? '开启音效' : '静音'}
              className="p-2 rounded-xl bg-[#FFFDFB]/95 border border-[#E5D7CC] hover:bg-[#FAF1EA] text-[#4A3834] shadow-sm transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onReturnTitle}
              aria-label="返回主界面"
              className="p-2 rounded-xl bg-[#FFFDFB]/95 border border-[#E5D7CC] hover:bg-[#FAF1EA] text-[#4A3834] shadow-sm transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* LAYER 5B: Centered Creamy Frosted Reception Panel (Greeting OR Checkout) */}
      <div className="absolute inset-x-0 bottom-4 sm:bottom-6 z-30 px-4 pointer-events-none flex justify-center">
        {phase === 'LOBBY_GREET' ? (
          motionPhase === 'idle' ? (
            <div className="pointer-events-auto w-full max-w-[770px] bg-[#FFFDFB]/95 backdrop-blur-md border border-[#E5D7CC] rounded-2xl p-4 sm:p-5 shadow-[0_14px_38px_rgba(52,32,28,0.14)] transition-all">
              {/* Top row: Guest Identity + Affinity Tier + Soft Petal Patience Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EFE4DC]">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#7D6862]">
                  <span className="font-display text-lg font-bold text-[#2B1F1D]">
                    {order.guestName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#5A4742]">{order.roleTitle}</span>
                  <span aria-hidden="true">·</span>
                  <span>{order.occasion}</span>
                  {order.affinityTier === 'bestie' ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#C7496C]">
                        <Heart className="w-3 h-3 fill-current" />
                        闺蜜熟客
                      </span>
                    </>
                  ) : order.affinityTier === 'regular' ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#C7496C]">常客</span>
                    </>
                  ) : null}
                </div>

                <div className="flex items-center gap-2 text-xs text-[#78635D]">
                  <Clock className="w-3.5 h-3.5 text-[#C7496C]" />
                  <span>耐心</span>
                  <div className="w-24 h-2 rounded-full bg-[#F1E6DF] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        patiencePct > 35 ? 'bg-[#6EA387]' : 'bg-[#D9637A]'
                      }`}
                      style={{ width: `${patiencePct}%` }}
                    />
                  </div>
                  <span className="tabular-nums w-8 text-right">{Math.ceil(patienceLeft)}s</span>
                </div>
              </div>

              {/* Dialogue Bubble Text */}
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#3E2F2C] my-3">
                “{order.dialogue}”
              </p>

              {/* Structured Order Requirement Note + Actions */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-2.5 border-t border-[#EFE4DC]">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-xs flex-1">
                  <div>
                    <div className="text-[11px] text-[#8A756E]">目标甲型</div>
                    <div className="font-semibold text-[#2E2220] mt-0.5">
                      {getShapeLabel(order.targetShape)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#8A756E]">色系意向</div>
                    <div className="flex items-center gap-1 mt-1">
                      {order.targetColorIds.slice(0, 4).map((cid) => {
                        const c = getColorById(cid);
                        return (
                          <span
                            key={cid}
                            title={c.name}
                            className="w-3.5 h-3.5 rounded-full border border-[#D4C3B8]"
                            style={{ backgroundColor: c.hex }}
                          />
                        );
                      })}
                      <span className="text-[11px] font-medium text-[#4A3834] truncate ml-0.5">
                        {order.isFreestyleTrustOrder
                          ? '自由发挥'
                          : order.colorFamilyLabel.split('·')[0]}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#8A756E]">工艺要点</div>
                    <div className="font-semibold text-[#2E2220] mt-0.5 truncate">
                      {[
                        order.targetFinish ? getFinishLabel(order.targetFinish) : null,
                        order.requireFrenchOrArt ? '法式/彩绘' : null,
                        order.requireGlitter ? '闪片' : null,
                        order.maxCharms !== undefined
                          ? `饰品≤${order.maxCharms}`
                          : order.minCharms > 0
                            ? `${order.requiredCharms.slice(0, 1).map(getCharmLabel)}×${order.minCharms}+`
                            : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || '自由涂刷 · UV 照灯'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#8A756E]">基础预算</div>
                    <div className="font-bold text-[#A57024] tabular-nums mt-0.5">
                      {order.baseBudget} 金币 + 小费
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => beginLeaveDecline(false)}
                    className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-white border border-[#E2D4C9] hover:bg-[#FAF2EB] text-xs font-medium text-[#6F5B55] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>礼貌婉拒</span>
                  </button>
                  <button
                    type="button"
                    onClick={onAcceptOrder}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#C7496C] hover:bg-[#AE3A5B] active:scale-[0.98] text-xs sm:text-sm font-semibold text-[#FFFDFB] shadow-sm transition-all cursor-pointer whitespace-nowrap"
                  >
                    <span>接单开工 · 进入美甲台</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="pointer-events-none px-4 py-2 rounded-xl bg-[#FFFDFB]/88 backdrop-blur-sm border border-[#E5D7CC] text-xs text-[#6B5650] shadow-xs">
              {motionPhase === 'leave'
                ? `${order.guestName}正迈步离开花窗门扉...`
                : '门外风铃轻响，一位客人正推门走近前台...'}
            </div>
          )
        ) : evaluation ? (
          /* LOBBY CHECKOUT REVEAL CARD */
          <div className="pointer-events-auto w-full max-w-[840px] bg-[#FFFDFB]/97 backdrop-blur-md border border-[#E5D7CC] rounded-2xl p-4 sm:p-5 shadow-[0_16px_42px_rgba(52,32,28,0.18)]">
            <div className="flex flex-col md:flex-row gap-4">
              {/* Left: Freshly painted HD manicure snapshot + Grade stamp */}
              <div className="relative w-full md:w-[216px] h-[148px] md:h-auto rounded-xl overflow-hidden border border-[#E5D7CC] bg-[#F6EFE9] shrink-0">
                <img
                  src={evaluation.snapshotDataUrl}
                  alt="本次交付美甲成品"
                  className="w-full h-full object-cover"
                />
                <div
                  className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg border text-sm font-bold shadow-sm tabular-nums ${gradeBadgeStyle(
                    evaluation.grade
                  )}`}
                >
                  {evaluation.grade} 级 · {evaluation.totalScore} 分
                </div>
              </div>

              {/* Right: Customer reaction, 4-dimension transparent rubric, earnings & EXP */}
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#7D6862]">
                      <span className="font-display text-base font-bold text-[#2B1F1D]">
                        {evaluation.revealedCritic ? '江小姐 · 匿名美甲测评师' : order.guestName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>验收结算</span>
                      {evaluation.promotedToBestie ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#C7496C]">晋升为闺蜜熟客！</span>
                        </>
                      ) : evaluation.promotedToRegular ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#C7496C]">晋升为常客！</span>
                        </>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[#9E6B24]">
                        <img src={CAREER_ASSETS.icons.coin} alt="" className="w-4 h-4 object-contain" />
                        +{evaluation.totalCoinsEarned}（含小费 {evaluation.tipEarned}）
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#7D4F9E]">
                        <TrendingUp className="w-3.5 h-3.5" />
                        经验 +{evaluation.expGained}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          evaluation.reputationDelta >= 0 ? 'text-[#B63C5F]' : 'text-[#8B756E]'
                        }`}
                      >
                        <img src={CAREER_ASSETS.icons.reputation} alt="" className="w-4 h-4 object-contain" />
                        {evaluation.reputationDelta >= 0
                          ? `+${evaluation.reputationDelta}`
                          : evaluation.reputationDelta}
                      </span>
                    </div>
                  </div>

                  {/* Auto Level-Up Banner */}
                  {evaluation.leveledUpTo && (
                    <div className="mt-2 px-3 py-1.5 rounded-lg bg-[#FDF3F6] border border-[#ECC8D4] text-xs font-semibold text-[#8C2842] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C7496C] shrink-0" />
                      <span>
                        店铺自动晋升 Lv.{evaluation.leveledUpTo}「
                        {getShopLevelSpec(evaluation.leveledUpTo).name}」—{' '}
                        {getShopLevelSpec(evaluation.leveledUpTo).decorHighlight}
                      </span>
                    </div>
                  )}

                  <p className="text-xs sm:text-sm text-[#40302D] leading-relaxed mt-1.5">
                    {evaluation.reactionQuote}
                  </p>

                  {/* 4-Dimension Score Breakdown */}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2.5 pt-2 border-t border-[#EFE4DC] text-xs">
                    {evaluation.dimensions.map((d) => (
                      <div key={d.id} className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[#5E4B46] truncate">
                          {d.passed ? (
                            <Check className="w-3.5 h-3.5 text-[#3B845E] shrink-0" />
                          ) : (
                            <X className="w-3.5 h-3.5 text-[#C75A6E] shrink-0" />
                          )}
                          <span className="truncate">{d.label}</span>
                        </span>
                        <span className="font-semibold text-[#2E2220] tabular-nums shrink-0">
                          {d.score}/{d.maxScore}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Special Bonuses / Social Post / Improvement Tips */}
                  {(evaluation.hiddenBonusLabel ||
                    evaluation.spaBonusPoints > 0 ||
                    evaluation.dualUvBonusPoints > 0 ||
                    evaluation.triggeredNextDayTrafficBoost > 0 ||
                    evaluation.tipsForImprovement.length > 0) && (
                    <div className="mt-2 space-y-1 text-[11px]">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        {evaluation.hiddenBonusLabel && (
                          <span className="font-semibold text-[#9E6B24]">
                            ✦ {evaluation.hiddenBonusLabel}
                          </span>
                        )}
                        {evaluation.triggeredNextDayTrafficBoost > 0 && (
                          <span className="font-semibold text-[#2F7552]">
                            指尖社区打卡生效：明日额外客流 +{evaluation.triggeredNextDayTrafficBoost} 位
                          </span>
                        )}
                        {evaluation.spaBonusPoints > 0 && (
                          <span className="text-[#2F7552]">
                            手部护理 +{evaluation.spaBonusPoints}
                          </span>
                        )}
                        {evaluation.dualUvBonusPoints > 0 && (
                          <span className="text-[#6F4EA8]">
                            设备亮泽 +{evaluation.dualUvBonusPoints}
                          </span>
                        )}
                      </div>
                      {evaluation.tipsForImprovement.length > 0 && (
                        <div className="text-[#8B6F68]">
                          可优化点：{evaluation.tipsForImprovement.join('；')}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFE4DC]">
                  <span className="text-[11px] text-[#836E68]">
                    {evaluation.grade === 'S'
                      ? '本件 S 级作品已自动收录至「指尖花语作品集」'
                      : '继续提升甲型、色系与照灯完成度，冲击 S 级高额小费'}
                  </span>
                  <button
                    type="button"
                    disabled={motionPhase === 'leave'}
                    onClick={beginLeaveCheckout}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#C7496C] hover:bg-[#AE3A5B] disabled:opacity-60 text-xs sm:text-sm font-semibold text-[#FFFDFB] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{isLastGuestToday ? '收款 · 今日打烊盘账' : '收款 · 迎接下一位'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
