import { findPeakNear } from '../analysis/harmonics'
import type { NoteDetection } from '../analysis/noteRecognizer'
import type { SpectralPeak } from '../analysis/pitchDetector'
import { midiToHz } from '../music/pitchMath'

export type MatchVerdict = 'correct' | 'partial' | 'wrong' | 'ignored'
export type MatchReason = 'match' | 'missing-notes' | 'wrong-note' | 'wrong-octave' | 'no-pitch' | 'off-pitch' | 'not-piano' | 'unclear' | 'too-quiet' | 'unstable'

export interface MatchResult {
  /** 'partial': hợp âm mới đủ một phần, chờ các nốt còn lại */
  /** 'ignored': chưa đủ căn cứ để nói đúng hay sai, tiếp tục chờ */
  verdict: MatchVerdict
  reason: MatchReason
  /** Các nốt nghe được */
  heard: number[]
}

/** So một nốt nghe được với nốt cần đánh: phải đúng cả tên nốt lẫn quãng tám. */
export function compareNote(heard: number, target: number): MatchResult {
  if (heard === target) return { verdict: 'correct', reason: 'match', heard: [heard] }
  const sameName = (heard - target) % 12 === 0
  return { verdict: 'wrong', reason: sameName ? 'wrong-octave' : 'wrong-note', heard: [heard] }
}

export interface MatchOptions {
  /** Sai số cao độ cho phép so với nốt chuẩn (cent, tối đa 50 = nửa đường tới phím bên cạnh) */
  toleranceCents: number
  /** Độ ổn định cao độ tối thiểu, 0..1 */
  minStability: number
  /** Mức âm tối thiểu (dBFS) */
  minLevelDb: number
}

/** Đàn piano thường lệch vài đến khoảng 20 cent; quá 40 cent thì không chắc là phím nào. */
export const DEFAULT_MATCH_OPTIONS: MatchOptions = { toleranceCents: 40, minStability: 0.5, minLevelDb: -55 }

/** Tín hiệu có đủ tin cậy để so sánh không; trả về lý do nếu không. */
export function checkConfidence(note: NoteDetection, options: MatchOptions = DEFAULT_MATCH_OPTIONS): MatchReason | null {
  if (note.source === 'other') return 'not-piano'
  if (note.source === 'unclear') return 'unclear'
  if (note.levelDb < options.minLevelDb) return 'too-quiet'
  return null
}

/** Sai lệch tần số cho phép khi tìm một nốt của hợp âm trong phổ (tỉ lệ, ≈ 35 cent) */
const CHORD_TOLERANCE = 0.02
const CHORD_MAX_HARMONIC = 10
/** Phần âm lượng tối thiểu phải thuộc về các nốt của hợp âm */
const CHORD_MIN_EXPLAINED = 0.8
/** Một âm ngoài hợp âm mạnh hơn tỉ lệ này so với âm mạnh nhất nghĩa là có phím bấm sai */
const CHORD_STRAY_RATIO = 0.2
/** Dưới tần số này âm cơ bản quá yếu, xác nhận bằng các âm bội 2–5 */
const WEAK_FUNDAMENTAL_HZ = 100

function hasNote(peaks: SpectralPeak[], hz: number): boolean {
  if (findPeakNear(peaks, hz, CHORD_TOLERANCE)) return true
  if (hz >= WEAK_FUNDAMENTAL_HZ) return false
  return [2, 3, 4, 5].filter((n) => findPeakNear(peaks, n * hz, CHORD_TOLERANCE)).length >= 3
}

/**
 * Kiểm tra hợp âm dựa trên các nốt đã biết trước: mỗi nốt phải có âm cơ bản trong phổ
 * và những âm do lần đánh này tạo ra gần như đều thuộc về các nốt đó.
 */
function matchChord(peaks: SpectralPeak[], fresh: SpectralPeak[], targets: number[]): MatchResult {
  const frequencies = targets.map(midiToHz)
  const heard = targets.filter((_, i) => hasNote(peaks, frequencies[i]))
  let total = 0
  let explained = 0
  let strongest = 0
  let strongestStray = 0
  for (const { hz, amplitude } of fresh) {
    total += amplitude
    strongest = Math.max(strongest, amplitude)
    const belongs = frequencies.some((f) => {
      const n = Math.round(hz / f)
      return n >= 1 && n <= CHORD_MAX_HARMONIC && Math.abs(hz / (n * f) - 1) <= CHORD_TOLERANCE
    })
    if (belongs) explained += amplitude
    else strongestStray = Math.max(strongestStray, amplitude)
  }
  if (total === 0) return { verdict: 'ignored', reason: 'no-pitch', heard: [] }
  if (explained / total < CHORD_MIN_EXPLAINED || strongestStray > strongest * CHORD_STRAY_RATIO) {
    return { verdict: 'wrong', reason: 'wrong-note', heard }
  }
  if (heard.length < targets.length) return { verdict: 'partial', reason: 'missing-notes', heard }
  return { verdict: 'correct', reason: 'match', heard }
}

/**
 * Kết luận một lần đánh nghe từ microphone so với (các) nốt cần đánh.
 * Chỉ trả về 'correct' khi tín hiệu đáng tin, đúng cao độ và đủ mọi nốt.
 */
export function matchDetection(
  note: NoteDetection,
  targets: number[],
  options: MatchOptions = DEFAULT_MATCH_OPTIONS,
): MatchResult {
  const doubt = checkConfidence(note, options)
  if (doubt) return { verdict: 'ignored', reason: doubt, heard: [] }
  if (targets.length > 1) return matchChord(note.peaks, note.freshPeaks, targets)
  if (note.midi === null) return { verdict: 'ignored', reason: 'no-pitch', heard: [] }
  if (note.stability < options.minStability) return { verdict: 'ignored', reason: 'unstable', heard: [] }
  if (Math.abs(note.cents) > options.toleranceCents) {
    return { verdict: 'ignored', reason: 'off-pitch', heard: [note.midi] }
  }
  return compareNote(note.midi, targets[0])
}
