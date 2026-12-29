import { explainedRatio, freshPeaks, isHarmonicOf, resolveFundamental } from './harmonics'
import type { SpectralPeak } from './pitchDetector'

const series = (hz: number, amplitudes: number[]): SpectralPeak[] =>
  amplitudes.map((amplitude, i) => ({ hz: hz * (i + 1), amplitude })).filter((p) => p.amplitude > 0)

describe('harmonics', () => {
  it('nhận biết hoạ âm, cho phép lệch nhẹ do độ căng dây', () => {
    expect(isHarmonicOf(524, 261.6)).toBe(true)
    expect(isHarmonicOf(392, 261.6)).toBe(false)
    expect(isHarmonicOf(130.8, 261.6)).toBe(false)
  })

  it('giữ kết quả YIN khi có đỉnh ở âm cơ bản, dù âm bội mạnh hơn', () => {
    expect(resolveFundamental(261.6, series(261.6, [0.2, 1, 0.5]))).toBe(261.6)
  })

  it('YIN thấp hơn một quãng tám: sửa về nốt thật', () => {
    expect(resolveFundamental(220, series(440, [1, 0.4, 0.2]))).toBe(440)
  })

  it('YIN cao hơn thực tế: chọn âm cơ bản giải thích được nhiều âm bội nhất', () => {
    expect(resolveFundamental(null, series(196, [0.5, 1, 0.6, 0.4]))).toBe(196)
  })

  it('nốt trầm yếu âm cơ bản vẫn được nhận nhờ dãy âm bội', () => {
    expect(resolveFundamental(27.5, series(27.5, [0, 0, 0.6, 0.8, 1, 0.7]))).toBe(27.5)
  })

  it('hợp âm giảm trùng âm bội 5–6–7 của nốt ảo: không nhận nốt ảo', () => {
    const chord = [261.6, 311.1, 370].map((hz) => ({ hz, amplitude: 1 }))
    expect(resolveFundamental(52.1, chord)).toBeNull()
  })

  it('hai nốt không cùng dãy âm bội: không đoán bừa', () => {
    expect(resolveFundamental(null, [...series(261.6, [1, 0.5]), ...series(370, [1, 0.5])])).toBeNull()
  })

  it('tách nốt mới khỏi tiếng ngân của nốt cũ', () => {
    const old = series(261.6, [0.5, 0.4, 0.2])
    const fresh = series(392, [1, 0.5])
    expect(freshPeaks([...fresh, ...old], old)).toEqual(fresh)
    expect(freshPeaks(old, old)).toEqual(old) // đánh lại đúng nốt cũ
  })

  it('tỉ lệ được giải thích', () => {
    const peaks = [...series(261.6, [0.6]), ...series(370, [0.2])]
    expect(explainedRatio(peaks, [261.6])).toBeCloseTo(0.75)
    expect(explainedRatio([], [261.6])).toBe(0)
  })
})
