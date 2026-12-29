import type { Hand, NoteEvent } from '../../types'

/** Tay muốn luyện; 'both' là cả hai tay. */
export type HandFilter = 'both' | 'right' | 'left'

/** Một bước luyện tập: các nốt phải đánh cùng lúc. */
export interface PracticeStep {
  index: number
  startTime: number
  /** Các nốt không trùng cao độ, từ thấp đến cao */
  notes: NoteEvent[]
}

/** Các nốt bắt đầu cách nhau không quá khoảng này (giây) được coi là một hợp âm */
const CHORD_WINDOW = 0.03

const matchesHand = (hand: Hand, filter: HandFilter) => filter === 'both' || hand === 'unknown' || hand === filter

/** Chia bài nhạc (đã sắp xếp theo thời gian) thành các bước cần đánh. */
export function buildPracticeSteps(notes: readonly NoteEvent[], hand: HandFilter = 'both'): PracticeStep[] {
  const steps: PracticeStep[] = []
  for (const note of notes) {
    if (!matchesHand(note.hand, hand)) continue
    const last = steps.at(-1)
    if (last && note.startTime - last.startTime <= CHORD_WINDOW) {
      if (!last.notes.some((n) => n.midi === note.midi)) last.notes.push(note)
    } else {
      steps.push({ index: steps.length, startTime: note.startTime, notes: [note] })
    }
  }
  for (const step of steps) step.notes.sort((a, b) => a.midi - b.midi)
  return steps
}

/** Bước gần nhất với một thời điểm trong bài (dùng khi người dùng tua). */
export function stepIndexAt(steps: readonly PracticeStep[], time: number): number {
  let best = 0
  for (const step of steps) {
    if (Math.abs(step.startTime - time) < Math.abs(steps[best].startTime - time)) best = step.index
  }
  return best
}
