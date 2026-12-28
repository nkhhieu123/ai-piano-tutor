import type { Hand, NoteEvent } from '../../types'

/** Sai số thời gian (giây) để coi một nốt là "đang cần đánh" ngay tại điểm bắt đầu. */
export const ACTIVE_EPSILON = 0.01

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

/**
 * Các nốt đang vang tại thời điểm `time` (startTime ≤ time < startTime + duration).
 * `maxDuration` giúp giới hạn phạm vi duyệt ngược.
 */
export function getActiveNotes(
  notes: readonly NoteEvent[],
  time: number,
  maxDuration = maxNoteDuration(notes),
): NoteEvent[] {
  const end = upperBound(notes, time + ACTIVE_EPSILON)
  const result: NoteEvent[] = []
  for (let i = end - 1; i >= 0; i--) {
    const n = notes[i]
    if (n.startTime < time - maxDuration - ACTIVE_EPSILON) break
    if (n.startTime + n.duration > time) result.push(n)
  }
  return result.reverse()
}

/** Các nốt bắt đầu sau `time` thuộc `count` thời điểm (hợp âm) kế tiếp. */
export function getUpcomingNotes(notes: readonly NoteEvent[], time: number, count = 1): NoteEvent[] {
  const result: NoteEvent[] = []
  let i = upperBound(notes, time + ACTIVE_EPSILON)
  let groups = 0
  let lastStart = Number.NaN
  for (; i < notes.length; i++) {
    const n = notes[i]
    if (n.startTime !== lastStart) {
      if (groups === count) break
      groups++
      lastStart = n.startTime
    }
    result.push(n)
  }
  return result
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

/** Map midi → tay cho các nốt (dùng để tô sáng phím). */
export function toKeyHandMap(notes: readonly NoteEvent[]): Map<number, Hand> {
  const map = new Map<number, Hand>()
  for (const n of notes) map.set(n.midi, n.hand)
  return map
}
