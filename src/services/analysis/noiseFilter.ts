/** Đổi RMS sang dBFS, chặn dưới ở -100 dB. */
export function toDb(rms: number): number {
  return rms > 1e-5 ? 20 * Math.log10(rms) : -100
}

export function rmsOf(samples: Float32Array, from = 0): number {
  let sum = 0
  for (let i = from; i < samples.length; i++) sum += samples[i] * samples[i]
  return Math.sqrt(sum / Math.max(samples.length - from, 1))
}

/**
 * Lọc thông cao Butterworth bậc 2: loại DC, tiếng ù và rung nền tần số thấp
 * nằm dưới nốt thấp nhất của đàn (A0 = 27,5 Hz). Giữ trạng thái giữa các gói.
 */
export class HighPassFilter {
  private x1 = 0
  private x2 = 0
  private y1 = 0
  private y2 = 0
  private readonly b0: number
  private readonly a1: number
  private readonly a2: number

  constructor(sampleRate: number, cutoffHz = 25) {
    const k = Math.tan((Math.PI * cutoffHz) / sampleRate)
    const norm = 1 / (1 + Math.SQRT2 * k + k * k)
    this.b0 = norm
    this.a1 = 2 * (k * k - 1) * norm
    this.a2 = (1 - Math.SQRT2 * k + k * k) * norm
  }

  process(input: Float32Array): Float32Array {
    const out = new Float32Array(input.length)
    for (let i = 0; i < input.length; i++) {
      const x = input[i]
      const y = this.b0 * (x - 2 * this.x1 + this.x2) - this.a1 * this.y1 - this.a2 * this.y2
      this.x2 = this.x1
      this.x1 = x
      this.y2 = this.y1
      this.y1 = y
      out[i] = y
    }
    return out
  }
}

export interface GateState {
  /** Mức nhiễu nền ước lượng (dBFS) */
  floorDb: number
  /** true khi tín hiệu nổi rõ trên nhiễu nền */
  open: boolean
}

const OPEN_MARGIN_DB = 10
const CLOSE_MARGIN_DB = 5
/** Dưới mức này luôn coi là im lặng */
const MIN_SIGNAL_DB = -60
const MIN_FLOOR_DB = -90
const MAX_FLOOR_DB = -25
/** Tốc độ nâng mức nền (dB/giây) khi cổng đóng / khi cổng mở */
const RISE_CLOSED = 12
const RISE_OPEN = 1.5
const FALL_SECONDS = 0.15

/**
 * Cổng nhiễu thích nghi: bám theo mức nhiễu nền (hạ nhanh, nâng chậm) và chỉ mở
 * khi tín hiệu cao hơn nền đủ xa. Ngưỡng đóng thấp hơn ngưỡng mở để không chập chờn.
 */
export class NoiseGate {
  private floorDb: number | null = null
  private open = false

  /** @param dt thời gian từ khung trước (giây) */
  update(levelDb: number, dt: number): GateState {
    const level = Math.max(levelDb, MIN_FLOOR_DB)
    if (this.floorDb === null) this.floorDb = Math.min(level, MAX_FLOOR_DB)
    else if (level < this.floorDb) this.floorDb += (level - this.floorDb) * (1 - Math.exp(-dt / FALL_SECONDS))
    else this.floorDb = Math.min(level, MAX_FLOOR_DB, this.floorDb + (this.open ? RISE_OPEN : RISE_CLOSED) * dt)

    const margin = this.open ? CLOSE_MARGIN_DB : OPEN_MARGIN_DB
    this.open = levelDb > Math.max(this.floorDb + margin, MIN_SIGNAL_DB)
    return { floorDb: this.floorDb, open: this.open }
  }
}
