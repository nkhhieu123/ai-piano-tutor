import { feed, loadPianoSequence, PIANO_SEQUENCE, TEST_SAMPLE_RATE } from '../../test/audio'
import { AudioAnalyzer } from '../analysis/audioAnalyzer'
import type { NoteDetection } from '../analysis/noteRecognizer'
import { compareNote, matchDetection } from './noteMatcher'

function listen(samples: Float32Array): NoteDetection[] {
  const analyzer = new AudioAnalyzer(TEST_SAMPLE_RATE)
  const notes: NoteDetection[] = []
  feed(samples, (chunk) => analyzer.push(chunk, (f) => f.note && notes.push(f.note)))
  return notes
}
const heardSequence = listen(loadPianoSequence())

describe('compareNote', () => {
  it('phải đúng cả tên nốt và quãng tám', () => {
    expect(compareNote(60, 60)).toMatchObject({ verdict: 'correct', reason: 'match' })
    expect(compareNote(62, 60)).toMatchObject({ verdict: 'wrong', reason: 'wrong-note' })
    expect(compareNote(72, 60)).toMatchObject({ verdict: 'wrong', reason: 'wrong-octave' })
    expect(compareNote(48, 60)).toMatchObject({ verdict: 'wrong', reason: 'wrong-octave' })
  })
})

describe('so sánh nốt nghe từ đàn piano thật', () => {
  it('nốt đơn: đúng với chính nó, sai với nốt lân cận và quãng tám khác', () => {
    PIANO_SEQUENCE.slice(0, -1).forEach(({ midis: [played] }, i) => {
      expect(matchDetection(heardSequence[i], played).verdict).toBe('correct')
      for (const other of [-12, -2, -1, 1, 2, 7, 12]) {
        expect(matchDetection(heardSequence[i], played + other).verdict).toBe('wrong')
      }
    })
  })
})
