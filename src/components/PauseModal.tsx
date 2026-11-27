import React from 'react';
import { Home, Play, RotateCcw, Sparkles, Store } from 'lucide-react';
import { BgmTrackId } from '../game/audio';
import { GameMode } from '../game/types';
import { BgmSwitcherPanel } from './BgmSwitcherPanel';

interface PauseModalProps {
  mode: GameMode;
  isCareerMode?: boolean;
  bgmTrack: BgmTrackId;
  bgmEnabled: boolean;
  bgmVolume: number;
  muted: boolean;
  onSelectBgmTrack: (track: BgmTrackId) => void;
  onToggleBgm: () => void;
  onChangeBgmVolume: (volume: number) => void;
  onToggleMute: () => void;
  onResume: () => void;
  onSwitchMode: (mode: GameMode) => void;
  onReturnLobby?: () => void;
  onResetNails: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  mode,
  isCareerMode = false,
  bgmTrack,
  bgmEnabled,
  bgmVolume,
  muted,
  onSelectBgmTrack,
  onToggleBgm,
  onChangeBgmVolume,
  onToggleMute,
  onResume,
  onSwitchMode,
  onReturnLobby,
  onResetNails,
  onReturnTitle,
}) => {
  const otherMode: GameMode = mode === 'ORDERS' ? 'FREE' : 'ORDERS';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#221715]/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="设置与暂停菜单"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto salon-scroll bg-[#FFFDFB] border border-[#E5D7CC] rounded-2xl shadow-xl p-6 space-y-5">
        <div className="space-y-1">
          <div className="text-xs text-[#846F68]">
            {isCareerMode ? '指尖花语 · 门窗迎客养成' : '指尖花语 · 经典美甲工坊'}
          </div>
          <h2 className="font-display text-2xl font-bold text-[#2B1F1D]">设置与暂停</h2>
        </div>

        {/* Light-Music Theme Switcher & Volume Section */}
        <div className="pt-1 pb-4 border-b border-[#EFE4DC]">
          <BgmSwitcherPanel
            bgmTrack={bgmTrack}
            bgmEnabled={bgmEnabled}
            bgmVolume={bgmVolume}
            muted={muted}
            onSelectTrack={onSelectBgmTrack}
            onToggleBgm={onToggleBgm}
            onChangeBgmVolume={onChangeBgmVolume}
            onToggleMute={onToggleMute}
          />
        </div>

        {/* Primary & Secondary Actions */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#C7496C] hover:bg-[#AE3A5B] text-[#FFFDFB] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4" />
            <span>继续美甲</span>
          </button>

          {isCareerMode && onReturnLobby ? (
            <button
              type="button"
              onClick={onReturnLobby}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFFDFB] border border-[#E2D4C9] hover:bg-[#FAF2EB] text-[#3B2C29] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Store className="w-4 h-4 text-[#C7496C]" />
              <span>返回前台迎客</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSwitchMode(otherMode)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFFDFB] border border-[#E2D4C9] hover:bg-[#FAF2EB] text-[#3B2C29] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#C59648]" />
              <span>{otherMode === 'FREE' ? '切换到自由创作工坊' : '切换到客单挑战模式'}</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onResetNails}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#FFFDFB] border border-[#E2D4C9] hover:bg-[#FAF2EB] text-[#3B2C29] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>卸甲重画</span>
            </button>

            <button
              type="button"
              onClick={onReturnTitle}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#FFFDFB] border border-[#E2D4C9] hover:bg-[#FAF2EB] text-[#6B5650] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5" />
              <span>返回主界面</span>
            </button>
          </div>
        </div>

        <p className="text-[11px] text-center text-[#8B7670]">
          快捷键：1–5 聚焦手指 · 0 返回全手 · P 切换手势 · U 照灯 · Ctrl+Z 撤回 · Esc 设置/暂停
        </p>
      </div>
    </div>
  );
};
