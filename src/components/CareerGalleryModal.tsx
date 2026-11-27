import React from 'react';
import { Award, Download, X } from 'lucide-react';
import { CareerSaveState } from '../game/careerTypes';

interface CareerGalleryModalProps {
  save: CareerSaveState;
  onDownload: (dataUrl: string) => void;
  onClose: () => void;
}

export const CareerGalleryModal: React.FC<CareerGalleryModalProps> = ({
  save,
  onDownload,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#281C1A]/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-[900px] max-h-[86vh] flex flex-col bg-[#FFFDFB] border border-[#E5D7CC] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#EFE4DC]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#2B1F1D]">指尖花语作品集</h2>
            <p className="text-xs text-[#7B6660] mt-0.5">
              自动珍藏你的 S 级高定美甲实拍 · 已获得 {save.unlockedBadges.length} 枚沙龙荣誉勋章
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭作品集"
            className="p-1.5 rounded-lg text-[#7A655F] hover:bg-[#F5ECE5] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 salon-scroll space-y-5">
          {save.unlockedBadges.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 pb-4 border-b border-[#EFE4DC] text-xs">
              <span className="font-semibold text-[#5E4B46]">已解锁荣誉勋章：</span>
              {save.unlockedBadges.map((b) => (
                <span key={b} className="inline-flex items-center gap-1 font-semibold text-[#9E6B24]">
                  <Award className="w-3.5 h-3.5 text-[#C6923A]" />
                  {b}
                </span>
              ))}
            </div>
          )}

          {save.gallery.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#86716B]">
              完成客单并获得 <span className="font-semibold text-[#C7496C]">S 级评价</span> 后，你的美甲高清实拍将自动珍藏于此。
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {save.gallery.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-[#E6D9CE] bg-white overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-[#F5ECE5] overflow-hidden">
                    <img
                      src={entry.snapshotDataUrl}
                      alt={`${entry.guestName} · ${entry.occasion}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#2E2220] truncate">
                        {entry.guestName} · {entry.occasion}
                      </div>
                      <div className="text-[11px] text-[#836E68] tabular-nums mt-0.5">
                        第 {entry.day} 天 · {entry.grade} 级 · {entry.score} 分
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDownload(entry.snapshotDataUrl)}
                      aria-label="下载高清美甲大片"
                      className="p-2 rounded-lg border border-[#E5D7CC] text-[#5B4742] hover:bg-[#FAF1EA] transition-colors cursor-pointer shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
