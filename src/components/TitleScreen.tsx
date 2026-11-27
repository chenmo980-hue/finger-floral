import React, { useEffect, useState } from 'react';
import { RotateCcw, Settings, Sparkles, Store, Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../game/catalog';
import { CAREER_ASSETS, getShopLevelSpec } from '../game/careerData';
import { CareerSaveState } from '../game/careerTypes';
import { GameMode } from '../game/types';
import { ArInteractivePreview } from './ArInteractivePreview';

interface TitleScreenProps {
  careerSave: CareerSaveState | null;
  onStartCareer: (reset?: boolean) => void;
  onStartClassic: (mode: GameMode) => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  careerSave,
  onStartCareer,
  onStartClassic,
  muted,
  onToggleMute,
  onOpenSettings,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInteractiveTarget =
        target &&
        (target.tagName === 'BUTTON' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      const inDialog = Boolean(target?.closest('[role="dialog"]'));
      if (inDialog || isInteractiveTarget) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartCareer(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStartCareer]);

  const levelSpec = careerSave ? getShopLevelSpec(careerSave.shopLevel) : null;

  return (
    <div className="relative w-screen min-h-screen lg:h-screen overflow-y-auto lg:overflow-hidden bg-[#F6EFE8] select-none">
      {/* Atmospheric generated key-art backdrop */}
      {!imgFailed ? (
        <img
          src={ASSETS.titleBackdrop}
          alt="阳光洒落的法式美甲工坊桌面"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-left"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 25% 55%, #F2D8DF 0%, #F6EFE8 55%, #EFE4D8 100%)',
          }}
        />
      )}

      {/* Subtle warm editorial scrim to guarantee crisp WCAG AA contrast across both columns */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(250,244,238,0.22) 0%, rgba(250,244,238,0.52) 45%, rgba(252,247,242,0.92) 72%, rgba(253,249,245,0.97) 100%)',
        }}
      />

      {/* Quiet top-right settings & audio controls */}
      <div className="absolute top-5 right-6 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="音乐与声音设置"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FFFDFB] border border-[#E4D6CB] text-[#4C3B37] text-xs font-medium hover:bg-[#FAF2EC] transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4 text-[#C7496C]" />
          <span className="whitespace-nowrap">音乐设置</span>
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? '开启音效' : '静音'}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#FFFDFB] border border-[#E4D6CB] text-[#4C3B37] text-xs font-medium hover:bg-[#FAF2EC] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span className="whitespace-nowrap">{muted ? '已静音' : '音效开'}</span>
        </button>
      </div>

      {/* Balanced 2-Column Editorial Stage: Virtualized AR Interactive Preview (Left) + Brand Lockup & CTAs (Right) */}
      <div className="relative z-10 min-h-screen lg:h-full w-full max-w-[1360px] mx-auto px-6 sm:px-10 lg:px-16 py-16 lg:py-8 grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-12">
        {/* Left Column: Virtualized AR Hand & Dynamic Close-Up Nail Flip Showcase */}
        <div className="lg:col-span-6 flex items-center justify-center lg:justify-start order-2 lg:order-1">
          <ArInteractivePreview />
        </div>

        {/* Right Column: Main Title Lockup & Actions */}
        <div className="lg:col-span-6 flex items-center justify-center lg:justify-end order-1 lg:order-2">
          <div className="w-full max-w-md flex flex-col items-start text-left">
            {/* Bespoke inline SVG boutique emblem & calligraphic title lockup */}
            <svg
              viewBox="0 0 380 148"
              className="w-full max-w-[360px] h-auto mb-2.5 overflow-visible"
              role="img"
              aria-label="指尖花语 美甲工坊"
            >
              {/* Delicate gold-rose hairline arch & botanical blossom motif */}
              <path
                d="M 8 28 Q 52 6 102 22"
                fill="none"
                stroke="#C59858"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              <g transform="translate(116, 20)">
                <circle cx="0" cy="-6" r="3.6" fill="#E8A2B6" />
                <circle cx="5.7" cy="-1.8" r="3.6" fill="#F2BAC9" />
                <circle cx="3.5" cy="4.8" r="3.6" fill="#E8A2B6" />
                <circle cx="-3.5" cy="4.8" r="3.6" fill="#F2BAC9" />
                <circle cx="-5.7" cy="-1.8" r="3.6" fill="#E8A2B6" />
                <circle cx="0" cy="0" r="2.2" fill="#D5A65A" />
              </g>
              <path
                d="M 130 22 Q 186 28 242 22"
                fill="none"
                stroke="#D8C2B3"
                strokeWidth="1"
                strokeLinecap="round"
              />

              {/* Main Display Title */}
              <text
                x="4"
                y="92"
                fill="#2B1F1D"
                style={{
                  fontFamily: "'Noto Serif SC', Georgia, serif",
                  fontSize: '58px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                }}
              >
                指尖花语
              </text>

              {/* Refined English atelier subtitle */}
              <text
                x="8"
                y="128"
                fill="#8D6E66"
                style={{
                  fontFamily: "'Cormorant Garamond', Georgia, serif",
                  fontSize: '20px',
                  fontWeight: 600,
                  fontStyle: 'italic',
                  letterSpacing: '0.14em',
                }}
              >
                Vernis Atelier · 门窗迎客沙龙
              </text>
            </svg>

            <p className="text-[14.5px] leading-relaxed text-[#5F4D49] mb-6 max-w-sm">
              推开樱花木门迎接慕名而来的客人，亲手修剪甲型、调色晕染与点缀猫眼珍珠，随经验自动晋升十级花语沙龙，珍藏每一幅 S 级高定作品。
            </p>

            {/* Primary Focal CTA: New Combined Career Mode (门窗迎客养成) */}
            <div className="w-full space-y-2.5 mb-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onStartCareer(false)}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#C7496C] hover:bg-[#AE3A5B] active:scale-[0.98] text-[#FFFDFB] text-[15px] font-semibold tracking-wide transition-all shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <Store className="w-4 h-4 shrink-0" />
                  <span>
                    {careerSave
                      ? `继续营业 · 第 ${careerSave.day} 天`
                      : '开始营业 · 门窗迎客养成'}
                  </span>
                </button>

                {careerSave && (
                  <button
                    type="button"
                    onClick={() => onStartCareer(true)}
                    title="清空当前经营存档，从第 1 天 Lv.1 重新开店"
                    className="inline-flex items-center gap-1.5 px-3.5 py-3.5 rounded-xl bg-[#FFFDFB] hover:bg-[#FAF1EA] text-[#6B5650] border border-[#E2D4C8] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>重开新档</span>
                  </button>
                )}
              </div>

              {careerSave && levelSpec ? (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6E5953] tabular-nums">
                  <span className="font-semibold text-[#3C2C29]">
                    Lv.{careerSave.shopLevel} {levelSpec.name}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#9E6B24] font-medium">
                    <img
                      src={CAREER_ASSETS.icons.coin}
                      alt=""
                      className="w-3.5 h-3.5 object-contain"
                    />
                    {careerSave.coins}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#B04565] font-medium">
                    <img
                      src={CAREER_ASSETS.icons.reputation}
                      alt=""
                      className="w-3.5 h-3.5 object-contain"
                    />
                    {careerSave.reputation} 口碑
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>已接待 {careerSave.totalServed} 位客人</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#7D6862]">
                  <span>门窗迎客与昼夜光影</span>
                  <span aria-hidden="true">·</span>
                  <span>十级成长与 20 件装潢道具</span>
                  <span aria-hidden="true">·</span>
                  <span>常客闺蜜与四维评分</span>
                </div>
              )}
            </div>

            {/* Standalone Entry for the Original Classic Project */}
            <div className="w-full pt-4 border-t border-[#E4D6CB] space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#7D6862]">
                <Sparkles className="w-3.5 h-3.5 text-[#C59648]" />
                <span>经典美甲工坊 · 独立入口</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onStartClassic('ORDERS')}
                  className="px-4 py-2.5 rounded-xl bg-[#FFFDFB] hover:bg-[#FAF1EA] active:scale-[0.98] text-[#352725] border border-[#DECFC3] text-sm font-medium transition-all cursor-pointer whitespace-nowrap"
                >
                  经典客单挑战
                </button>
                <button
                  type="button"
                  onClick={() => onStartClassic('FREE')}
                  className="px-4 py-2.5 rounded-xl bg-[#FFFDFB] hover:bg-[#FAF1EA] active:scale-[0.98] text-[#352725] border border-[#DECFC3] text-sm font-medium transition-all cursor-pointer whitespace-nowrap"
                >
                  自由创作工坊
                </button>
              </div>
              <p className="text-[11px] text-[#8A746D]">
                保留原有 5 位预约客单、配色实验室、喷笔与季节贴纸完整独立体验
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Single flat control-hint line at bottom */}
      <div className="hidden lg:flex absolute bottom-4 inset-x-0 z-10 justify-end pr-16 pointer-events-none">
        <p className="text-xs text-[#7A655F] tracking-wide">
          点击左侧 AR 手指预览涂层翻转 · Enter 开始门窗迎客营业 · 1–5 切换手指 · P 切换手势 · U 照灯固化
        </p>
      </div>
    </div>
  );
};
