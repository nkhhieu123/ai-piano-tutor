import type { PracticeFeedback } from '../../services/practice/practiceSession'
import type { KeyFlash } from './PianoKeyboard'

/** Phím cần loé sáng cho một lần đánh: xanh ở nốt đúng, đỏ ở phím bấm sai. */
export function flashFor(feedback: PracticeFeedback | null): KeyFlash | null {
  if (!feedback) return null
  const { id, verdict, heard, expected } = feedback
  if (verdict === 'correct') return { id, kind: 'correct', midis: expected }
  if (verdict === 'wrong') return { id, kind: 'wrong', midis: heard.filter((m) => !expected.includes(m)) }
  return null
}
