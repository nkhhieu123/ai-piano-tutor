import { SpectrumAnalyzer } from './spectrum'

describe('SpectrumAnalyzer', () => {
  it('đỉnh phổ nằm đúng tần số và đúng biên độ', () => {
    const size = 1024
    const bin = 40
    const x = Float32Array.from({ length: size }, (_, i) => 0.5 * Math.sin((2 * Math.PI * bin * i) / size))
    const mags = new SpectrumAnalyzer(size).magnitudes(x)
    expect(mags.indexOf(Math.max(...mags))).toBe(bin)
    expect(mags[bin]).toBeCloseTo(0.5, 3)
    expect(mags[bin + 10]).toBeLessThan(1e-4)
  })

  it('từ chối kích thước không phải luỹ thừa của 2', () => {
    expect(() => new SpectrumAnalyzer(1000)).toThrow(RangeError)
  })
})
