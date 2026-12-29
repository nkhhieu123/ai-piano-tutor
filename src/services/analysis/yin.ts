import { fft } from './spectrum'

export interface YinResult {
  hz: number
  /** 1 − độ lệch tuần hoàn (d'); càng gần 1 càng giống một nốt đơn rõ ràng */
  clarity: number
}

export interface YinOptions {
  minHz: number
  maxHz: number
  /** Ngưỡng d' tuyệt đối: nhận điểm trũng đầu tiên thấp hơn mức này */
  threshold?: number
  /** Nếu không có điểm nào dưới ngưỡng, vẫn nhận điểm thấp nhất nếu dưới mức này */
  maxAperiodicity?: number
}

/**
 * Thuật toán YIN (de Cheveigné & Kawahara, 2002) cho nốt đơn:
 * hàm hiệu → chuẩn hoá theo trung bình tích luỹ → ngưỡng tuyệt đối → nội suy parabol.
 * Hàm hiệu tính bằng FFT nên chi phí là O(N log N) mỗi khung.
 */
export class YinDetector {
  private readonly re: Float64Array
  private readonly im: Float64Array
  private readonly d: Float64Array
  private readonly window: number
  private readonly minLag: number
  private readonly threshold: number
  private readonly maxAperiodicity: number
  readonly sampleRate: number

  constructor(sampleRate: number, frameSize: number, options: YinOptions) {
    const maxLag = Math.ceil(sampleRate / options.minHz) + 1
    if (maxLag >= frameSize) throw new RangeError('Khung quá ngắn so với tần số thấp nhất')
    this.sampleRate = sampleRate
    this.window = frameSize - maxLag
    this.d = new Float64Array(maxLag + 1)
    this.minLag = Math.max(2, Math.floor(sampleRate / options.maxHz))
    this.threshold = options.threshold ?? 0.12
    this.maxAperiodicity = options.maxAperiodicity ?? 0.3
    let size = 1
    while (size < frameSize + this.window) size <<= 1
    this.re = new Float64Array(size)
    this.im = new Float64Array(size)
  }

  detect(frame: Float32Array): YinResult | null {
    if (!this.computeDifference(frame)) return null
    const { d, minLag } = this
    let best = -1
    for (let lag = minLag; lag < d.length - 1; lag++) {
      if (d[lag] > d[lag - 1] || d[lag] > d[lag + 1]) continue
      if (d[lag] < this.threshold) {
        best = lag
        break
      }
      if (best < 0 || d[lag] < d[best]) best = lag
    }
    if (best < 0 || d[best] > this.maxAperiodicity) return null

    const [a, b, c] = [d[best - 1], d[best], d[best + 1]]
    const denominator = a - 2 * b + c
    const shift = denominator > 0 ? (0.5 * (a - c)) / denominator : 0
    const value = b - 0.25 * (a - c) * shift
    return { hz: this.sampleRate / (best + shift), clarity: Math.min(1, Math.max(0, 1 - value)) }
  }

  /** Tính d'(τ); trả về false nếu khung im lặng. */
  private computeDifference(x: Float32Array): boolean {
    const { re, im, d, window } = this
    const size = re.length
    re.fill(0)
    im.fill(0)
    for (let i = 0; i < window; i++) re[i] = x[i]
    im.set(x)
    fft(re, im)
    // Tách phổ A (cửa sổ đầu) và B (cả khung) từ một FFT, rồi lấy liên hợp của conj(A)·B.
    const half = size >> 1
    for (let k = 0; k <= half; k++) {
      const m = (size - k) & (size - 1)
      const ar = (re[k] + re[m]) / 2
      const ai = (im[k] - im[m]) / 2
      const br = (im[k] + im[m]) / 2
      const bi = (re[m] - re[k]) / 2
      const pr = ar * br + ai * bi
      const pi = ar * bi - ai * br
      re[k] = pr
      im[k] = -pi
      re[m] = pr
      im[m] = pi
    }
    fft(re, im)

    let first = 0
    for (let i = 0; i < window; i++) first += x[i] * x[i]
    if (first < 1e-9) return false
    let shifted = first
    let sum = 0
    d[0] = 1
    for (let lag = 1; lag < d.length; lag++) {
      shifted += x[lag + window - 1] * x[lag + window - 1] - x[lag - 1] * x[lag - 1]
      const difference = Math.max(0, first + shifted - (2 * re[lag]) / size)
      sum += difference
      d[lag] = sum > 0 ? (difference * lag) / sum : 1
    }
    return true
  }
}
