export type MidiStatus = 'off' | 'requesting' | 'on' | 'no-device' | 'error'

export interface MidiDevice {
  id: string
  name: string
}

export interface MidiInputState {
  status: MidiStatus
  devices: MidiDevice[]
  error: string | null
}

type RequestAccess = () => Promise<MIDIAccess>

const OFF: MidiInputState = { status: 'off', devices: [], error: null }

/** Kết nối đàn điện tử qua Web MIDI: nghe mọi thiết bị vào đang cắm, tự cập nhật khi cắm/rút. */
export class MidiInputService {
  private state = OFF
  private access: MIDIAccess | null = null
  /** Tăng mỗi lần bật/tắt để bỏ qua yêu cầu cũ còn đang chờ */
  private session = 0
  private listeners = new Set<() => void>()
  private readonly requestAccess: RequestAccess

  constructor(requestAccess: RequestAccess = () => navigator.requestMIDIAccess()) {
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
    this.setState({ ...OFF, status: 'requesting' })
    try {
      const access = await this.requestAccess()
      if (session !== this.session) return
      this.access = access
      access.onstatechange = () => this.refreshDevices()
      this.refreshDevices()
    } catch (err) {
      if (session !== this.session) return
      this.setState({ ...OFF, status: 'error', error: describeError(err) })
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
