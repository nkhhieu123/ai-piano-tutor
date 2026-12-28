import type { PlaybackState } from '../services/audio/midiPlayer'

interface TransportControlsProps {
  state: PlaybackState
  disabled: boolean
  onToggle: () => void
  onRestart: () => void
}

const MAIN_LABEL: Record<PlaybackState, string> = {
  idle: 'Phát',
  playing: 'Tạm dừng',
  paused: 'Tiếp tục',
}

const MAIN_ICON: Record<PlaybackState, string> = {
  idle: '▶',
  playing: '❚❚',
  paused: '▶',
}

const STATE_TEXT: Record<PlaybackState, string> = {
  idle: '',
  playing: 'Đang phát',
  paused: 'Đã tạm dừng',
}

export default function TransportControls({
  state,
  disabled,
  onToggle,
  onRestart,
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

      <span aria-live="polite" data-testid="playback-state" className="hidden w-24 text-xs text-slate-400 2xl:inline">
        {STATE_TEXT[state]}
      </span>
    </div>
  )
}
