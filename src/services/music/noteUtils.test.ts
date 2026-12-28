import {
  isBlackKey,
  isInPianoRange,
  midiToNoteName,
  noteNameToMidi,
  octaveOf,
  pitchClassOf,
} from './noteUtils'

describe('noteUtils', () => {
  it('đổi số MIDI sang tên nốt', () => {
    expect(midiToNoteName(21)).toBe('A0')
    expect(midiToNoteName(60)).toBe('C4')
    expect(midiToNoteName(61)).toBe('C#4')
    expect(midiToNoteName(108)).toBe('C8')
  })

  it('tách pitch và octave', () => {
    expect(pitchClassOf(69)).toBe('A')
    expect(octaveOf(69)).toBe(4)
    expect(octaveOf(23)).toBe(0)
    expect(octaveOf(24)).toBe(1)
  })

  it('đổi tên nốt sang số MIDI (#, b, s)', () => {
    expect(noteNameToMidi('C4')).toBe(60)
    expect(noteNameToMidi('F#3')).toBe(54)
    expect(noteNameToMidi('Bb2')).toBe(46)
    expect(noteNameToMidi('Ds1')).toBe(27)
    expect(() => noteNameToMidi('H2')).toThrow()
  })

  it('phân biệt phím đen/trắng', () => {
    const blacks = Array.from({ length: 12 }, (_, i) => 60 + i).filter(isBlackKey)
    expect(blacks.map(midiToNoteName)).toEqual(['C#4', 'D#4', 'F#4', 'G#4', 'A#4'])
  })

  it('kiểm tra phạm vi 88 phím', () => {
    expect(isInPianoRange(20)).toBe(false)
    expect(isInPianoRange(21)).toBe(true)
    expect(isInPianoRange(108)).toBe(true)
    expect(isInPianoRange(109)).toBe(false)
  })

  it('báo lỗi với số MIDI không hợp lệ', () => {
    expect(() => midiToNoteName(128)).toThrow(RangeError)
    expect(() => midiToNoteName(1.5)).toThrow(RangeError)
  })
})
