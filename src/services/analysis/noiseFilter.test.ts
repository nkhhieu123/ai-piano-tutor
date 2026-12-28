import { feed, loadPianoSequence, mix, PIANO_SEQUENCE, TEST_SAMPLE_RATE as SR, whiteNoise } from '../../test/audio'
import { AudioAnalyzer, type AnalysisFrame } from './audioAnalyzer'
import { HighPassFilter, rmsOf, toDb } from './noiseFilter'

const sine = (hz: number, amp: number, seconds = 1) =>
  Float32Array.from({ length: SR * seconds }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR))

function analyze(samples: Float32Array): AnalysisFrame[] {
  const analyzer = new AudioAnalyzer(SR)
  const frames: AnalysisFrame[] = []
  feed(samples, (chunk) => analyzer.push(chunk, (f) => frames.push(f)))
  return frames
}

describe('HighPassFilter', () => {
  const gainDb = (hz: number) => toDb(rmsOf(new HighPassFilter(SR).process(sine(hz, 0.5, 2)), SR)) - toDb(0.5 / Math.SQRT2)

  it('loại DC và rung nền, giữ nguyên dải đàn piano', () => {
    const dc = new HighPassFilter(SR).process(new Float32Array(SR).fill(0.5))
    expect(rmsOf(dc, SR / 2)).toBeLessThan(1e-3)
    expect(gainDb(8)).toBeLessThan(-18)
    expect(gainDb(55)).toBeGreaterThan(-0.5)
    expect(gainDb(440)).toBeCloseTo(0, 1)
  })

  it('kết quả liên tục qua ranh giới các gói', () => {
    const input = sine(100, 0.5)
    const whole = new HighPassFilter(SR).process(input)
    const hp = new HighPassFilter(SR)
    const parts: number[] = []
    feed(input, (c) => parts.push(...hp.process(c)))
    expect(parts).toEqual([...whole])
  })
})

describe('lọc nhiễu nền', () => {
  it('ước lượng đúng mức nhiễu và không mở cổng khi chỉ có nhiễu', () => {
    for (const db of [-65, -50, -40]) {
      const frames = analyze(whiteNoise(4, db))
      expect(Math.abs(frames.at(-1)!.noiseFloorDb - db)).toBeLessThan(3)
      expect(frames.some((f) => f.signal)).toBe(false)
    }
  })

  it('đàn piano thật lẫn nhiễu: mở cổng khi có nốt, đóng khi chỉ còn nhiễu', () => {
    const frames = analyze(mix(loadPianoSequence(), whiteNoise(8, -50)))
    for (const n of PIANO_SEQUENCE) {
      const during = frames.filter((f) => f.time > n.start + 0.05 && f.time < n.start + 0.3)
      expect(during.every((f) => f.signal)).toBe(true)
    }
    const quiet = frames.filter((f) => f.time < 0.45 || (f.time > 1.8 && f.time < 2) || (f.time > 6.75 && f.time < 7))
    expect(quiet.filter((f) => f.signal)).toEqual([])
  })

  it('thích nghi khi nhiễu nền tăng đột ngột (bật quạt)', () => {
    const quiet = whiteNoise(2, -65)
    const loud = whiteNoise(12, -45, 2)
    const all = new Float32Array(quiet.length + loud.length)
    all.set(quiet)
    all.set(loud, quiet.length)
    expect(analyze(all).at(-1)!.signal).toBe(false)
  })
})
