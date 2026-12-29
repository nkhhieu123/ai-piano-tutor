import { TEST_SAMPLE_RATE as SR, whiteNoise } from '../../test/audio'
import { YinDetector } from './yin'

const cents = (hz: number, reference: number) => 1200 * Math.log2(hz / reference)
const tone = (hz: number, harmonics: number[]) =>
  Float32Array.from({ length: 4096 }, (_, i) =>
    harmonics.reduce((sum, a, h) => sum + a * Math.sin((2 * Math.PI * hz * (h + 1) * i) / SR), 0),
  )

describe('YinDetector', () => {
  const detector = new YinDetector(SR, 4096, { minHz: 26, maxHz: 4400 })

  it.each([27.5, 110, 261.63, 440, 1760])('đúng tần số kể cả khi hoạ âm mạnh hơn âm cơ bản: %d Hz', (hz) => {
    const result = detector.detect(tone(hz, [0.05, 0.3, 0.2, 0.1]))!
    expect(Math.abs(cents(result.hz, hz))).toBeLessThan(10)
    expect(result.clarity).toBeGreaterThan(0.9)
  })

  it('không báo tần số khi im lặng hoặc chỉ có nhiễu', () => {
    expect(detector.detect(new Float32Array(4096))).toBeNull()
    expect(detector.detect(whiteNoise(1, -20).slice(0, 4096))).toBeNull()
  })

  it('từ chối khung ngắn hơn một chu kỳ của nốt thấp nhất', () => {
    expect(() => new YinDetector(SR, 1024, { minHz: 26, maxHz: 4400 })).toThrow(RangeError)
  })
})
