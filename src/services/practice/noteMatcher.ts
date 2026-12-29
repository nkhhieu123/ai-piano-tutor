import type { NoteDetection } from '../analysis/noteRecognizer'

export type MatchVerdict = 'correct' | 'wrong' | 'ignored'
export type MatchReason = 'match' | 'wrong-note' | 'wrong-octave' | 'no-pitch'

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

/** Kết luận một lần đánh nghe từ microphone so với nốt cần đánh. */
export function matchDetection(note: NoteDetection, target: number): MatchResult {
  if (note.midi === null) return { verdict: 'ignored', reason: 'no-pitch', heard: [] }
  return compareNote(note.midi, target)
}
