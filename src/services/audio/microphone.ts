/**
 * Dịch vụ microphone: xin quyền và khởi tạo Web Audio API.
 *
 * Tín hiệu chỉ được phân tích (AnalyserNode), KHÔNG nối ra loa để tránh vọng âm.
 * Các bộ xử lý của trình duyệt (khử vọng, khử ồn, tự chỉnh mức) được tắt để giữ
 * nguyên tín hiệu cho bước nhận diện cao độ.
 */

export type MicStatus = 'off' | 'requesting' | 'on' | 'error'

export interface MicState {
  status: MicStatus
  error: string | null
  /** Tên thiết bị đang dùng (nếu trình duyệt cung cấp) */
  deviceLabel: string | null
  sampleRate: number | null
}

type StateListener = (state: MicState) => void

export interface MicrophoneDeps {
  getMediaDevices: () => MediaDevices | undefined
  createAudioContext: () => AudioContext
}

export const FFT_SIZE = 2048

const defaultDeps: MicrophoneDeps = {
  getMediaDevices: () => (typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined),
  createAudioContext: () => new AudioContext({ latencyHint: 'interactive' }),
}

export class MicrophoneService {
  private state: MicState = { status: 'off', error: null, deviceLabel: null, sampleRate: null }
  private stateListeners = new Set<StateListener>()
  private stream: MediaStream | null = null
  private context: AudioContext | null = null
  private source: MediaStreamAudioSourceNode | null = null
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
      this.setState({ status: 'error', error: message, deviceLabel: null, sampleRate: null })
      return
    }
    try {
      const context = this.deps.createAudioContext()
      if (context.state === 'suspended') await context.resume()
      const source = context.createMediaStreamSource(stream)
      const analyser = context.createAnalyser()
      analyser.fftSize = FFT_SIZE
      analyser.smoothingTimeConstant = 0
      source.connect(analyser)
      this.stream = stream
      this.context = context
      this.source = source
    } catch (err) {
      stream.getTracks().forEach((t) => t.stop())
      this.teardownAudio()
      this.setState({
        status: 'error',
        error: `Không khởi tạo được Web Audio API: ${err instanceof Error ? err.message : String(err)}`,
        deviceLabel: null,
        sampleRate: null,
      })
      return
    }

    const track = stream.getAudioTracks()[0]
    this.setState({
      status: 'on',
      error: null,
      deviceLabel: track?.label || null,
      sampleRate: this.context!.sampleRate,
    })
  }

  stop(): void {
    this.release()
    this.setState({ status: 'off', error: null, deviceLabel: null, sampleRate: null })
  }

  private release() {
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.teardownAudio()
  }

  private teardownAudio() {
    try {
      this.source?.disconnect()
    } catch {
      /* đã ngắt */
    }
    this.source = null
    const ctx = this.context
    this.context = null
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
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
