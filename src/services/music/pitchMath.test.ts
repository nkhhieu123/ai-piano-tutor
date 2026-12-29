import { hzToMidi, midiToHz } from './pitchMath'

describe('pitchMath', () => {
  it.each([
    [440, 69],
    [261.63, 60],
    [27.5, 21],
    [4186.01, 108],
  ])('%d Hz → MIDI %d', (hz, midi) => {
    const note = hzToMidi(hz)
    expect(note.midi).toBe(midi)
    expect(Math.abs(note.cents)).toBeLessThan(0.1)
  })

  it('đổi qua lại đúng trên cả 88 phím', () => {
    for (let midi = 21; midi <= 108; midi++) expect(hzToMidi(midiToHz(midi)).midi).toBe(midi)
  })

  it('độ lệch có dấu: cao hơn là dương, thấp hơn là âm', () => {
    expect(hzToMidi(440 * 2 ** (20 / 1200)).cents).toBeCloseTo(20)
    expect(hzToMidi(440 * 2 ** (-30 / 1200)).cents).toBeCloseTo(-30)
  })

  it('từ chối tần số không hợp lệ', () => {
    for (const hz of [0, -1, NaN, Infinity]) expect(() => hzToMidi(hz)).toThrow(RangeError)
  })
})
