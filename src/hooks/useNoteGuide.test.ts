import { renderHook } from '@testing-library/react'
import { makeNote } from '../test/fixtures'
import { useNoteGuide } from './useNoteGuide'

const notes = [makeNote(48, 0, 2, 'left'), makeNote(64, 0, 1), makeNote(67, 1, 1)]

describe('useNoteGuide', () => {
  it('đồng bộ phím cần đánh với vị trí thời gian', () => {
    const { result, rerender } = renderHook(({ t }) => useNoteGuide(notes, t), { initialProps: { t: 0 } })
    expect([...result.current.requestedKeys]).toEqual([
      [48, 'left'],
      [64, 'right'],
    ])
    expect(result.current.current.map((n) => n.name)).toEqual(['E4', 'C3'])
    expect(result.current.upcoming.map((n) => n.name)).toEqual(['G4'])
    rerender({ t: 1.5 })
    expect([...result.current.requestedKeys.keys()]).toEqual([48, 67])
  })

  it('giữ nguyên tham chiếu khi tập nốt không đổi', () => {
    const { result, rerender } = renderHook(({ t }) => useNoteGuide(notes, t), { initialProps: { t: 0.1 } })
    const first = result.current
    rerender({ t: 0.2 })
    expect(result.current).toBe(first)
  })
})
