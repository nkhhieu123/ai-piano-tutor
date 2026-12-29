import { useMemo, useState } from 'react'
import type { NoteInfoItem } from '../components/NoteInfoPanel'
import { getActiveNotes, getUpcomingNotes, maxNoteDuration, toKeyHandMap } from '../services/music/noteQueries'
import type { Hand, NoteEvent } from '../types'

export interface NoteGuide {
  /** Phím cần đánh tại thời điểm hiện tại → tay */
  requestedKeys: ReadonlyMap<number, Hand>
  current: NoteInfoItem[]
  upcoming: NoteInfoItem[]
}

const toItems = (notes: NoteEvent[]): NoteInfoItem[] =>
  [...notes].sort((a, b) => b.midi - a.midi).map((n) => ({ name: n.name, hand: n.hand }))

/**
 * Tính nốt cần đánh/nốt tiếp theo tại `time`. Giữ nguyên tham chiếu khi
 * tập nốt không đổi để bàn phím không render lại mỗi khung hình.
 */
export function useNoteGuide(notes: readonly NoteEvent[], time: number): NoteGuide {
  const maxDuration = useMemo(() => maxNoteDuration(notes), [notes])
  const active = getActiveNotes(notes, time, maxDuration)
  const upcoming = getUpcomingNotes(notes, time)
  const key = `${active.map((n) => n.id).join(',')}|${upcoming.map((n) => n.id).join(',')}`

  const [cached, setCached] = useState(() => ({ key, guide: buildGuide(active, upcoming) }))
  if (cached.key !== key) {
    // Cập nhật state dẫn xuất trong lúc render (mẫu được React khuyến nghị).
    const next = { key, guide: buildGuide(active, upcoming) }
    setCached(next)
    return next.guide
  }
  return cached.guide
}

export function buildGuide(active: NoteEvent[], upcoming: NoteEvent[]): NoteGuide {
  return { requestedKeys: toKeyHandMap(active), current: toItems(active), upcoming: toItems(upcoming) }
}
