import { feed, loadPianoSequence, mix, PIANO_SEQUENCE, TEST_SAMPLE_RATE as SR, whiteNoise } from '../../test/audio'
import { AudioAnalyzer, type AnalysisFrame } from './audioAnalyzer'
import { PitchDetector } from './pitchDetector'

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

describe('PitchDetector', () => {
  const detector = new PitchDetector(SR, 4096)
  const tone = (hz: number, harmonics: number[]) =>
    Float32Array.from({ length: 4096 }, (_, i) =>
      harmonics.reduce((sum, a, h) => sum + a * Math.sin((2 * Math.PI * hz * (h + 1) * i) / SR), 0),
    )

  it.each([27.5, 110, 440, 1760])('đúng quãng tám kể cả khi hoạ âm mạnh hơn âm cơ bản: %d Hz', (hz) => {
    const pitch = detector.detect(tone(hz, [0.05, 0.3, 0.2, 0.1]))
    expect(Math.abs(cents(pitch!.hz, hz))).toBeLessThan(15)
    expect(pitch!.clarity).toBeGreaterThan(0.9)
  })

  it('im lặng tuyệt đối trả về null', () => {
    expect(detector.detect(new Float32Array(4096))).toBeNull()
  })
})
