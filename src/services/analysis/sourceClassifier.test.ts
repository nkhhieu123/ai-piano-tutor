import {
  createRandom,
  feed,
  loadPianoSequence,
  mix,
  PIANO_SEQUENCE,
  TEST_SAMPLE_RATE as SR,
  whiteNoise,
} from '../../test/audio'
import { AudioAnalyzer } from './audioAnalyzer'
import type { SourceVerdict } from './sourceClassifier'

function classify(samples: Float32Array): SourceVerdict[] {
  const analyzer = new AudioAnalyzer(SR)
  const verdicts: SourceVerdict[] = []
  feed(samples, (chunk) => analyzer.push(chunk, (f) => f.verdict && verdicts.push(f.verdict)))
  return verdicts
}

const EVENTS = 6

/** Lặp một âm tổng hợp mỗi giây trên nền nhiễu nhỏ; `sound` nhận thời gian và số ngẫu nhiên -1..1. */
function repeated(sound: (t: number, random: number) => number): Float32Array {
  const random = createRandom(7)
  const out = whiteNoise(EVENTS + 1, -65)
  for (let n = 0; n < EVENTS; n++) {
    for (let i = 0; i < SR * 0.7; i++) out[Math.round((n + 0.5) * SR) + i] += sound(i / SR, random() * 2 - 1)
  }
  return out
}

/** Giọng nói mô phỏng: nhiều hoạ âm, cao độ trượt từ 220 xuống 140 Hz. */
function glidingVoice(t: number): number {
  if (t > 0.5) return 0
  const phase = 2 * Math.PI * (220 * t - 80 * t * t)
  let sum = 0
  for (let h = 1; h <= 10; h++) sum += Math.sin(phase * h) / h
  return 0.1 * sum
}

describe('phân biệt piano với âm khác', () => {
  it.each([
    ['không nhiễu', null],
    ['nhiễu -50 dB', -50],
  ])('mọi nốt và hợp âm piano thật được nhận là piano: %s', (_, noiseDb) => {
    const piano = loadPianoSequence()
    const verdicts = classify(noiseDb === null ? piano : mix(piano, whiteNoise(8, noiseDb)))
    expect(verdicts.map((v) => v.source)).toEqual(PIANO_SEQUENCE.map(() => 'piano'))
    verdicts.forEach((v, i) => expect(Math.abs(v.startTime - PIANO_SEQUENCE[i].start)).toBeLessThan(0.04))
  })

  it.each([
    ['vỗ tay', (t: number, r: number) => 0.4 * r * Math.exp(-t / 0.03)],
    ['tiếng xì', (t: number, r: number) => (t < 0.6 ? 0.1 * r : 0)],
    ['giọng nói trượt cao độ', glidingVoice],
  ])('âm mô phỏng không bị nhận là piano: %s', (_, sound) => {
    const verdicts = classify(repeated(sound))
    expect(verdicts.length).toBeGreaterThanOrEqual(EVENTS)
    expect(verdicts.filter((v) => v.source === 'piano')).toEqual([])
    expect(verdicts.filter((v) => v.source === 'other').length).toBeGreaterThanOrEqual(EVENTS - 1)
  })

  it('âm quá ngắn: không kết luận', () => {
    const verdicts = classify(repeated((t, r) => (t < 0.01 ? 0.3 * r : 0)))
    expect(verdicts.length).toBeGreaterThanOrEqual(EVENTS)
    expect(verdicts.filter((v) => v.source === 'piano')).toEqual([])
  })
})
