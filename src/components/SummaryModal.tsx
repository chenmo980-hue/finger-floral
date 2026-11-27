import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Coins, Download, Info, RotateCcw } from 'lucide-react';
import { EvaluationBreakdown, SalonOrder } from '../game/types';

interface SummaryModalProps {
  order: SalonOrder;
  evaluation: EvaluationBreakdown;
  hasNextOrder: boolean;
  onNextOrder: () => void;
  onRetryOrder: () => void;
  onDownloadSnapshot: (dataUrl: string) => void;
  onReturnTitle: () => void;
}

export const SummaryModal: React.FC<SummaryModalProps> = ({
  order,
  evaluation,
  hasNextOrder,
  onNextOrder,
  onRetryOrder,
  onDownloadSnapshot,
  onReturnTitle,
}) => {
  const [avatarErr, setAvatarErr] = useState(false);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#221715]/55"
      role="dialog"
      aria-modal="true"
      aria-label="美甲作品评分报告"
    >
      <div className="w-full max-w-2xl bg-[#FFFDFB] border border-[#E5D7CC] rounded-2xl shadow-xl overflow-hidden">
        <div className="p-6 sm:p-7 space-y-5">
          {/* Header: Guest reaction + Stars & Score */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE5DD] pb-4">
            <div className="flex items-center gap-3.5">
              {!avatarErr ? (
                <img
                  src={order.avatarUrl}
                  alt={order.guestName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarErr(true)}
                  className="w-13 h-13 rounded-xl object-cover border border-[#E5D7CC]"
                />
              ) : (
                <div className="w-13 h-13 rounded-xl bg-[#F4E3E8] flex items-center justify-center font-semibold text-[#9E4560]">
                  {order.guestName.slice(0, 1)}
                </div>
              )}
              <div>
                <div className="text-xs text-[#816B65]">
                  {order.guestName} · {order.occasion}
                </div>
                <h2 className="font-display text-2xl font-bold text-[#2B1F1D]">
                  {evaluation.stars === 3
                    ? '完美定格 · 沙龙主推作品'
                    : evaluation.stars === 2
                      ? '优雅出众 · 客人口碑佳作'
                      : '初具雏形 · 还可继续精修'}
                </h2>
              </div>
            </div>

            <div className="flex flex-col items-end">
              {/* Custom gold SVG stars */}
              <div className="flex items-center gap-1" aria-label={`${evaluation.stars} 星评价`}>
                {[1, 2, 3].map((s) => (
                  <svg key={s} viewBox="0 0 24 24" className="w-6 h-6">
                    <path
                      d="M12 2.5 L14.9 8.4 L21.4 9.3 L16.7 13.9 L17.8 20.4 L12 17.3 L6.2 20.4 L7.3 13.9 L2.6 9.3 L9.1 8.4 Z"
                      fill={s <= evaluation.stars ? '#D7A348' : '#ECE3DB'}
                      stroke={s <= evaluation.stars ? '#B9842C' : '#D9CEC5'}
                      strokeWidth="1"
                    />
                  </svg>
                ))}
              </div>
              <div className="flex items-center gap-2.5 mt-1 text-sm tabular-nums">
                <span className="font-bold text-[#2B1F1D]">
                  {evaluation.totalScore} 分
                  {evaluation.handCareBonus > 0 && (
                    <span className="ml-1 text-xs font-semibold text-[#2E7D55]">
                      (含护理 +{evaluation.handCareBonus})
                    </span>
                  )}
                </span>
                <span className="text-[#D4C3B6]" aria-hidden="true">|</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#9A6D29]">
                  <Coins className="w-3.5 h-3.5 text-[#C89742]" />+{evaluation.coinsEarned}
                </span>
              </div>
            </div>
          </div>

          {/* Middle 2-Column Split: Snapshot Preview + Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
            <div className="space-y-2.5">
              <div className="rounded-xl overflow-hidden border border-[#E7DAD0] bg-[#F5EFE9] aspect-[16/10]">
                <img
                  src={evaluation.snapshotDataUrl}
                  alt="完成的美甲作品快照"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-xs leading-relaxed text-[#5C4944] italic">{evaluation.comment}</p>
            </div>

            <div className="space-y-2.5">
              {evaluation.details.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 py-2 border-b border-[#F2EAE3] last:border-b-0 text-xs"
                >
                  <div className="flex items-center gap-2 text-[#4D3B37]">
                    {item.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#2F855A] shrink-0" />
                    ) : (
                      <Info className="w-4 h-4 text-[#B7791F] shrink-0" />
                    )}
                    <span>{item.label}</span>
                  </div>
                  <span className="font-semibold text-[#2E2220] tabular-nums whitespace-nowrap">
                    {item.valueText}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDownloadSnapshot(evaluation.snapshotDataUrl)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E0D2C6] text-xs font-medium text-[#4D3B37] hover:bg-[#FAF2EB] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>保存美甲大片</span>
              </button>
              <button
                type="button"
                onClick={onRetryOrder}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E0D2C6] text-xs font-medium text-[#4D3B37] hover:bg-[#FAF2EB] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重新绘制</span>
              </button>
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onReturnTitle}
                className="px-3.5 py-2.5 rounded-xl text-xs font-medium text-[#75605A] hover:text-[#2E2220] transition-colors cursor-pointer whitespace-nowrap"
              >
                返回主页
              </button>
              <button
                type="button"
                onClick={onNextOrder}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{hasNextOrder ? '接待下一位客人' : '再开一轮营业'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
