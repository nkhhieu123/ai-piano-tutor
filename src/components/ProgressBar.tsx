import type { KeyboardEvent, PointerEvent } from 'react'
import { formatTime } from '../utils/formatTime'

interface ProgressBarProps {
  currentTime: number
  duration: number
  /** Gọi khi người dùng chọn vị trí mới (giây). Không truyền = chỉ hiển thị. */
  onSeek?: (time: number) => void
}

const KEYBOARD_STEP_SECONDS = 5

export default function ProgressBar({ currentTime, duration, onSeek }: ProgressBarProps) {
  const hasDuration = duration > 0
  const clamped = hasDuration ? Math.min(Math.max(currentTime, 0), duration) : 0
  const percent = hasDuration ? (clamped / duration) * 100 : 0
  const interactive = Boolean(onSeek) && hasDuration

  const seekFromPointer = (e: PointerEvent<HTMLDivElement>) => {
    if (!interactive) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1)
    onSeek!(ratio * duration)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return
    let next: number | null = null
    if (e.key === 'ArrowRight') next = clamped + KEYBOARD_STEP_SECONDS
    else if (e.key === 'ArrowLeft') next = clamped - KEYBOARD_STEP_SECONDS
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = duration
    if (next === null) return
    e.preventDefault()
    onSeek!(Math.min(Math.max(next, 0), duration))
  }

  return (
    <div className="flex h-10 shrink-0 items-center gap-3 border-t border-surface-700 bg-surface-900 px-4 text-xs tabular-nums text-slate-400">
      <span className="w-10 text-right">{formatTime(clamped)}</span>
      <div
        role="slider"
        aria-label="Tiến độ bài nhạc"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(clamped)}
        aria-valuetext={`${formatTime(clamped)} / ${formatTime(duration)}`}
        aria-disabled={!interactive}
        tabIndex={interactive ? 0 : -1}
        onPointerDown={seekFromPointer}
        onKeyDown={handleKeyDown}
        className={`group relative h-2 flex-1 rounded-full bg-surface-700 ${interactive ? 'cursor-pointer' : 'opacity-60'}`}
      >
        <div
          data-testid="progress-fill"
          className="absolute inset-y-0 left-0 rounded-full bg-accent"
          style={{ width: `${percent}%` }}
        />
        <div
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow"
          style={{ left: `${percent}%` }}
        />
      </div>
      <span className="w-10">{formatTime(duration)}</span>
    </div>
  )
}
