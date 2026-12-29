import type { MidiInputState, MidiStatus as Status } from '../services/midi/midiInput'

interface MidiStatusProps extends MidiInputState {
  onConnect: () => void
}

const TEXT: Record<Exclude<Status, 'on'>, string> = {
  off: 'Chưa kết nối đàn MIDI',
  requesting: 'Đang xin quyền MIDI…',
  'no-device': 'Chưa thấy đàn MIDI nào, hãy cắm đàn vào máy',
  denied: 'Bị từ chối quyền MIDI',
  unsupported: 'Trình duyệt không hỗ trợ MIDI',
  error: 'Lỗi MIDI',
}

/** Trạng thái kết nối đàn điện tử. */
export default function MidiStatus({ status, devices, error, onConnect }: MidiStatusProps) {
  const canConnect = status === 'off' || status === 'denied' || status === 'error'
  return (
    <span className="flex items-center gap-2" title={error ?? undefined}>
      <span className={`h-1.5 w-1.5 rounded-full ${status === 'on' ? 'bg-green-500' : 'bg-slate-500'}`} />
      <span data-testid="midi-status" data-status={status} className="max-w-64 truncate text-slate-400">
        {status === 'on' ? devices.map((d) => d.name).join(', ') : TEXT[status]}
      </span>
      {canConnect && (
        <button
          type="button"
          onClick={onConnect}
          className="rounded border border-surface-600 bg-surface-800 px-2 py-0.5 text-slate-200 hover:border-accent"
        >
          {status === 'off' ? 'Kết nối' : 'Thử lại'}
        </button>
      )}
    </span>
  )
}
