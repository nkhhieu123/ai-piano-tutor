import { feed, loadPianoSequence, mix, PIANO_SEQUENCE, TEST_SAMPLE_RATE as SR, whiteNoise } from '../../test/audio'
import { AudioAnalyzer } from '../analysis/audioAnalyzer'
import type { NoteDetection } from '../analysis/noteRecognizer'
import { createFeedbackSamples, type FeedbackSound } from './feedbackSound'

function listen(samples: Float32Array): NoteDetection[] {
  const analyzer = new AudioAnalyzer(SR)
  const notes: NoteDetection[] = []
  feed(samples, (chunk) => analyzer.push(chunk, (f) => f.note && notes.push(f.note)))
  return notes
}

/** Trộn âm phản hồi vào bản ghi tại các thời điểm cho trước, như khi loa lọt vào mic. */
function withSound(base: Float32Array, sound: FeedbackSound, times: number[]): Float32Array {
  const samples = createFeedbackSamples(sound, SR)
  const track = new Float32Array(base.length)
  for (const t of times) samples.forEach((v, i) => (track[Math.round(t * SR) + i] += v * 0.3))
  return mix(base, track)
}

describe.each<FeedbackSound>(['correct', 'wrong'])('âm phản hồi "%s"', (sound) => {
  it('ngắn, không vỡ tiếng', () => {
    const samples = createFeedbackSamples(sound, SR)
    expect(samples.length / SR).toBeLessThan(0.25)
    expect(Math.max(...samples.map(Math.abs))).toBeLessThanOrEqual(0.2501)
  })

  it('lọt vào microphone cũng không bị nhận là nốt piano', () => {
    const notes = listen(withSound(whiteNoise(6, -60), sound, [1, 2, 3, 4, 5]))
    expect(notes.filter((n) => n.source === 'piano')).toEqual([])
  })

  it('không làm hỏng việc nhận các nốt piano kế tiếp', () => {
    const times = PIANO_SEQUENCE.map((n) => n.start + 0.22)
    const notes = listen(withSound(loadPianoSequence(), sound, times))
    for (const { midis, start } of PIANO_SEQUENCE.slice(0, -1)) {
      expect(notes.find((n) => Math.abs(n.startTime - start) < 0.05)).toMatchObject({ midi: midis[0], source: 'piano' })
    }
  })
})
