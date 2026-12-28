import { makeNote } from '../../test/fixtures'
import {
  getActiveNotes,
  getNotesInWindow,
  getUpcomingNotes,
  sortNotes,
  toKeyHandMap,
  upperBound,
} from './noteQueries'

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

  it('nốt đang vang tại một thời điểm, kể cả nốt dài bắt đầu từ trước', () => {
    expect(getActiveNotes(notes, 0).map((n) => n.name)).toEqual(['C3', 'E4'])
    expect(getActiveNotes(notes, 1.2).map((n) => n.name)).toEqual(['C3', 'C4', 'G4'])
    expect(getActiveNotes(notes, 2.5)).toEqual([])
  })

  it('nốt kết thúc đúng tại thời điểm không còn active', () => {
    expect(getActiveNotes(notes, 0.5).map((n) => n.name)).toEqual(['C3', 'D4'])
  })

  it('nốt tiếp theo được nhóm theo hợp âm', () => {
    expect(getUpcomingNotes(notes, 0.6).map((n) => n.name)).toEqual(['C4', 'G4'])
    expect(getUpcomingNotes(notes, 0.6, 2).map((n) => n.name)).toEqual(['C4', 'G4', 'C5'])
    expect(getUpcomingNotes(notes, 5)).toEqual([])
  })

  it('nốt trong cửa sổ hiển thị', () => {
    expect(getNotesInWindow(notes, 1.5, 2.9).map((n) => n.name)).toEqual(['C3', 'C4', 'G4'])
    expect(getNotesInWindow(notes, 2.6, 3.1).map((n) => n.name)).toEqual(['C5'])
  })

  it('map phím → tay', () => {
    expect(toKeyHandMap(getActiveNotes(notes, 0))).toEqual(
      new Map([
        [48, 'left'],
        [64, 'right'],
      ]),
    )
  })
})
