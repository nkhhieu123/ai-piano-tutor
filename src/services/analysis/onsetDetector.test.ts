import { feed, loadPianoSequence, mix, PIANO_SEQUENCE, TEST_SAMPLE_RATE, whiteNoise } from '../../test/audio'
import { AudioAnalyzer } from './audioAnalyzer'
import { OnsetDetector } from './onsetDetector'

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

  it('nghe được khi đánh rất nhẹ', () => {
    const soft = loadPianoSequence().map((v) => v * 0.15)
    expect(onsetTimes(mix(soft, whiteNoise(8, -65)))).toHaveLength(PIANO_SEQUENCE.length)
  })

  it('không báo nốt khi chỉ có nhiễu ổn định', () => {
    for (const seed of [1, 2, 3]) expect(onsetTimes(whiteNoise(6, -40, seed))).toEqual([])
  })
})

describe('OnsetDetector: hai lần tăng năng lượng cách nhau 80 ms', () => {
  /** Phổ phẳng: mức `first` từ khung 5, mức `second` từ khung 13 (mỗi khung 10 ms). */
  function detect(first: number, second: number): number[] {
    const detector = new OnsetDetector(48000, 1024)
    const times: number[] = []
    for (let i = 0; i < 25; i++) {
      const level = i < 5 ? 0 : i < 13 ? first : second
      const onset = detector.update(new Float32Array(512).fill(level), i * 0.01, true)
      if (onset) times.push(onset.time)
    }
    return times
  }

  it('bỏ qua nhịp tăng phụ yếu hơn nhiều (nốt trầm)', () => {
    expect(detect(0.01, 0.015)).toEqual([0.05])
  })

  it('vẫn nhận lần đánh nhanh đủ mạnh', () => {
    expect(detect(0.002, 0.02)).toEqual([0.05, 0.13])
  })
})
