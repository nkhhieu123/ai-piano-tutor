export type MidiStatus = 'off' | 'requesting' | 'on' | 'no-device' | 'denied' | 'unsupported' | 'error'

export interface MidiDevice {
  id: string
  name: string
}

export interface MidiInputState {
  status: MidiStatus
  devices: MidiDevice[]
  error: string | null
}

/** Trả về null nếu trình duyệt không có Web MIDI */
type RequestAccess = () => Promise<MIDIAccess> | null

const requestBrowserAccess: RequestAccess = () =>
  typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator ? navigator.requestMIDIAccess() : null

const UNSUPPORTED =
  'Trình duyệt này không hỗ trợ Web MIDI. Hãy dùng Chrome, Edge hoặc Firefox (qua https:// hoặc localhost), hoặc luyện tập bằng microphone.'
const DENIED =
  'Bạn đã từ chối quyền dùng thiết bị MIDI. Hãy bấm biểu tượng ổ khoá trên thanh địa chỉ, cho phép MIDI rồi thử lại.'

const OFF: MidiInputState = { status: 'off', devices: [], error: null }

/** Kết nối đàn điện tử qua Web MIDI: nghe mọi thiết bị vào đang cắm, tự cập nhật khi cắm/rút. */
export class MidiInputService {
  private state = OFF
  private access: MIDIAccess | null = null
  /** Tăng mỗi lần bật/tắt để bỏ qua yêu cầu cũ còn đang chờ */
  private session = 0
  private listeners = new Set<() => void>()
  private readonly requestAccess: RequestAccess

  constructor(requestAccess: RequestAccess = requestBrowserAccess) {
    this.requestAccess = requestAccess
  }

  getState = (): MidiInputState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async start(): Promise<void> {
    if (this.access || this.state.status === 'requesting') return
    const session = ++this.session
    try {
      const request = this.requestAccess()
      if (!request) {
        this.setState({ ...OFF, status: 'unsupported', error: UNSUPPORTED })
        return
      }
      this.setState({ ...OFF, status: 'requesting' })
      const access = await request
      if (session !== this.session) return
      this.access = access
      access.onstatechange = () => this.refreshDevices()
      this.refreshDevices()
    } catch (err) {
      if (session !== this.session) return
      const denied = err instanceof DOMException && ['SecurityError', 'NotAllowedError'].includes(err.name)
      this.setState(
        denied
          ? { ...OFF, status: 'denied', error: DENIED }
          : { ...OFF, status: 'error', error: describeError(err) },
      )
    }
  }

  stop(): void {
    this.session++
    if (this.access) this.access.onstatechange = null
    this.access = null
    this.setState(OFF)
  }

  private refreshDevices() {
    if (!this.access) return
    const inputs = [...this.access.inputs.values()].filter((input) => input.state === 'connected')
    const devices = inputs.map((input) => ({ id: input.id, name: input.name || 'Thiết bị MIDI' }))
    this.setState({ status: devices.length > 0 ? 'on' : 'no-device', devices, error: null })
  }

  private setState(next: MidiInputState) {
    this.state = next
    this.listeners.forEach((l) => l())
  }
}

function describeError(err: unknown): string {
  return `Không kết nối được MIDI: ${err instanceof Error ? err.message : String(err)}`
}

export const midiInput = new MidiInputService()
