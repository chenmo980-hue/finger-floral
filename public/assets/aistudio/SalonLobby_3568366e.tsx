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