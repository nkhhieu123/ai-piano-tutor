import type { PlaybackState } from '../services/audio/midiPlayer'
import { MAX_RATE, MIN_RATE } from '../services/audio/midiPlayer'

interface TransportControlsProps {
  state: PlaybackState
  disabled: boolean
  rate: number
  volume: number
  onToggle: () => void
  onRestart: () => void
  onRateChange: (rate: number) => void
  onVolumeChange: (volume: number) => void
}

const MAIN_LABEL: Record<PlaybackState, string> = {
  idle: 'Phát',
  playing: 'Tạm dừng',
  paused: 'Tiếp tục',
  ended: 'Phát lại',
}

const MAIN_ICON: Record<PlaybackState, string> = {
  idle: '▶',
  playing: '❚❚',
  paused: '▶',
  ended: '↻',
}

const STATE_TEXT: Record<PlaybackState, string> = {
  idle: '',
  playing: 'Đang phát',
  paused: 'Đã tạm dừng',
  ended: 'Đã phát hết bài',
}

export default function TransportControls({
  state,
  disabled,
  rate,
  volume,
  onToggle,
  onRestart,
  onRateChange,
  onVolumeChange,
}: TransportControlsProps) {
  const iconBtn =
    'flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <div className="flex items-center gap-3 whitespace-nowrap">
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-label={MAIN_LABEL[state]}
        title={`${MAIN_LABEL[state]} (Space)`}
        className={`${iconBtn} min-w-24 justify-center bg-accent text-surface-950 hover:bg-sky-300`}
      >
        <span aria-hidden className="text-[10px]">
          {MAIN_ICON[state]}
        </span>
        {MAIN_LABEL[state]}
      </button>
      <button
        type="button"
        onClick={onRestart}
        disabled={disabled}
        aria-label="Phát lại từ đầu"
        title="Phát lại từ đầu"
        className={`${iconBtn} border border-surface-600 bg-surface-800 text-slate-200 hover:border-accent`}
      >
        <span aria-hidden>⏮</span>
      </button>

      <label className="flex items-center gap-2 text-xs text-slate-400">
        Tốc độ
        <input
          type="range"
          aria-label="Tốc độ phát"
          min={MIN_RATE}
          max={MAX_RATE}
          step={0.05}
          value={rate}
          onChange={(e) => onRateChange(Number(e.target.value))}
          onDoubleClick={() => onRateChange(1)}
          title="Nhấp đúp để về 100%"
          className="w-20 accent-sky-400"
        />
        <span className="w-10 tabular-nums text-slate-200">{Math.round(rate * 100)}%</span>
      </label>

      <label className="flex items-center gap-2 text-xs text-slate-400">
        Âm lượng
        <input
          type="range"
          aria-label="Âm lượng"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          className="w-20 accent-sky-400"
        />
        <span className="w-10 tabular-nums text-slate-200">{Math.round(volume * 100)}%</span>
      </label>

      <span aria-live="polite" data-testid="playback-state" className="hidden w-24 text-xs text-slate-400 2xl:inline">
        {STATE_TEXT[state]}
      </span>
    </div>
  )
}
