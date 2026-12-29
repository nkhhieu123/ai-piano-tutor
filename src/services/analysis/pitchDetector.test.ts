import { feed, loadPianoSequence, mix, PIANO_SEQUENCE, TEST_SAMPLE_RATE as SR, whiteNoise } from '../../test/audio'
import { midiToNoteName } from '../music/noteUtils'
import { hzToMidi } from '../music/pitchMath'
import { AudioAnalyzer, type AnalysisFrame } from './audioAnalyzer'

const midiToHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const cents = (hz: number, reference: number) => 1200 * Math.log2(hz / reference)

function analyze(samples: Float32Array): AnalysisFrame[] {
  const analyzer = new AudioAnalyzer(SR)
  const frames: AnalysisFrame[] = []
  feed(samples, (chunk) => analyzer.push(chunk, (f) => frames.push(f)))
  return frames
}

/** Các khung nằm trọn trong lúc nốt đang ngân */
const during = (frames: AnalysisFrame[], { start, duration }: { start: number; duration: number }) =>
  frames.filter((f) => f.time > start + 0.12 && f.time < Math.min(start + duration, start + 0.35))

describe('phân tích tần số (đàn piano thật)', () => {
  it.each([
    ['không nhiễu', null],
    ['nhiễu -50 dB', -50],
  ])('tần số cơ bản của nốt đơn lệch dưới 25 cent: %s', (_, noiseDb) => {
    const piano = loadPianoSequence()
    const frames = analyze(noiseDb === null ? piano : mix(piano, whiteNoise(8, noiseDb)))
    for (const note of PIANO_SEQUENCE.filter((n) => n.midis.length === 1)) {
      const found = during(frames, note)
      expect(found.length).toBeGreaterThan(10)
      for (const f of found) expect(Math.abs(cents(f.pitch!.hz, midiToHz(note.midis[0])))).toBeLessThan(25)
    }
  })

  it('ra đúng tên nốt và quãng tám', () => {
    const frames = analyze(loadPianoSequence())
    const names = PIANO_SEQUENCE.filter((n) => n.midis.length === 1).map((note) => {
      const found = new Set(during(frames, note).map((f) => midiToNoteName(hzToMidi(f.pitch!.hz).midi)))
      return [...found].join('/')
    })
    expect(names).toEqual(['A1', 'C4', 'A4', 'C6', 'C4', 'C4', 'C4'])
  })

  it('hợp âm: không báo sai một nốt đơn, các đỉnh phổ chứa đủ các nốt', () => {
    const chord = PIANO_SEQUENCE.find((n) => n.midis.length > 1)!
    for (const f of during(analyze(loadPianoSequence()), chord)) {
      expect(f.pitch).toBeNull()
      for (const midi of chord.midis) {
        expect(f.peaks.some((p) => Math.abs(cents(p.hz, midiToHz(midi))) < 30)).toBe(true)
      }
    }
  })

  it('chỉ có nhiễu: không có tần số nào', () => {
    expect(analyze(whiteNoise(4, -45)).filter((f) => f.pitch || f.peaks.length > 0)).toEqual([])
  })
})
