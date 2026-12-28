/** Đổi biên độ tuyến tính sang thang 0..100% theo dB (-60 dB → 0%, 0 dB → 100%). */
export function levelToPercent(value: number): number {
  if (!(value > 0)) return 0
  const db = 20 * Math.log10(value)
  return Math.min(Math.max((db + 60) / 60, 0), 1) * 100
}
