import { makeNote } from '../../test/fixtures'
import { getNotesInWindow, sortNotes, upperBound } from './noteQueries'

const notes = sortNotes([
  makeNote(48, 0, 2, 'left'),
  makeNote(64, 0, 0.5),
  makeNote(62, 0.5, 0.5),
  makeNote(60, 1, 1),
  makeNote(67, 1, 1),
  makeNote(72, 3, 0.5),
])

describe('noteQueries', () => {
  it('sắp xếp theo thời gian rồi cao độ', () => {
    expect(notes.map((n) => n.midi)).toEqual([48, 64, 62, 60, 67, 72])
  })

  it('upperBound', () => {
    expect(upperBound(notes, -1)).toBe(0)
    expect(upperBound(notes, 0)).toBe(2)
    expect(upperBound(notes, 10)).toBe(6)
  })

  it('nốt trong cửa sổ hiển thị', () => {
    expect(getNotesInWindow(notes, 1.5, 2.9).map((n) => n.name)).toEqual(['C3', 'C4', 'G4'])
    expect(getNotesInWindow(notes, 2.6, 3.1).map((n) => n.name)).toEqual(['C5'])
  })
})
