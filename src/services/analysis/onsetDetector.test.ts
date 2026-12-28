import { feed, loadPianoSequence, mix, PIANO_SEQUENCE, TEST_SAMPLE_RATE, whiteNoise } from '../../test/audio'
import { AudioAnalyzer } from './audioAnalyzer'

function onsetTimes(samples: Float32Array): number[] {
  const analyzer = new AudioAnalyzer(TEST_SAMPLE_RATE)
  const times: number[] = []
  feed(samples, (chunk) => analyzer.push(chunk, (f) => f.onset && times.push(f.onset.time)))
  return times
}

describe('phát hiện bắt đầu nốt (đàn piano thật)', () => {
  it.each([
    ['không nhiễu', null],
    ['nhiễu -50 dB', -50],
    ['nhiễu -40 dB', -40],
  ])('đúng số nốt, sai lệch dưới 40 ms: %s', (_, noiseDb) => {
    const piano = loadPianoSequence()
    const times = onsetTimes(noiseDb === null ? piano : mix(piano, whiteNoise(8, noiseDb)))
    expect(times).toHaveLength(PIANO_SEQUENCE.length)
    times.forEach((t, i) => expect(Math.abs(t - PIANO_SEQUENCE[i].start)).toBeLessThan(0.04))
  })

  it('không báo nốt khi chỉ có nhiễu ổn định', () => {
    for (const seed of [1, 2, 3]) expect(onsetTimes(whiteNoise(6, -40, seed))).toEqual([])
  })
})
