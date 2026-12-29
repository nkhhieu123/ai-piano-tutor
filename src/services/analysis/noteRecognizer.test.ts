import { feed, loadPianoSequence, mix, PIANO_SEQUENCE, TEST_SAMPLE_RATE, whiteNoise } from '../../test/audio'
import { AudioAnalyzer } from './audioAnalyzer'
import type { NoteDetection } from './noteRecognizer'

function recognize(samples: Float32Array): NoteDetection[] {
  const analyzer = new AudioAnalyzer(TEST_SAMPLE_RATE)
  const notes: NoteDetection[] = []
  feed(samples, (chunk) => analyzer.push(chunk, (f) => f.note && notes.push(f.note)))
  return notes
}

describe('NoteRecognizer (đàn piano thật)', () => {
  it.each([
    ['không nhiễu', null],
    ['nhiễu -50 dB', -50],
  ])('mỗi lần đánh cho đúng một nốt, cao độ ổn định: %s', (_, noiseDb) => {
    const piano = loadPianoSequence()
    const notes = recognize(noiseDb === null ? piano : mix(piano, whiteNoise(8, noiseDb)))
    expect(notes).toHaveLength(PIANO_SEQUENCE.length)
    notes.slice(0, -1).forEach((note, i) => {
      expect(note.midi).toBe(PIANO_SEQUENCE[i].midis[0])
      expect(note.stability).toBeGreaterThan(0.8)
      expect(Math.abs(note.cents)).toBeLessThan(25)
      expect(note.source).toBe('piano')
    })
  })

  it('hợp âm không bị báo thành một nốt đơn ổn định', () => {
    const chord = recognize(loadPianoSequence()).at(-1)!
    expect(chord.midi === null || chord.stability < 0.5).toBe(true)
  })

  it('chỉ có nhiễu: không có nốt', () => {
    expect(recognize(whiteNoise(5, -40))).toEqual([])
  })
})
