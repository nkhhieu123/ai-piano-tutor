import type { NoteOff } from './noteSegmenter'
import type { Onset } from './onsetDetector'
import type { SpectralPeak } from './pitchDetector'

/** unclear: âm quá ngắn hoặc quá nhỏ để kết luận */
export type SoundSource = 'piano' | 'other' | 'unclear'

export interface SourceVerdict {
  /** Thời điểm bắt đầu của âm được phân loại (giây) */
  startTime: number
  source: SoundSource
  /** Phần năng lượng nằm trong các đỉnh phổ, 0..1 */
  tonality: number
  /** Phần năng lượng của các đỉnh giữ nguyên tần số, 0..1 */
  stability: number
}

/** Bỏ qua tiếng búa đập phím ở đầu nốt (giây) */
const SETTLE_SECONDS = 0.11
/** So với khung trước đó bấy nhiêu bước */
const COMPARE_HOPS = 6
const DECIDE_FRAMES = 8
const MIN_FRAMES = 4
const MIN_TONALITY = 0.5
const MIN_STABILITY = 0.45
const PEAK_HALF_WIDTH = 2
const MAX_HZ = 12000

/** Tỉ lệ năng lượng nằm quanh các đỉnh so với toàn phổ. */
export function tonalityOf(spectrum: Float32Array, peaks: SpectralPeak[], sampleRate: number): number {
  const binHz = sampleRate / (spectrum.length * 2)
  const end = Math.min(spectrum.length, Math.round(MAX_HZ / binHz))
  const counted = new Uint8Array(end)
  let total = 0
  for (let i = 2; i < end; i++) total += spectrum[i] * spectrum[i]
  let tonal = 0
  for (const { hz } of peaks) {
    const center = Math.round(hz / binHz)
    for (let i = Math.max(2, center - PEAK_HALF_WIDTH); i <= Math.min(end - 1, center + PEAK_HALF_WIDTH); i++) {
      if (!counted[i]) tonal += spectrum[i] * spectrum[i]
      counted[i] = 1
    }
  }
  return total > 0 ? tonal / total : 0
}

/** Tỉ lệ năng lượng của các đỉnh có mặt ở cùng tần số trong khung trước. */
export function stabilityOf(peaks: SpectralPeak[], previous: SpectralPeak[]): number {
  let total = 0
  let stable = 0
  for (const { hz, amplitude } of peaks) {
    const energy = amplitude * amplitude
    total += energy
    if (previous.some((p) => Math.abs(p.hz - hz) < Math.max(1.5, hz * 0.006))) stable += energy
  }
  return total > 0 ? stable / total : 0
}

/**
 * Phân biệt nốt piano với âm khác sau mỗi lần đánh. Dây đàn rung ở các tần số cố
 * định; giọng nói có hoạ âm nhưng cao độ trượt liên tục; tiếng gõ, vỗ tay, tiếng xì
 * có phổ trải rộng. Nhạc cụ khác có cao độ cố định vẫn có thể bị nhận là piano.
 */
export class SourceClassifier {
  private history: SpectralPeak[][] = []
  private start: number | null = null
  private frames = 0
  private tonality = 0
  private stability = 0

  update(
    time: number,
    peaks: SpectralPeak[],
    tonality: () => number,
    onset: Onset | null,
    offset: NoteOff | null,
  ): SourceVerdict | null {
    let verdict: SourceVerdict | null = null
    if (this.start !== null && (onset || offset)) verdict = this.finish()
    if (onset) {
      this.start = onset.time
      this.frames = 0
      this.tonality = 0
      this.stability = 0
    }

    const previous = this.history.length === COMPARE_HOPS ? this.history[0] : null
    if (this.start !== null && previous && peaks.length > 0 && time - this.start >= SETTLE_SECONDS) {
      this.frames++
      this.tonality += tonality()
      this.stability += stabilityOf(peaks, previous)
      if (this.frames === DECIDE_FRAMES) verdict = this.finish()
    }
    this.history.push(peaks)
    if (this.history.length > COMPARE_HOPS) this.history.shift()
    return verdict
  }

  private finish(): SourceVerdict {
    const count = Math.max(this.frames, 1)
    const tonality = this.tonality / count
    const stability = this.stability / count
    const isPiano = tonality >= MIN_TONALITY && stability >= MIN_STABILITY
    const source: SoundSource = this.frames < MIN_FRAMES ? 'unclear' : isPiano ? 'piano' : 'other'
    const verdict = { startTime: this.start!, source, tonality, stability }
    this.start = null
    return verdict
  }
}
