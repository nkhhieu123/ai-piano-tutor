import type { NoteDetection } from '../analysis/noteRecognizer'

export type MatchVerdict = 'correct' | 'wrong' | 'ignored'
export type MatchReason = 'match' | 'wrong-note' | 'wrong-octave' | 'no-pitch' | 'off-pitch' | 'not-piano' | 'unclear' | 'too-quiet' | 'unstable'

export interface MatchResult {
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

/** Kết luận một lần đánh nghe từ microphone so với nốt cần đánh. */
export function matchDetection(
  note: NoteDetection,
  target: number,
  options: MatchOptions = DEFAULT_MATCH_OPTIONS,
): MatchResult {
  const doubt = checkConfidence(note, options)
  if (doubt) return { verdict: 'ignored', reason: doubt, heard: [] }
  if (note.midi === null) return { verdict: 'ignored', reason: 'no-pitch', heard: [] }
  if (note.stability < options.minStability) return { verdict: 'ignored', reason: 'unstable', heard: [] }
  if (Math.abs(note.cents) > options.toleranceCents) {
    return { verdict: 'ignored', reason: 'off-pitch', heard: [note.midi] }
  }
  return compareNote(note.midi, target)
}
