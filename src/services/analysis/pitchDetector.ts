import { fft } from './spectrum'

export interface Pitch {
  /** Tần số cơ bản (Hz) */
  hz: number
  /** Độ tuần hoàn 0..1; càng gần 1 càng giống một nốt đơn rõ ràng */
  clarity: number
}

export interface SpectralPeak {
  hz: number
  /** Biên độ tuyến tính */
  amplitude: number
}

/** Dải tần số cơ bản của đàn 88 phím (A0 = 27,5 Hz, C8 = 4186 Hz), có nới biên */
export const MIN_PITCH_HZ = 26
export const MAX_PITCH_HZ = 4400
/** Chọn đỉnh đầu tiên cao ít nhất bằng tỉ lệ này so với đỉnh cao nhất */
const PEAK_RATIO = 0.9
const MIN_CLARITY = 0.7
/** Trên tần số này độ trễ chỉ còn vài mẫu nên đỉnh phổ chính xác hơn tự tương quan */
const HIGH_PITCH_HZ = 2000

/** Nội suy parabol quanh vị trí i: trả về [vị trí, giá trị] của đỉnh. */
function interpolate(y: ArrayLike<number>, i: number): [number, number] {
  const a = y[i - 1]
  const b = y[i]
  const c = y[i + 1]
  const denominator = a - 2 * b + c
  if (denominator === 0) return [i, b]
  const shift = (0.5 * (a - c)) / denominator
  return [i + shift, b - 0.25 * (a - c) * shift]
}

/**
 * Tìm tần số cơ bản của nốt đơn bằng tự tương quan chuẩn hoá (NSDF, McLeod).
 * Không dùng cho hợp âm: khi nhiều nốt cùng vang, xem các đỉnh phổ.
 */
export class PitchDetector {
  private readonly re: Float64Array
  private readonly im: Float64Array
  private readonly nsdf: Float64Array
  private readonly minLag: number
  readonly frameSize: number
  readonly sampleRate: number

  constructor(sampleRate: number, frameSize: number) {
    this.sampleRate = sampleRate
    this.frameSize = frameSize
    this.re = new Float64Array(frameSize * 2)
    this.im = new Float64Array(frameSize * 2)
    this.nsdf = new Float64Array(Math.min(Math.ceil(sampleRate / MIN_PITCH_HZ) + 2, frameSize))
    this.minLag = Math.max(2, Math.floor(sampleRate / MAX_PITCH_HZ))
  }

  detect(frame: Float32Array): Pitch | null {
    this.computeNsdf(frame)
    const { nsdf } = this
    // Bỏ qua thuỳ đầu quanh độ trễ 0, rồi lấy đỉnh cao nhất của mỗi đoạn dương.
    let lag = 1
    while (lag < nsdf.length && nsdf[lag] > 0) lag++
    const peaks: number[] = []
    let best = -1
    for (; lag < nsdf.length - 1; lag++) {
      if (nsdf[lag] <= 0) {
        if (best > 0) peaks.push(best)
        best = -1
      } else if (
        lag >= this.minLag &&
        nsdf[lag] >= nsdf[lag - 1] &&
        nsdf[lag] > nsdf[lag + 1] &&
        (best < 0 || nsdf[lag] > nsdf[best])
      ) {
        best = lag
      }
    }
    if (best > 0) peaks.push(best)
    if (peaks.length === 0) return null

    const refined = peaks.map((p) => interpolate(nsdf, p))
    const highest = Math.max(...refined.map(([, value]) => value))
    const [period, clarity] = refined.find(([, value]) => value >= PEAK_RATIO * highest)!
    if (clarity < MIN_CLARITY) return null
    return { hz: this.sampleRate / period, clarity: Math.min(clarity, 1) }
  }

  private computeNsdf(frame: Float32Array) {
    const { re, im, nsdf, frameSize } = this
    re.fill(0)
    im.fill(0)
    re.set(frame)
    let energy = 0
    for (let i = 0; i < frameSize; i++) energy += 2 * frame[i] * frame[i]
    fft(re, im)
    for (let i = 0; i < re.length; i++) {
      re[i] = re[i] * re[i] + im[i] * im[i]
      im[i] = 0
    }
    fft(re, im) // phổ công suất đối xứng nên FFT thuận cũng là FFT ngược (chưa chia N)
    for (let lag = 0; lag < nsdf.length; lag++) {
      nsdf[lag] = energy > 1e-12 ? (2 * re[lag]) / re.length / energy : 0
      energy -= frame[lag] * frame[lag] + frame[frameSize - 1 - lag] * frame[frameSize - 1 - lag]
    }
  }
}

/**
 * Tần số cơ bản của khung, kết hợp tự tương quan với các đỉnh phổ (đã xếp giảm dần).
 * Trả về null nếu không có nốt đơn rõ ràng, ví dụ nhiễu hoặc hợp âm.
 */
export function estimatePitch(detector: PitchDetector, frame: Float32Array, peaks: SpectralPeak[]): Pitch | null {
  if (peaks.length === 0) return null
  if (peaks[0].hz > HIGH_PITCH_HZ) {
    const total = peaks.reduce((sum, p) => sum + p.amplitude, 0)
    const clarity = peaks[0].amplitude / total
    return clarity >= 0.5 ? { hz: peaks[0].hz, clarity } : null
  }
  const pitch = detector.detect(frame)
  if (!pitch) return null
  // Hợp âm có thể tạo chu kỳ chung thấp hơn mọi nốt; nốt thật phải có hoạ âm 1–3.
  const supported = peaks.some(({ hz }) => {
    const harmonic = Math.round(hz / pitch.hz)
    return harmonic >= 1 && harmonic <= 3 && Math.abs(hz - harmonic * pitch.hz) < Math.max(0.03 * hz, 6)
  })
  return supported ? pitch : null
}

/** Các đỉnh phổ mạnh nhất, xếp theo biên độ giảm dần. */
export function findSpectralPeaks(
  spectrum: Float32Array,
  sampleRate: number,
  { maxPeaks = 6, rangeDb = 30, minAmplitude = 1e-4 } = {},
): SpectralPeak[] {
  const binHz = sampleRate / (spectrum.length * 2)
  let max = 0
  for (const v of spectrum) if (v > max) max = v
  const floor = Math.max(max * 10 ** (-rangeDb / 20), minAmplitude)
  const peaks: SpectralPeak[] = []
  for (let i = 2; i < spectrum.length - 1; i++) {
    const v = spectrum[i]
    if (v < floor || v < spectrum[i - 1] || v <= spectrum[i + 1]) continue
    const logs = [spectrum[i - 1], v, spectrum[i + 1]].map((x) => Math.log(x + 1e-12))
    const [position, height] = interpolate(logs, 1)
    peaks.push({ hz: (i - 1 + position) * binHz, amplitude: Math.exp(height) })
  }
  return peaks.sort((a, b) => b.amplitude - a.amplitude).slice(0, maxPeaks)
}
