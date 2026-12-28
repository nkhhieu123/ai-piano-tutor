export interface Onset {
  /** Thời điểm bắt đầu nốt (giây) */
  time: number
  /** Độ mạnh so với ngưỡng (≥ 1) */
  strength: number
}

const MIN_HZ = 60
const MAX_HZ = 6000
const COMPRESSION = 1000
const HISTORY = 20
const THRESHOLD_RATIO = 1.8
const THRESHOLD_OFFSET = 0.12
/** Hai lần đánh gần nhất cách nhau ít nhất (giây) */
const MIN_INTERVAL = 0.07
/**
 * Nốt trầm có thể tăng năng lượng thêm một nhịp nhỏ ngay sau khi đánh. Trong khoảng
 * này (giây), lần đánh mới phải mạnh ít nhất bằng tỉ lệ dưới đây so với lần trước.
 */
const RETRIGGER_WINDOW = 0.15
const RETRIGGER_RATIO = 0.5

/**
 * Phát hiện thời điểm bắt đầu nốt bằng "spectral flux": tổng phần năng lượng
 * TĂNG ở từng tần số so với khung trước. Nhờ xét từng tần số nên vẫn bắt được
 * nốt mới khi nốt cũ còn đang vang. Ngưỡng thích nghi theo trung vị gần đây,
 * và chỉ chọn đỉnh cục bộ (trễ một khung).
 */
export class OnsetDetector {
  private previous: Float32Array | null = null
  private history: number[] = []
  private candidate: { time: number; flux: number; threshold: number; signal: boolean } | null = null
  private beforeCandidate = 0
  private lastOnset = -Infinity
  private lastFlux = 0
  private readonly lowBin: number
  private readonly highBin: number

  constructor(sampleRate: number, fftSize: number) {
    this.lowBin = Math.max(1, Math.round((MIN_HZ * fftSize) / sampleRate))
    this.highBin = Math.min(fftSize / 2, Math.round((MAX_HZ * fftSize) / sampleRate))
  }

  /**
   * @param spectrum phổ biên độ của cửa sổ ngắn
   * @param time thời điểm giữa cửa sổ (giây)
   * @param signal cổng nhiễu đang mở
   */
  update(spectrum: Float32Array, time: number, signal: boolean): Onset | null {
    const current = new Float32Array(this.highBin - this.lowBin)
    let flux = 0
    for (let i = 0; i < current.length; i++) {
      current[i] = Math.log1p(COMPRESSION * spectrum[this.lowBin + i])
      if (this.previous) flux += Math.max(0, current[i] - this.previous[i])
    }
    flux /= current.length
    this.previous = current

    const sorted = [...this.history].sort((a, b) => a - b)
    const median = sorted[sorted.length >> 1] ?? 0
    const threshold = median * THRESHOLD_RATIO + THRESHOLD_OFFSET
    this.history.push(flux)
    if (this.history.length > HISTORY) this.history.shift()

    let onset: Onset | null = null
    const c = this.candidate
    if (
      c &&
      (c.signal || signal) &&
      c.flux > c.threshold &&
      c.flux >= this.beforeCandidate &&
      c.flux > flux &&
      c.time - this.lastOnset >= MIN_INTERVAL &&
      (c.time - this.lastOnset >= RETRIGGER_WINDOW || c.flux >= this.lastFlux * RETRIGGER_RATIO)
    ) {
      this.lastOnset = c.time
      this.lastFlux = c.flux
      onset = { time: c.time, strength: c.flux / c.threshold }
    }
    this.beforeCandidate = c?.flux ?? 0
    this.candidate = { time, flux, threshold, signal }
    return onset
  }
}
