import type { SpectralPeak } from './pitchDetector'

/** Sai lệch cho phép khi so một đỉnh phổ với hoạ âm (tỉ lệ), đủ cho độ căng dây của piano */
const HARMONIC_TOLERANCE = 0.03
const MAX_HARMONIC = 12
/** Đỉnh tăng ít nhất bấy nhiêu lần so với trước khi đánh mới được coi là thuộc nốt mới (≈ 3 dB) */
const GROWTH = 1.4
/** Dưới tần số này âm cơ bản của piano rất yếu, có thể không thành đỉnh phổ */
const WEAK_FUNDAMENTAL_HZ = 130
/** Trên tần số này âm cơ bản của piano phải thuộc nhóm đỉnh mạnh nhất */
const STRONG_FUNDAMENTAL_HZ = 400
const STRONG_RATIO = 0.15
/** Trên tần số này độ trễ của YIN chỉ còn vài mẫu, tin đỉnh phổ hơn */
const HIGH_PITCH_HZ = 2000
/** Đỉnh mới yếu hơn tỉ lệ này so với đỉnh mạnh nhất chỉ là dao động của nốt vừa đánh lại */
const SIGNIFICANT_RATIO = 0.3

const near = (a: number, b: number, tolerance = HARMONIC_TOLERANCE) => Math.abs(a - b) <= b * tolerance

export function findPeakNear(peaks: SpectralPeak[], hz: number, tolerance?: number): SpectralPeak | undefined {
  return peaks.find((p) => near(p.hz, hz, tolerance))
}

/** `hz` có phải hoạ âm (kể cả âm cơ bản) của `fundamental` không. */
export function isHarmonicOf(hz: number, fundamental: number): boolean {
  const n = Math.round(hz / fundamental)
  return n >= 1 && n <= MAX_HARMONIC && near(hz, n * fundamental)
}

const strongestAmplitude = (peaks: SpectralPeak[]) => peaks.reduce((max, p) => Math.max(max, p.amplitude), 0)

/**
 * Các đỉnh mới xuất hiện hoặc mạnh lên rõ rệt so với trước khi đánh (bỏ tiếng ngân của nốt cũ).
 * Khi đánh lại đúng nốt đang ngân thì hầu như không có đỉnh mới: trả về toàn bộ đỉnh.
 */
export function freshPeaks(peaks: SpectralPeak[], before: SpectralPeak[]): SpectralPeak[] {
  const fresh = peaks.filter((p) => {
    const old = findPeakNear(before, p.hz, 0.015)
    return !old || p.amplitude > old.amplitude * GROWTH
  })
  const strongest = strongestAmplitude(peaks)
  return strongestAmplitude(fresh) >= strongest * SIGNIFICANT_RATIO ? fresh : peaks
}

/** Phần biên độ của các đỉnh được giải thích bởi hoạ âm của `fundamental`, 0..1. */
export function explainedRatio(peaks: SpectralPeak[], fundamentals: number[]): number {
  let total = 0
  let explained = 0
  for (const { hz, amplitude } of peaks) {
    total += amplitude
    if (fundamentals.some((f) => isHarmonicOf(hz, f))) explained += amplitude
  }
  return total > 0 ? explained / total : 0
}

/**
 * Kiểm tra tần số từ YIN bằng cấu trúc âm bội để tránh nhầm quãng tám:
 * - Nốt thật phải có đỉnh ở chính âm cơ bản (nốt trầm: ít nhất hai hoạ âm, có hoạ âm lẻ).
 * - Nếu không, YIN đã bắt chu kỳ chung của nhiều nốt hoặc bội số của chu kỳ; khi đó chọn
 *   đỉnh giải thích được nhiều đỉnh còn lại nhất làm âm cơ bản.
 */
export function resolveFundamental(yinHz: number | null, peaks: SpectralPeak[]): number | null {
  if (peaks.length === 0) return null
  const strongest = peaks.reduce((a, b) => (b.amplitude > a.amplitude ? b : a))
  if (strongest.hz > HIGH_PITCH_HZ) return strongest.hz
  if (yinHz !== null) {
    const fundamental = findPeakNear(peaks, yinHz)
    const required = yinHz > STRONG_FUNDAMENTAL_HZ ? strongest.amplitude * STRONG_RATIO : 0
    if (fundamental && fundamental.amplitude >= required) return yinHz
    if (yinHz < WEAK_FUNDAMENTAL_HZ) {
      const present = [2, 3, 4, 5, 6, 7].filter((n) => findPeakNear(peaks, n * yinHz, 0.02))
      // Hợp âm có thể khớp các âm bội cao (5–6–7) của một nốt không có thật; nốt thật luôn có âm bội 2 hoặc 3.
      const hasLow = present[0] <= 3
      if (hasLow && present.length >= 3 && present.some((n) => n % 2 === 1)) return yinHz
    }
  }
  let best: { hz: number; score: number } | null = null
  for (const { hz } of peaks) {
    const score = explainedRatio(peaks, [hz])
    if (!best || score > best.score + 0.02) best = { hz, score }
  }
  return best && best.score >= 0.7 ? best.hz : null
}
