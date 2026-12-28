/**
 * Dịch vụ microphone: xin quyền truy cập.
 *
 * Các bộ xử lý của trình duyệt (khử vọng, khử ồn, tự chỉnh mức) được tắt để giữ
 * nguyên tín hiệu cho bước nhận diện cao độ.
 */

export type MicStatus = 'off' | 'requesting' | 'on' | 'error'

export interface MicState {
  status: MicStatus
  error: string | null
}

type StateListener = (state: MicState) => void

export interface MicrophoneDeps {
  getMediaDevices: () => MediaDevices | undefined
}

const defaultDeps: MicrophoneDeps = {
  getMediaDevices: () => (typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined),
}

export class MicrophoneService {
  private state: MicState = { status: 'off', error: null }
  private stateListeners = new Set<StateListener>()
  private stream: MediaStream | null = null
  private readonly deps: MicrophoneDeps

  constructor(deps: Partial<MicrophoneDeps> = {}) {
    this.deps = { ...defaultDeps, ...deps }
  }

  getState(): MicState {
    return this.state
  }

  isSupported(): boolean {
    return typeof this.deps.getMediaDevices()?.getUserMedia === 'function'
  }

  subscribe(listener: StateListener): () => void {
    this.stateListeners.add(listener)
    return () => this.stateListeners.delete(listener)
  }

  async start(): Promise<void> {
    if (this.state.status === 'on' || this.state.status === 'requesting') return
    const devices = this.deps.getMediaDevices()
    if (!devices?.getUserMedia) {
      this.setState({ ...this.state, status: 'error', error: this.unsupportedMessage() })
      return
    }
    this.setState({ ...this.state, status: 'requesting', error: null })

    let stream: MediaStream
    try {
      stream = await devices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
        video: false,
      })
    } catch (err) {
      const message = `Không mở được microphone: ${err instanceof Error ? err.message : String(err)}`
      this.setState({ status: 'error', error: message })
      return
    }
    this.stream = stream
    this.setState({
      status: 'on',
      error: null,
    })
  }

  stop(): void {
    this.release()
    this.setState({ status: 'off', error: null })
  }

  private release() {
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
  }

  private unsupportedMessage() {
    return typeof window !== 'undefined' && !window.isSecureContext
      ? 'Trình duyệt chỉ cho dùng microphone trên HTTPS hoặc localhost.'
      : 'Trình duyệt này không hỗ trợ microphone (getUserMedia).'
  }

  private setState(next: MicState) {
    this.state = next
    this.stateListeners.forEach((l) => l(next))
  }
}

export const microphone = new MicrophoneService()
