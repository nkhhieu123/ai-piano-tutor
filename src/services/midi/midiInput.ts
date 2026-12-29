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

export interface MidiNoteMessage {
  type: 'on' | 'off'
  /** Số MIDI đúng như đàn gửi */
  midi: number
  /** Lực nhấn 0..1; bằng 0 khi nhả phím */
  velocity: number
}

type NoteListener = (message: MidiNoteMessage) => void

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
  private noteListeners = new Set<NoteListener>()
  /** Phím đang giữ trên từng thiết bị */
  private held = new Map<string, Set<number>>()
  private readonly requestAccess: RequestAccess

  constructor(requestAccess: RequestAccess = requestBrowserAccess) {
    this.requestAccess = requestAccess
  }

  getState = (): MidiInputState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Nhận sự kiện phím từ mọi thiết bị đang cắm. */
  onNote(listener: NoteListener): () => void {
    this.noteListeners.add(listener)
    return () => this.noteListeners.delete(listener)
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
    if (this.access) {
      this.access.onstatechange = null
      this.access.inputs.forEach((input) => (input.onmidimessage = null))
      this.releaseMissing([])
    }
    this.access = null
    this.setState(OFF)
  }

  private refreshDevices() {
    if (!this.access) return
    const inputs = [...this.access.inputs.values()].filter((input) => input.state === 'connected')
    this.releaseMissing(inputs.map((input) => input.id))
    for (const input of inputs) {
      input.onmidimessage = (event) => {
        const message = event.data && parseNoteMessage(event.data)
        if (message) this.handleNote(input.id, message)
      }
    }
    const devices = inputs.map((input) => ({ id: input.id, name: input.name || 'Thiết bị MIDI' }))
    this.setState({ status: devices.length > 0 ? 'on' : 'no-device', devices, error: null })
  }

  private handleNote(deviceId: string, message: MidiNoteMessage) {
    const keys = this.held.get(deviceId) ?? new Set()
    this.held.set(deviceId, keys)
    if (message.type === 'on') keys.add(message.midi)
    else keys.delete(message.midi)
    this.noteListeners.forEach((l) => l(message))
  }

  /** Đàn bị rút khi đang giữ phím sẽ không gửi Note Off nữa: tự nhả các phím đó. */
  private releaseMissing(connectedIds: string[]) {
    for (const [id, keys] of this.held) {
      if (connectedIds.includes(id)) continue
      for (const midi of [...keys]) this.handleNote(id, { type: 'off', midi, velocity: 0 })
      this.held.delete(id)
    }
  }

  private setState(next: MidiInputState) {
    this.state = next
    this.listeners.forEach((l) => l())
  }
}

const NOTE_ON = 0x90
const NOTE_OFF = 0x80

/** Đọc thông điệp nốt trên mọi kênh; trả về null với thông điệp khác (pedal, đồng hồ…). */
export function parseNoteMessage(data: Uint8Array): MidiNoteMessage | null {
  if (data.length < 3) return null
  const [status, midi, velocity] = data
  const command = status & 0xf0
  if (command === NOTE_ON && velocity > 0) return { type: 'on', midi, velocity: velocity / 127 }
  // Nhiều đàn gửi Note On với lực 0 thay cho Note Off.
  if (command === NOTE_OFF || command === NOTE_ON) return { type: 'off', midi, velocity: 0 }
  return null
}

function describeError(err: unknown): string {
  return `Không kết nối được MIDI: ${err instanceof Error ? err.message : String(err)}`
}

export const midiInput = new MidiInputService()
