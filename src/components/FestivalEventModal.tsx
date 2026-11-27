import React from 'react';
import { BookOpen, Gift, X } from 'lucide-react';
import { CharmMiniIcon } from './AtelierHUD';
import { getSeasonalStickerById } from '../game/catalog';
import {
  CharmType,
  FestivalEventConfig,
  MeteorologicalSeason,
  SeasonalDropResult,
  SeasonalStickerCollection,
} from '../game/types';
import { SEASON_OPTIONS } from '../game/weatherSystem';

interface FestivalEventModalProps {
  event: FestivalEventConfig;
  activeSeason: MeteorologicalSeason;
  seasonalCollection: SeasonalStickerCollection;
  latestDrop: SeasonalDropResult | null;
  onSwitchSeason: (season: MeteorologicalSeason) => void;
  onRollFestivalDrop: (season: MeteorologicalSeason) => void;
  onEquipCharm: (charm: CharmType) => void;
  onOpenFestivalAlbum: () => void;
  onClose: () => void;
}

export const FestivalEventModal: React.FC<FestivalEventModalProps> = ({
  event,
  activeSeason,
  seasonalCollection,
  latestDrop,
  onSwitchSeason,
  onRollFestivalDrop,
  onEquipCharm,
  onOpenFestivalAlbum,
  onClose,
}) => {
  const featuredItems = event.featuredStickerIds
    .map((id) => getSeasonalStickerById(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const ownedFeaturedCount = featuredItems.filter(
    (item) => (seasonalCollection[item.id] ?? 0) > 0
  ).length;

  const isLatestFromThisFestival =
    latestDrop !== null && event.featuredStickerIds.includes(latestDrop.sticker.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#231917]/38 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="festival-event-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[520px] bg-[#FFFDFB] border border-[#E5D7CC] rounded-2xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Soft Seasonal Editorial Header */}
        <div
          className="px-6 pt-5 pb-4 border-b"
          style={{
            backgroundColor: event.softBgHex,
            borderColor: event.borderHex,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[#7D665F]">
                <span className="font-semibold" style={{ color: event.accentHex }}>
                  {event.seasonLabel}节气切换
                </span>
                <span aria-hidden="true">·</span>
                <span>{event.eventPeriodLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  已收集 {ownedFeaturedCount}/{featuredItems.length}
                </span>
              </div>
              <h2
                id="festival-event-title"
                className="mt-1.5 text-xl font-semibold text-[#2E2220] tracking-tight"
                style={{ fontFamily: "'Noto Serif SC', 'Playfair Display', serif" }}
              >
                {event.eventTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#64504A]">{event.tagline}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭节日活动提示"
              className="p-1.5 rounded-lg text-[#7A655E] hover:bg-white/70 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 4-Season Interactive Preview Bar */}
          <div
            className="grid grid-cols-4 gap-1.5 mt-4 p-1 rounded-xl bg-white/75 border border-[#E9DCD2]"
            role="group"
            aria-label="切换季节与节日活动"
          >
            {SEASON_OPTIONS.map((opt) => {
              const isCurrent = opt.id === activeSeason;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSwitchSeason(opt.id)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 ${
                    isCurrent
                      ? 'bg-[#2E2220] text-[#FFFDFB] shadow-xs'
                      : 'text-[#5E4A44] hover:bg-[#F5ECE5]'
                  }`}
                >
                  <span>{opt.name}</span>
                  <span
                    className={`text-[10px] ${
                      isCurrent ? 'text-[#F3CFD9]' : 'text-[#907B73]'
                    }`}
                  >
                    {opt.festivalShort}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body: Activity Copy & Featured Limited Charms */}
        <div className="px-6 py-5 space-y-4">
          <p className="text-xs leading-relaxed text-[#5C4943]">{event.description}</p>

          <div>
            <div className="flex items-center justify-between text-xs text-[#7D665F] mb-2.5">
              <span className="font-semibold text-[#2E2220]">
                本期「节日限定」主打饰品
              </span>
              <span>已解锁项可直接点击佩戴</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {featuredItems.map((item) => {
                const count = seasonalCollection[item.id] ?? 0;
                const unlocked = count > 0;
                const justDropped =
                  isLatestFromThisFestival && latestDrop?.sticker.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (unlocked) {
                        onEquipCharm(item.id);
                        onClose();
                      } else {
                        onRollFestivalDrop(event.season);
                      }
                    }}
                    className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                      justDropped
                        ? 'border-[#C7496C] bg-[#FDF2F6]'
                        : unlocked
                          ? 'border-[#E6D9CE] bg-[#FAF6F1] hover:bg-[#F5ECE4]'
                          : 'border-dashed border-[#DFD1C6] bg-[#FAF7F4] hover:border-[#C9B3A4]'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-xl border border-[#E9DDD3] bg-white flex items-center justify-center shrink-0 ${
                        unlocked ? '' : 'opacity-70'
                      }`}
                    >
                      <CharmMiniIcon type={item.id} className="w-7 h-7 shrink-0" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#2E2220] truncate">
                          {item.name}
                        </span>
                        <span
                          className="text-[11px] font-medium tabular-nums shrink-0"
                          style={{ color: unlocked ? event.accentHex : '#8B766E' }}
                        >
                          {unlocked ? `已拥有 ×${count}` : '待解锁'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#8B766E]">
                        {item.festivalName} · {item.rarityLabel}
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-[#6A554E] line-clamp-2">
                        {item.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {isLatestFromThisFestival && latestDrop && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#2E2220] text-[#FFFDFB] text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <CharmMiniIcon type={latestDrop.sticker.id} className="w-5 h-5 shrink-0" />
                <span className="truncate">
                  已获得「{latestDrop.sticker.name}」并自动装备至饰品工具
                </span>
              </div>
              <span className="text-[#F5CE78] font-semibold shrink-0 tabular-nums">
                {latestDrop.isNew ? '新收录' : `×${latestDrop.totalOwned}`}
              </span>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#EFE5DC]">
            <button
              type="button"
              onClick={() => {
                onOpenFestivalAlbum();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2D4C9] bg-white text-xs font-medium text-[#4E3B36] hover:bg-[#FAF2EB] transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>查看节日限定图鉴</span>
            </button>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#7A655E] hover:bg-[#F5ECE5] transition-colors cursor-pointer whitespace-nowrap"
              >
                稍后再看
              </button>
              <button
                type="button"
                onClick={() => onRollFestivalDrop(event.season)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-sm transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: event.accentHex }}
              >
                <Gift className="w-3.5 h-3.5" />
                <span>开启{event.festivalName}限定礼盒</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
