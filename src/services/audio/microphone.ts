import { AudioCapture, type AudioChunk, type CaptureStats } from './audioCapture'

/**
 * Dịch vụ microphone: xin quyền, khởi tạo Web Audio API và đọc tín hiệu liên tục.
 *
 * Tín hiệu chỉ được phân tích (AnalyserNode), KHÔNG nối ra loa để tránh vọng âm.
 * Các bộ xử lý của trình duyệt (khử vọng, khử ồn, tự chỉnh mức) được tắt để giữ
 * nguyên tín hiệu cho bước nhận diện cao độ.
 */

export type MicStatus = 'off' | 'requesting' | 'on' | 'denied' | 'unavailable' | 'error'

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
type ChunkListener = (chunk: AudioChunk) => void

export interface MicrophoneDeps {
  getMediaDevices: () => MediaDevices | undefined
  createAudioContext: () => AudioContext
  createCapture: (
    context: AudioContext,
    source: AudioNode,
    onChunk: ChunkListener,
  ) => Promise<Pick<AudioCapture, 'getStats' | 'dispose'>>
  /** Lập lịch đọc khung tiếp theo; trả về hàm huỷ */
  scheduleFrame: (cb: () => void) => () => void
  queryPermission?: () => Promise<PermissionStatus | null>
}

export const FFT_SIZE = 2048

const defaultDeps: MicrophoneDeps = {
  getMediaDevices: () => (typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined),
  createAudioContext: () => new AudioContext({ latencyHint: 'interactive' }),
  createCapture: (context, source, onChunk) => AudioCapture.create(context, source, onChunk),
  scheduleFrame: (cb) => {
    // rAF dừng khi tab ẩn; dùng setTimeout làm dự phòng để vẫn đọc tín hiệu.
    if (typeof document !== 'undefined' && !document.hidden && typeof requestAnimationFrame === 'function') {
      const id = requestAnimationFrame(cb)
      return () => cancelAnimationFrame(id)
    }
    const id = setTimeout(cb, 20)
    return () => clearTimeout(id)
  },
  queryPermission: async () => {
    try {
      if (!navigator.permissions?.query) return null
      return await navigator.permissions.query({ name: 'microphone' as PermissionName })
    } catch {
      return null
    }
  },
}

/** Chuyển lỗi getUserMedia thành trạng thái + thông báo dễ hiểu. */
export function describeMicError(err: unknown): { status: MicStatus; message: string } {
  const name = err instanceof DOMException || err instanceof Error ? err.name : ''
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return {
        status: 'denied',
        message:
          'Bạn đã từ chối quyền truy cập microphone. Hãy bấm biểu tượng ổ khoá trên thanh địa chỉ, cho phép Microphone rồi thử lại.',
      }
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return { status: 'unavailable', message: 'Không tìm thấy microphone. Hãy cắm microphone rồi thử lại.' }
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return {
        status: 'error',
        message: 'Không mở được microphone (có thể ứng dụng khác đang dùng). Hãy đóng ứng dụng đó rồi thử lại.',
      }
    default:
      return {
        status: 'error',
        message: `Lỗi microphone: ${err instanceof Error ? err.message : String(err)}`,
      }
  }
}

export class MicrophoneService {
  private state: MicState = { status: 'off', error: null, deviceLabel: null, sampleRate: null }
  private stateListeners = new Set<StateListener>()
  private frameListeners = new Set<FrameListener>()
  private chunkListeners = new Set<ChunkListener>()
  private capture: Pick<AudioCapture, 'getStats' | 'dispose'> | null = null
  private stream: MediaStream | null = null
  private context: AudioContext | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private analyser: AnalyserNode | null = null
  private buffer: Float32Array<ArrayBuffer> = new Float32Array(FFT_SIZE)
  private cancelFrame: (() => void) | null = null
  /** Tăng mỗi lần start/stop để huỷ yêu cầu cũ còn đang chờ */
  private session = 0
  private permission: PermissionStatus | null = null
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

  /**
   * Nhận luồng mẫu thô liên tục, không chồng lấn (dùng cho phân tích âm thanh).
   * Khác với onFrame: không phụ thuộc tốc độ vẽ màn hình nên không mất mẫu.
   */
  onChunk(listener: ChunkListener): () => void {
    this.chunkListeners.add(listener)
    return () => this.chunkListeners.delete(listener)
  }

  /** Thống kê thu nhận (số mẫu, số lần mất mẫu); null khi mic tắt. */
  getCaptureStats(): CaptureStats | null {
    return this.capture?.getStats() ?? null
  }

  /**
   * Kiểm tra quyền đã cấp/từ chối trước đó (không hiện hộp thoại xin quyền)
   * và theo dõi khi người dùng đổi quyền trong cài đặt trình duyệt.
   */
  async checkPermission(): Promise<void> {
    if (!this.isSupported()) {
      this.setState({ ...this.state, status: 'unavailable', error: this.unsupportedMessage() })
      return
    }
    const status = await this.deps.queryPermission?.()
    if (!status) return
    this.permission = status
    const apply = () => {
      if (status.state === 'denied' && this.state.status !== 'on') {
        this.setState({ ...this.state, status: 'denied', error: describeMicError(new DOMException('', 'NotAllowedError')).message })
      } else if (status.state !== 'denied' && this.state.status === 'denied') {
        this.setState({ ...this.state, status: 'off', error: null })
      }
    }
    status.onchange = apply
    apply()
  }

  async start(): Promise<void> {
    if (this.state.status === 'on' || this.state.status === 'requesting') return
    const devices = this.deps.getMediaDevices()
    if (!devices?.getUserMedia) {
      this.setState({ ...this.state, status: 'unavailable', error: this.unsupportedMessage() })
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
      if (session !== this.session) return
      const { status, message } = describeMicError(err)
      this.setState({ status, error: message, deviceLabel: null, sampleRate: null })
      return
    }
    if (session !== this.session) {
      // Người dùng đã tắt trong lúc chờ cấp quyền.
      stream.getTracks().forEach((t) => t.stop())
      return
    }

    try {
      const context = this.deps.createAudioContext()
      this.stream = stream
      this.context = context
      const source = context.createMediaStreamSource(stream)
      const analyser = context.createAnalyser()
      analyser.fftSize = FFT_SIZE
      analyser.smoothingTimeConstant = 0
      source.connect(analyser)
      this.source = source
      this.analyser = analyser
      this.buffer = new Float32Array(analyser.fftSize)
      if (context.state === 'suspended') await context.resume()
      const capture = await this.deps.createCapture(context, source, (chunk) => {
        if (session === this.session) this.chunkListeners.forEach((l) => l(chunk))
      })
      if (session !== this.session) {
        // Người dùng đã tắt trong lúc khởi tạo.
        capture.dispose()
        return
      }
      this.capture = capture
    } catch (err) {
      if (session !== this.session) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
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
    if (track) {
      track.addEventListener('ended', () => {
        if (session !== this.session) return
        this.release()
        this.setState({
          status: 'error',
          error: 'Microphone đã bị ngắt kết nối.',
          deviceLabel: null,
          sampleRate: null,
        })
      })
    }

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
    const status: MicStatus = this.permission?.state === 'denied' ? 'denied' : 'off'
    this.setState({
      status,
      error: status === 'denied' ? describeMicError(new DOMException('', 'NotAllowedError')).message : null,
      deviceLabel: null,
      sampleRate: null,
    })
  }

  async toggle(): Promise<void> {
    if (this.state.status === 'on' || this.state.status === 'requesting') this.stop()
    else await this.start()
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
    this.capture?.dispose()
    this.capture = null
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
