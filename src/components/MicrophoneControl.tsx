import type { MicStatus } from '../services/audio/microphone'

interface MicrophoneControlProps {
  status: MicStatus
  onStart: () => void
}

export default function MicrophoneControl({ status, onStart }: MicrophoneControlProps) {
  return (
    <button
      type="button"
      onClick={onStart}
      disabled={status === 'on' || status === 'requesting'}
      className="whitespace-nowrap rounded-md border border-surface-600 bg-surface-800 px-2.5 py-1 text-xs text-slate-200 hover:border-accent disabled:opacity-50"
    >
      Bật microphone
    </button>
  )
}
