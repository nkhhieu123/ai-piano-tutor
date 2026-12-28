import type { Onset } from './onsetDetector'

export type NoteOffReason = 'released' | 'reattack'

export interface NoteOff {
  /** Thời điểm kết thúc nốt (giây) */
  time: number
  startTime: number
  reason: NoteOffReason
}

/** Nốt được coi là đã tắt khi giảm quá mức này so với đỉnh (dB) */
const RELEASE_DROP_DB = 35
/** Phải thấp hơn ngưỡng liên tục trong khoảng này (giây) để tránh kết thúc nhầm */
const RELEASE_HOLD = 0.03

/**
 * Xác định thời điểm kết thúc nốt: khi âm lượng tắt về nhiễu nền / giảm sâu so
 * với đỉnh, hoặc khi có nốt mới được đánh.
 */
export class NoteSegmenter {
  private start: number | null = null
  private peakDb = -Infinity
  private belowSince: number | null = null

  update(time: number, levelDb: number, signal: boolean, onset: Onset | null): NoteOff | null {
    if (onset) {
      const off: NoteOff | null =
        this.start === null
          ? null
          : { time: this.belowSince ?? onset.time, startTime: this.start, reason: 'reattack' }
      this.start = onset.time
      this.peakDb = levelDb
      this.belowSince = null
      return off
    }
    if (this.start === null) return null
    this.peakDb = Math.max(this.peakDb, levelDb)
    if (signal && levelDb > this.peakDb - RELEASE_DROP_DB) {
      this.belowSince = null
      return null
    }
    this.belowSince ??= time
    if (time - this.belowSince < RELEASE_HOLD) return null
    const off: NoteOff = { time: this.belowSince, startTime: this.start, reason: 'released' }
    this.start = null
    this.belowSince = null
    return off
  }
}
