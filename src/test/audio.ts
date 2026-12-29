import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const TEST_SAMPLE_RATE = 48000

/** Các nốt trong piano-sequence.wav: nhả phím tại start + duration, tắt hẳn sau 0,12 giây. */
export const PIANO_SEQUENCE = [
  { midis: [33], start: 0.5, duration: 1 },
  { midis: [60], start: 2, duration: 0.7 },
  { midis: [69], start: 3, duration: 0.7 },
  { midis: [84], start: 4, duration: 0.7 },
  { midis: [60], start: 5, duration: 0.35 },
  { midis: [60], start: 5.4, duration: 0.35 },
  { midis: [60], start: 5.8, duration: 0.7 },
  { midis: [60, 63, 66], start: 7, duration: 0.7 },
]

/**
 * Các tình huống khó trong piano-cases.wav: giữ pedal (nốt trước còn ngân), đánh lại nhanh,
 * quãng cao, hợp âm.
 */
export const PIANO_CASES = {
  pedal: [
    { midis: [60], start: 0.5 },
    { midis: [60], start: 1 },
    { midis: [67], start: 1.5 },
  ],
  fastRepeat: [
    { midis: [67], start: 3.3 },
    { midis: [67], start: 3.55 },
    { midis: [67], start: 3.8 },
  ],
  high: [
    { midis: [101], start: 4.5 },
    { midis: [102], start: 5.2 },
    { midis: [105], start: 5.9 },
  ],
  chords: [
    { midis: [48, 52, 55, 64], start: 6.8 },
    { midis: [60, 64, 67], start: 7.8 },
    { midis: [52, 55, 60], start: 8.8 },
    { midis: [57, 60, 64, 69], start: 9.8 },
  ],
}

export const loadPianoSequence = () => loadRecording('piano-sequence.wav')
export const loadPianoCases = () => loadRecording('piano-cases.wav')

/** Đọc bản ghi piano thật (WAV PCM 16-bit mono, header 44 byte). */
function loadRecording(name: string): Float32Array {
  const file = readFileSync(resolve(__dirname, 'audio', name))
  const samples = new Float32Array((file.length - 44) / 2)
  for (let i = 0; i < samples.length; i++) samples[i] = file.readInt16LE(44 + i * 2) / 32768
  return samples
}

/** Bộ sinh số giả ngẫu nhiên có seed để test luôn cho cùng kết quả. */
export function createRandom(seed = 1): () => number {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Nhiễu trắng với mức RMS cho trước (dBFS). */
export function whiteNoise(seconds: number, rmsDb: number, seed = 1): Float32Array {
  const random = createRandom(seed)
  const amplitude = 10 ** (rmsDb / 20) * Math.sqrt(3)
  return Float32Array.from({ length: Math.round(seconds * TEST_SAMPLE_RATE) }, () => (random() * 2 - 1) * amplitude)
}

export function mix(...signals: Float32Array[]): Float32Array {
  const out = new Float32Array(Math.max(...signals.map((s) => s.length)))
  for (const s of signals) for (let i = 0; i < s.length; i++) out[i] += s[i]
  return out
}

/** Đưa tín hiệu vào theo gói 1024 mẫu như khi thu từ microphone. */
export function feed(samples: Float32Array, push: (chunk: Float32Array) => void): void {
  for (let i = 0; i < samples.length; i += 1024) push(samples.slice(i, i + 1024))
}
