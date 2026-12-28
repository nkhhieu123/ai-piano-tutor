import type { NoteEvent } from '../../types'

/** Sắp xếp nốt theo thời gian bắt đầu rồi theo cao độ. */
export function sortNotes(notes: NoteEvent[]): NoteEvent[] {
  return [...notes].sort((a, b) => a.startTime - b.startTime || a.midi - b.midi)
}

export function maxNoteDuration(notes: readonly NoteEvent[]): number {
  let max = 0
  for (const n of notes) if (n.duration > max) max = n.duration
  return max
}

/** Chỉ số đầu tiên có startTime > time (notes đã sắp xếp). */
export function upperBound(notes: readonly NoteEvent[], time: number): number {
  let lo = 0
  let hi = notes.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (notes[mid].startTime <= time) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** Các nốt giao với khoảng thời gian [from, to]. */
export function getNotesInWindow(
  notes: readonly NoteEvent[],
  from: number,
  to: number,
  maxDuration = maxNoteDuration(notes),
): NoteEvent[] {
  const end = upperBound(notes, to)
  const result: NoteEvent[] = []
  for (let i = end - 1; i >= 0; i--) {
    const n = notes[i]
    if (n.startTime < from - maxDuration) break
    if (n.startTime + n.duration >= from) result.push(n)
  }
  return result.reverse()
}
