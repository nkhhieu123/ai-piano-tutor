import { feed, loadPianoSequence, mix, PIANO_SEQUENCE, TEST_SAMPLE_RATE, whiteNoise } from '../../test/audio'
import { AudioAnalyzer } from './audioAnalyzer'
import { NoteSegmenter, type NoteOff } from './noteSegmenter'

function offsets(samples: Float32Array): NoteOff[] {
  const analyzer = new AudioAnalyzer(TEST_SAMPLE_RATE)
  const found: NoteOff[] = []
  feed(samples, (chunk) => analyzer.push(chunk, (f) => f.offset && found.push(f.offset)))
  return found
}

describe('phát hiện kết thúc nốt (đàn piano thật)', () => {
  it('đúng lúc nhả phím, sai lệch dưới 80 ms', () => {
    const found = offsets(loadPianoSequence())
    expect(found).toHaveLength(PIANO_SEQUENCE.length)
    found.forEach((off, i) => {
      const { start, duration } = PIANO_SEQUENCE[i]
      expect(Math.abs(off.time - (start + duration))).toBeLessThan(0.08)
      expect(Math.abs(off.startTime - start)).toBeLessThan(0.04)
    })
  })

  it('có nhiễu: mỗi nốt vẫn kết thúc đúng một lần, không muộn hơn lúc tắt hẳn', () => {
    const found = offsets(mix(loadPianoSequence(), whiteNoise(8, -50)))
    expect(found).toHaveLength(PIANO_SEQUENCE.length)
    found.forEach((off, i) => {
      const { start, duration } = PIANO_SEQUENCE[i]
      expect(off.time).toBeGreaterThan(start + duration / 2)
      expect(off.time).toBeLessThan(start + duration + 0.12)
    })
  })
})

describe('NoteSegmenter', () => {
  const onset = (time: number) => ({ time, strength: 2 })

  it('nốt mới kết thúc nốt đang ngân', () => {
    const s = new NoteSegmenter()
    expect(s.update(1, -20, true, onset(1))).toBeNull()
    expect(s.update(1.5, -20, true, onset(1.5))).toEqual({ time: 1.5, startTime: 1, reason: 'reattack' })
  })

  it('sụt mức thoáng qua không làm kết thúc nốt', () => {
    const s = new NoteSegmenter()
    s.update(1, -20, true, onset(1))
    expect(s.update(1.1, -70, false, null)).toBeNull()
    expect(s.update(1.12, -22, true, null)).toBeNull()
    expect(s.update(1.2, -70, false, null)).toBeNull()
    expect(s.update(1.24, -70, false, null)).toEqual({ time: 1.2, startTime: 1, reason: 'released' })
    expect(s.update(1.3, -70, false, null)).toBeNull()
  })
})
