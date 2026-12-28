/**
 * Dịch vụ microphone: xin quyền, khởi tạo Web Audio API và đọc tín hiệu liên tục.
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

/** Một khung tín hiệu đọc từ microphone. */
export interface MicFrame {
  /** Mẫu tín hiệu miền thời gian (-1..1). Buffer được tái sử dụng giữa các khung: sao chép nếu cần giữ lại. */
  samples: Float32Array
  sampleRate: number
  /** Mức năng lượng trung bình (0..1) */
  rms: number
  /** Biên độ lớn nhất (0..1) */
  peak: number
  /** performance.now() khi đọc */
  timestamp: number
}

type StateListener = (state: MicState) => void
type FrameListener = (frame: MicFrame) => void

export interface MicrophoneDeps {
  getMediaDevices: () => MediaDevices | undefined
  createAudioContext: () => AudioContext
  /** Lập lịch đọc khung tiếp theo; trả về hàm huỷ */
  scheduleFrame: (cb: () => void) => () => void
}

export const FFT_SIZE = 2048

const defaultDeps: MicrophoneDeps = {
  getMediaDevices: () => (typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined),
  createAudioContext: () => new AudioContext({ latencyHint: 'interactive' }),
  scheduleFrame: (cb) => {
    // rAF dừng khi tab ẩn; dùng setTimeout làm dự phòng để vẫn đọc tín hiệu.
    if (typeof document !== 'undefined' && !document.hidden && typeof requestAnimationFrame === 'function') {
      const id = requestAnimationFrame(cb)
      return () => cancelAnimationFrame(id)
    }
    const id = setTimeout(cb, 20)
    return () => clearTimeout(id)
  },
}

export class MicrophoneService {
  private state: MicState = { status: 'off', error: null, deviceLabel: null, sampleRate: null }
  private stateListeners = new Set<StateListener>()
  private frameListeners = new Set<FrameListener>()
  private stream: MediaStream | null = null
  private context: AudioContext | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private analyser: AnalyserNode | null = null
  private buffer: Float32Array<ArrayBuffer> = new Float32Array(FFT_SIZE)
  private cancelFrame: (() => void) | null = null
  /** Tăng mỗi lần start/stop để huỷ yêu cầu cũ còn đang chờ */
  private session = 0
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

  /** Nhận từng khung tín hiệu khi microphone đang bật. */
  onFrame(listener: FrameListener): () => void {
    this.frameListeners.add(listener)
    return () => this.frameListeners.delete(listener)
  }

  async start(): Promise<void> {
    if (this.state.status === 'on' || this.state.status === 'requesting') return
    const devices = this.deps.getMediaDevices()
    if (!devices?.getUserMedia) {
      this.setState({ ...this.state, status: 'error', error: this.unsupportedMessage() })
      return
    }
    const session = ++this.session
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
      this.analyser = analyser
      this.buffer = new Float32Array(analyser.fftSize)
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
    this.loop(session)
  }

  stop(): void {
    this.session++
    this.release()
    this.setState({ status: 'off', error: null, deviceLabel: null, sampleRate: null })
  }

  /** Đọc một khung tín hiệu ngay lập tức (null nếu mic tắt). */
  readFrame(): MicFrame | null {
    if (!this.analyser || !this.context) return null
    this.analyser.getFloatTimeDomainData(this.buffer)
    let sum = 0
    let peak = 0
    for (let i = 0; i < this.buffer.length; i++) {
      const v = this.buffer[i]
      sum += v * v
      const a = v < 0 ? -v : v
      if (a > peak) peak = a
    }
    return {
      samples: this.buffer,
      sampleRate: this.context.sampleRate,
      rms: Math.sqrt(sum / this.buffer.length),
      peak,
      timestamp: performance.now(),
    }
  }

  private loop(session: number) {
    const step = () => {
      if (session !== this.session) return
      const frame = this.readFrame()
      if (frame) this.frameListeners.forEach((l) => l(frame))
      this.cancelFrame = this.deps.scheduleFrame(step)
    }
    this.cancelFrame = this.deps.scheduleFrame(step)
  }

  private release() {
    this.cancelFrame?.()
    this.cancelFrame = null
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
    this.analyser = null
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
