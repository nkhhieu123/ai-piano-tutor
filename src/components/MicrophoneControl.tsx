import type { MicStatus } from '../services/audio/microphone'
import { levelToPercent } from '../utils/audioLevel'

interface MicrophoneControlProps {
  status: MicStatus
  deviceLabel: string | null
  /** Mức tín hiệu 0..1 */
  rms: number
  peak: number
  onToggle: () => void
}

const STATUS_TEXT: Record<MicStatus, string> = {
  off: 'Mic tắt',
  requesting: 'Đang xin quyền…',
  on: 'Mic đang bật',
  denied: 'Bị từ chối quyền',
  unavailable: 'Không có mic',
  error: 'Lỗi mic',
}

const DOT_CLASS: Record<MicStatus, string> = {
  off: 'bg-slate-500',
  requesting: 'animate-pulse bg-amber-400',
  on: 'bg-red-500',
  denied: 'bg-red-700',
  unavailable: 'bg-slate-600',
  error: 'bg-red-700',
}

function MicIcon({ muted }: { muted: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
      {muted && <path d="M4 4l16 16" strokeLinecap="round" />}
    </svg>
  )
}

export default function MicrophoneControl({ status, deviceLabel, rms, peak, onToggle }: MicrophoneControlProps) {
  const isOn = status === 'on'
  const busy = status === 'requesting'
  const unavailable = status === 'unavailable'
  const label = isOn ? 'Tắt microphone' : 'Bật microphone'
  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <button
        type="button"
        onClick={onToggle}
        disabled={unavailable}
        aria-pressed={isOn}
        aria-label={label}
        title={deviceLabel ? `${label} (${deviceLabel})` : label}
        className={`flex h-8 w-8 items-center justify-center rounded-md border disabled:cursor-not-allowed disabled:opacity-40 ${
          isOn
            ? 'border-red-500/60 bg-red-500/15 text-red-400 hover:bg-red-500/25'
            : 'border-surface-600 bg-surface-800 text-slate-300 hover:border-accent'
        } ${busy ? 'animate-pulse' : ''}`}
      >
        <MicIcon muted={!isOn} />
      </button>
      <div className="flex flex-col gap-1">
        <span
          data-testid="mic-status"
          data-status={status}
          className="flex items-center gap-1.5 text-[11px] leading-none text-slate-400"
        >
          <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASS[status]}`} />
          {STATUS_TEXT[status]}
        </span>
        <div
          role="meter"
          aria-label="Mức tín hiệu microphone"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(levelToPercent(rms))}
          className="relative h-1.5 w-20 overflow-hidden rounded-full bg-surface-700"
        >
          <div
            data-testid="mic-level"
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-green-500 via-yellow-400 to-red-500"
            style={{ width: `${levelToPercent(rms)}%` }}
          />
          <div className="absolute inset-y-0 w-0.5 bg-white/80" style={{ left: `${levelToPercent(peak)}%` }} />
        </div>
      </div>
    </div>
  )
}
