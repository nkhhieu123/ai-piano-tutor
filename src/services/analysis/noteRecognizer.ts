import { hzToMidi } from '../music/pitchMath'
import { freshPeaks, resolveFundamental } from './harmonics'
import type { Onset } from './onsetDetector'
import type { SpectralPeak } from './pitchDetector'
import type { SoundSource, SourceVerdict } from './sourceClassifier'

/** Kết luận về một lần đánh, có khoảng 0,2 giây sau khi nốt bắt đầu. */
export interface NoteDetection {
  /** Thời điểm bắt đầu (giây, cùng mốc với AnalysisFrame.time) */
  startTime: number
  /** Nốt nghe được; null khi không có một cao độ rõ ràng (hợp âm, tiếng ồn) */
  midi: number | null
  /** Độ lệch so với cao độ chuẩn (cent) */
  cents: number
  /** Độ ổn định của cao độ: tỉ lệ khung cho cùng một nốt, 0..1 */
  stability: number
  source: SoundSource
  /** Mức to nhất của nốt (dBFS) */
  levelDb: number
  /** Mức tăng so với ngay trước khi đánh (dB) */
  riseDb: number
  /** Mọi đỉnh phổ đang vang (phổ mịn), giảm dần theo biên độ */
  peaks: SpectralPeak[]
  /** Riêng các đỉnh do lần đánh này tạo ra, không gồm tiếng ngân từ trước */
  freshPeaks: SpectralPeak[]
}

export interface RecognizerInput {
  time: number
  levelDb: number
  signal: boolean
  /** Tần số từ YIN, chưa kiểm tra */
  yinHz: number | null
  peaks: SpectralPeak[]
  onset: Onset | null
  verdict: SourceVerdict | null
  /** Phổ mịn của đoạn âm kết thúc tại một thời điểm vừa qua (tốn thêm một FFT) */
  finePeaks: (endTime: number) => SpectralPeak[]
}

/** Bỏ qua phần đầu nốt, khi khung phân tích còn lẫn âm trước đó (giây) */
const SETTLE_SECONDS = 0.09
/** Nhớ vài khung để biết âm nào đã vang sẵn trước khi đánh */
const HISTORY_FRAMES = 12
/** Lùi lại một chút để chắc chắn khung "trước khi đánh" chưa chứa nốt mới */
const BEFORE_MARGIN_SECONDS = 0.01

interface Snapshot {
  time: number
  levelDb: number
  peaks: SpectralPeak[]
}

interface ActiveNote {
  startTime: number
  before: Snapshot | undefined
  levelDb: number
  /** Tần số từng khung; null nếu khung đó không có cao độ rõ */
  pitches: (number | null)[]
  finePeaksBefore: SpectralPeak[]
}

/**
 * Gộp kết quả nhiều khung của một lần đánh thành một kết luận duy nhất, nhờ đó mỗi
 * lần đánh chỉ sinh ra đúng một nốt dù âm còn ngân lâu.
 */
export class NoteRecognizer {
  private history: Snapshot[] = []
  private active: ActiveNote | null = null

  update(input: RecognizerInput): NoteDetection | null {
    const { time, levelDb, peaks, onset, verdict } = input
    let detection: NoteDetection | null = null
    if (this.active && verdict?.startTime === this.active.startTime) {
      detection = conclude(this.active, verdict.source, input.finePeaks(time))
      this.active = null
    }
    if (onset) {
      const beforeTime = onset.time - BEFORE_MARGIN_SECONDS
      this.active = {
        startTime: onset.time,
        before: this.history.findLast((s) => s.time <= beforeTime),
        levelDb,
        pitches: [],
        finePeaksBefore: input.finePeaks(beforeTime),
      }
    }
    if (this.active) {
      this.active.levelDb = Math.max(this.active.levelDb, levelDb)
      if (input.signal && time - this.active.startTime >= SETTLE_SECONDS) this.collect(this.active, input)
    }
    this.history.push({ time, levelDb, peaks })
    if (this.history.length > HISTORY_FRAMES) this.history.shift()
    return detection
  }

  private collect(note: ActiveNote, { yinHz, peaks }: RecognizerInput) {
    note.pitches.push(resolveFundamental(yinHz, freshPeaks(peaks, note.before?.peaks ?? [])))
  }
}

/** Lấy nốt xuất hiện ở nhiều khung nhất, độ lệch là trung vị của các khung đó. */
function conclude(note: ActiveNote, source: SoundSource, peaks: SpectralPeak[]): NoteDetection {
  const votes = new Map<number, number[]>()
  for (const hz of note.pitches) {
    if (hz === null) continue
    const { midi, cents } = hzToMidi(hz)
    votes.set(midi, [...(votes.get(midi) ?? []), cents])
  }
  let midi: number | null = null
  let cents: number[] = []
  for (const [candidate, list] of votes) if (list.length > cents.length) [midi, cents] = [candidate, list]
  cents.sort((a, b) => a - b)
  return {
    startTime: note.startTime,
    midi,
    cents: cents[cents.length >> 1] ?? 0,
    stability: note.pitches.length > 0 ? cents.length / note.pitches.length : 0,
    source,
    levelDb: note.levelDb,
    riseDb: note.levelDb - (note.before?.levelDb ?? -100),
    peaks,
    freshPeaks: freshPeaks(peaks, note.finePeaksBefore),
  }
}
