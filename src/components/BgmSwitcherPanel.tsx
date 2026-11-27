import React from 'react';
import { Check, Coffee, Flower2, Music, PartyPopper, Volume2, VolumeX } from 'lucide-react';
import { BGM_TRACKS, BgmTrackId } from '../game/audio';

interface BgmSwitcherPanelProps {
  bgmTrack: BgmTrackId;
  bgmEnabled: boolean;
  bgmVolume: number;
  muted: boolean;
  onSelectTrack: (track: BgmTrackId) => void;
  onToggleBgm: () => void;
  onChangeBgmVolume: (volume: number) => void;
  onToggleMute: () => void;
}

function TrackThemeIcon({ trackId, active }: { trackId: BgmTrackId; active: boolean }) {
  const cls = `w-4 h-4 shrink-0 ${active ? 'text-[#C7496C]' : 'text-[#8B726A]'}`;
  if (trackId === 'sakura-grove') return <Flower2 className={cls} />;
  if (trackId === 'serene-afternoon') return <Coffee className={cls} />;
  return <PartyPopper className={cls} />;
}

export const BgmSwitcherPanel: React.FC<BgmSwitcherPanelProps> = ({
  bgmTrack,
  bgmEnabled,
  bgmVolume,
  muted,
  onSelectTrack,
  onToggleBgm,
  onChangeBgmVolume,
  onToggleMute,
}) => {
  const isActivelyPlaying = bgmEnabled && !muted && bgmVolume > 0;
  const volumePct = Math.round(bgmVolume * 100);

  return (
    <div className="space-y-3">
      {/* Header row: Label + BGM On/Off toggle */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#3C2C29]">
          <Music className="w-3.5 h-3.5 text-[#C7496C] shrink-0" />
          <span>背景轻音乐</span>
        </div>

        <button
          type="button"
          onClick={onToggleBgm}
          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
            bgmEnabled && !muted
              ? 'bg-[#FDF1F5] border-[#E7B4C4] text-[#9E3252]'
              : 'bg-[#F8F3EE] border-[#E4D7CC] text-[#7A655E] hover:text-[#3C2C29]'
          }`}
        >
          {bgmEnabled && !muted ? '播放中 · 点击关闭' : '已关闭 · 点击开启'}
        </button>
      </div>

      {/* 3 Selectable Light-Music Theme Options */}
      <div className="space-y-2" role="radiogroup" aria-label="背景音乐主题">
        {BGM_TRACKS.map((track) => {
          const selected = bgmTrack === track.id;
          const activeNow = selected && isActivelyPlaying;
          return (
            <button
              key={track.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelectTrack(track.id)}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                selected
                  ? 'bg-[#FFF5F8] border-[#D98BA1]'
                  : 'bg-[#FFFDFB] border-[#E8DCD2] hover:bg-[#FAF3EC]'
              }`}
            >
              <div className="mt-0.5">
                <TrackThemeIcon trackId={track.id} active={selected} />
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-semibold truncate ${
                      selected ? 'text-[#8F2847]' : 'text-[#2E2220]'
                    }`}
                  >
                    {track.name}
                  </span>
                  <span className="text-[11px] text-[#8B756E] tabular-nums whitespace-nowrap shrink-0">
                    {activeNow ? '播放中' : track.tempoLabel}
                  </span>
                </div>
                <p className="text-[11.5px] text-[#6B5751] leading-snug">{track.subtitle}</p>
                <div className="text-[11px] text-[#937C75]">{track.instrumentsLabel}</div>
              </div>

              <div className="mt-1 shrink-0">
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center transition-colors ${
                    selected
                      ? 'bg-[#C7496C] text-white'
                      : 'border border-[#D5C4B8] bg-white text-transparent'
                  }`}
                >
                  <Check className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Volume Slider + Master Mute Row */}
      <div className="pt-2 border-t border-[#EFE4DC] flex items-center justify-between gap-3">
        <label className="flex-1 flex items-center gap-2.5 text-xs text-[#6B5751]">
          <span className="whitespace-nowrap shrink-0">音乐音量</span>
          <input
            type="range"
            min={0}
            max={100}
            step={2}
            value={volumePct}
            disabled={muted || !bgmEnabled}
            onChange={(e) => onChangeBgmVolume(Number(e.target.value) / 100)}
            aria-label="背景音乐音量"
            className="w-full accent-[#C7496C] cursor-pointer disabled:opacity-45"
          />
          <span className="w-9 text-right tabular-nums font-medium text-[#3C2C29] shrink-0">
            {volumePct}%
          </span>
        </label>

        <button
          type="button"
          onClick={onToggleMute}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E4D6CB] bg-[#FFFDFB] hover:bg-[#FAF2EB] text-xs font-medium text-[#4C3B37] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5 text-[#9E4560]" /> : <Volume2 className="w-3.5 h-3.5 text-[#5F8B72]" />}
          <span>{muted ? '已静音' : '总音效开'}</span>
        </button>
      </div>
    </div>
  );
};
