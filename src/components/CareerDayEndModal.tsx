import React from 'react';
import { ChevronRight, Moon, Store } from 'lucide-react';
import { CAREER_ASSETS, getShopLevelSpec } from '../game/careerData';
import { CareerSaveState, DaySummaryRecord } from '../game/careerTypes';

interface CareerDayEndModalProps {
  save: CareerSaveState;
  summary: DaySummaryRecord;
  onOpenShop: () => void;
  onStartNextDay: () => void;
}

export const CareerDayEndModal: React.FC<CareerDayEndModalProps> = ({
  save,
  summary,
  onOpenShop,
  onStartNextDay,
}) => {
  const levelSpec = getShopLevelSpec(save.shopLevel);
  const totalDayRevenue = summary.baseCoins + summary.tipCoins;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#281C1A]/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-[560px] bg-[#FFFDFB] border border-[#E5D7CC] rounded-2xl p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EFE4DC]">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#8C6D64]">
              <Moon className="w-3.5 h-3.5 text-[#C7496C]" />
              <span>日终打烊盘账</span>
              <span aria-hidden="true">·</span>
              <span>
                Lv.{save.shopLevel} {levelSpec.name}
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#2B1F1D] mt-1">
              第 {summary.day} 天营业圆满收官
            </h2>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#8B756E]">当前樱花金币</div>
            <div className="inline-flex items-center gap-1 text-lg font-bold text-[#9E6B24] tabular-nums">
              <img src={CAREER_ASSETS.icons.coin} alt="" className="w-5 h-5 object-contain" />
              <span>{save.coins}</span>
            </div>
          </div>
        </div>

        {/* Quantitative Day Metrics (4 columns: Served, Revenue, EXP, Reputation) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 py-1">
          <div>
            <div className="text-xs text-[#87726B]">今日接待</div>
            <div className="text-xl font-bold text-[#2E2220] tabular-nums mt-0.5">
              {summary.servedCount} 位
            </div>
            <div className="text-[11px] text-[#8A756E] tabular-nums">
              S 评 {summary.sCount} · A 评 {summary.aCount}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#87726B]">今日总营收</div>
            <div className="text-xl font-bold text-[#9E6B24] tabular-nums mt-0.5">
              +{totalDayRevenue}
            </div>
            <div className="text-[11px] text-[#8A756E] tabular-nums">
              含小费 +{summary.tipCoins}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#87726B]">获得经验</div>
            <div className="text-xl font-bold text-[#7D4F9E] tabular-nums mt-0.5">
              +{summary.expEarned}
            </div>
            <div className="text-[11px] text-[#8A756E] tabular-nums">
              {levelSpec.expToNext > 0 ? `距下级 ${save.exp}/${levelSpec.expToNext}` : '已达满级'}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#87726B]">口碑净增</div>
            <div className="text-xl font-bold text-[#B63C5F] tabular-nums mt-0.5">
              {summary.reputationGained >= 0
                ? `+${summary.reputationGained}`
                : summary.reputationGained}
            </div>
            <div className="text-[11px] text-[#8A756E] tabular-nums">
              累计口碑 {save.reputation}
            </div>
          </div>
        </div>

        {/* Highlights & Tomorrow Traffic Forecast */}
        <div className="border-t border-[#EFE4DC] pt-3.5 space-y-1.5 text-xs text-[#594641]">
          {summary.leveledUpTo && (
            <div className="font-semibold text-[#8C2842]">
              ✦ 店铺今日晋升至 Lv.{summary.leveledUpTo}「{getShopLevelSpec(summary.leveledUpTo).name}」！
            </div>
          )}
          {summary.highlights.length > 0 ? (
            summary.highlights.map((h, i) => <div key={i}>• {h}</div>)
          ) : (
            <div>• 今日晚霞温柔，风铃声渐渐平息，整理好色胶与工具，期待明日阳光洒落。</div>
          )}
          {summary.nextDayExtraGuests > 0 && (
            <div className="font-semibold text-[#C7496C]">
              ✦ 社交打卡发酵：明日已预约额外客流 +{summary.nextDayExtraGuests} 位！
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenShop}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#E2D4C9] hover:bg-[#FAF2EB] text-xs sm:text-sm font-semibold text-[#3C2D2A] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Store className="w-4 h-4 text-[#C7496C]" />
            <span>去进货装潢</span>
          </button>
          <button
            type="button"
            onClick={onStartNextDay}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#C7496C] hover:bg-[#AE3A5B] text-xs sm:text-sm font-semibold text-[#FFFDFB] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>开启第 {summary.day + 1} 天营业</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
