import React, { useEffect } from 'react';
import { Settings, X } from 'lucide-react';
import { BgmTrackId } from '../game/audio';
import { BgmSwitcherPanel } from './BgmSwitcherPanel';

interface SettingsModalProps {
  bgmTrack: BgmTrackId;
  bgmEnabled: boolean;
  bgmVolume: number;
  muted: boolean;
  onSelectTrack: (track: BgmTrackId) => void;
  onToggleBgm: () => void;
  onChangeBgmVolume: (volume: number) => void;
  onToggleMute: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  bgmTrack,
  bgmEnabled,
  bgmVolume,
  muted,
  onSelectTrack,
  onToggleBgm,
  onChangeBgmVolume,
  onToggleMute,
  onClose,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#221715]/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="声音与背景音乐设置"
    >
      <div className="w-full max-w-md bg-[#FFFDFB] border border-[#E5D7CC] rounded-2xl shadow-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EFE4DC]">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs text-[#846F68]">
              <Settings className="w-3.5 h-3.5 text-[#C7496C]" />
              <span>指尖花语 · 氛围设置</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#2B1F1D]">背景音乐与声音</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置"
            className="p-1.5 rounded-lg text-[#7A655F] hover:bg-[#F5ECE5] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <BgmSwitcherPanel
          bgmTrack={bgmTrack}
          bgmEnabled={bgmEnabled}
          bgmVolume={bgmVolume}
          muted={muted}
          onSelectTrack={onSelectTrack}
          onToggleBgm={onToggleBgm}
          onChangeBgmVolume={onChangeBgmVolume}
          onToggleMute={onToggleMute}
        />

        <div className="pt-1 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            完成设置
          </button>
        </div>
      </div>
    </div>
  );
};
