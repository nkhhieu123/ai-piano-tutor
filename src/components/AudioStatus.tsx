import type { SamplerStatus } from '../services/audio/pianoSampler'

interface AudioStatusProps {
  status: SamplerStatus
  error: string | null
  onRetry: () => void
}

export default function AudioStatus({ status, error, onRetry }: AudioStatusProps) {
  if (status === 'error') {
    return (
      <div role="alert" className="flex items-center gap-2 text-xs text-red-400">
        <span className="max-w-64 truncate" title={error ?? undefined}>
          {error ?? 'Lỗi âm thanh'}
        </span>
        <button
          type="button"
          onClick={onRetry}
          className="rounded border border-red-400/50 px-2 py-0.5 hover:bg-red-400/10"
        >
          Thử lại
        </button>
      </div>
    )
  }
  const label = status === 'ready' ? 'Âm thanh sẵn sàng' : 'Đang tải âm thanh piano…'
  const dot = status === 'ready' ? 'bg-note-right' : 'animate-pulse bg-amber-400'
  return (
    <span role="status" title={label} className="flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-400">
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      <span className="hidden xl:inline">{label}</span>
    </span>
  )
}
