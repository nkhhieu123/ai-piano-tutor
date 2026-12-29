export type FeedbackSound = 'correct' | 'wrong'

/** [bắt đầu, độ dài] của từng tiếng gõ (giây) */
const BURSTS: Record<FeedbackSound, [number, number][]> = {
  correct: [[0, 0.04]],
  wrong: [
    [0, 0.07],
    [0.12, 0.07],
  ],
}
const PEAK = 0.25

/**
 * Tạo âm phản hồi: "tách" sáng khi đúng, hai tiếng "cộc" trầm khi sai.
 * Cố ý dùng tiếng ồn ngắn, không có cao độ: nếu loa phát lọt vào microphone thì bộ phân
 * tích xếp vào "không phải piano" chứ không nhầm thành một nốt người dùng đánh.
 */
export function createFeedbackSamples(sound: FeedbackSound, sampleRate: number): Float32Array<ArrayBuffer> {
  const bursts = BURSTS[sound]
  const [lastStart, lastLength] = bursts[bursts.length - 1]
  const out = new Float32Array(Math.ceil((lastStart + lastLength) * sampleRate))
  // Lọc một cực: giữ phần trầm cho tiếng "cộc", phần cao cho tiếng "tách".
  const smoothing = 1 - Math.exp((-2 * Math.PI * (sound === 'wrong' ? 500 : 3000)) / sampleRate)
  let seed = 1
  let low = 0
  for (const [start, length] of bursts) {
    const from = Math.round(start * sampleRate)
    const count = Math.round(length * sampleRate)
    for (let i = 0; i < count && from + i < out.length; i++) {
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff
      const noise = (seed / 0x7fffffff) * 2 - 1
      low += (noise - low) * smoothing
      const attack = Math.min(1, i / (0.002 * sampleRate))
      out[from + i] = (sound === 'wrong' ? low : noise - low) * attack * Math.exp((-6 * i) / count)
    }
  }
  const peak = out.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
  return out.map((v) => (v / peak) * PEAK)
}
