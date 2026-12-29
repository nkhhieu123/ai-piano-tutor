import { feed, loadPianoCases, loadPianoSequence, PIANO_CASES, PIANO_SEQUENCE, TEST_SAMPLE_RATE } from '../../test/audio'
import { AudioAnalyzer } from '../analysis/audioAnalyzer'
import type { NoteDetection } from '../analysis/noteRecognizer'
import { compareNote, DEFAULT_MATCH_OPTIONS, matchDetection } from './noteMatcher'

function listen(samples: Float32Array): NoteDetection[] {
  const analyzer = new AudioAnalyzer(TEST_SAMPLE_RATE)
  const notes: NoteDetection[] = []
  feed(samples, (chunk) => analyzer.push(chunk, (f) => f.note && notes.push(f.note)))
  return notes
}
const heardSequence = listen(loadPianoSequence())

describe('compareNote', () => {
  it('phải đúng cả tên nốt và quãng tám', () => {
    expect(compareNote(60, 60)).toMatchObject({ verdict: 'correct', reason: 'match' })
    expect(compareNote(62, 60)).toMatchObject({ verdict: 'wrong', reason: 'wrong-note' })
    expect(compareNote(72, 60)).toMatchObject({ verdict: 'wrong', reason: 'wrong-octave' })
    expect(compareNote(48, 60)).toMatchObject({ verdict: 'wrong', reason: 'wrong-octave' })
  })
})

const detection = (over: Partial<NoteDetection> = {}): NoteDetection => ({
  startTime: 1,
  midi: 60,
  cents: 3,
  stability: 1,
  source: 'piano',
  levelDb: -25,
  riseDb: 30,
  peaks: [{ hz: 261.6, amplitude: 0.05 }],
  freshPeaks: [{ hz: 261.6, amplitude: 0.05 }],
  ...over,
})

describe('ngưỡng sai số cao độ', () => {
  it('trong ngưỡng thì nhận, ngoài ngưỡng thì chưa kết luận đúng hay sai', () => {
    expect(matchDetection(detection({ cents: 39 }), [60]).verdict).toBe('correct')
    expect(matchDetection(detection({ cents: -39 }), [60]).verdict).toBe('correct')
    expect(matchDetection(detection({ cents: 45 }), [60])).toMatchObject({ verdict: 'ignored', reason: 'off-pitch' })
    expect(matchDetection(detection({ midi: 61, cents: -45 }), [60]).verdict).toBe('ignored')
  })

  it('có thể đặt ngưỡng chặt hơn', () => {
    const strict = { ...DEFAULT_MATCH_OPTIONS, toleranceCents: 10 }
    expect(matchDetection(detection({ cents: 15 }), [60], strict).verdict).toBe('ignored')
  })
})

describe('độ tin cậy của tín hiệu', () => {
  /** Các âm vừa đánh không thuộc về nốt cần đánh */
  const unrelated = [{ hz: 311, amplitude: 0.05 }]
  it.each([
    ['không phải piano', { source: 'other' as const }, 'not-piano'],
    ['âm quá ngắn', { source: 'unclear' as const }, 'unclear'],
    ['quá nhỏ', { levelDb: -58 }, 'too-quiet'],
    ['cao độ không ổn định', { stability: 0.3, freshPeaks: unrelated }, 'unstable'],
    ['không có cao độ', { midi: null, stability: 0, freshPeaks: unrelated }, 'no-pitch'],
  ])('%s: bỏ qua dù cao độ trùng nốt cần đánh', (_, over, reason) => {
    expect(matchDetection(detection(over), [60])).toEqual({ verdict: 'ignored', reason, heard: [] })
  })

  it('tín hiệu không tin cậy cũng không bị tính là đánh sai', () => {
    expect(matchDetection(detection({ source: 'other', midi: 65 }), [60]).verdict).toBe('ignored')
  })
})

describe('so sánh nốt nghe từ đàn piano thật', () => {
  it('nốt đơn: đúng với chính nó, sai với nốt lân cận và quãng tám khác', () => {
    PIANO_SEQUENCE.slice(0, -1).forEach(({ midis: [played] }, i) => {
      expect(matchDetection(heardSequence[i], [played]).verdict).toBe('correct')
      for (const other of [-12, -2, -1, 1, 2, 7, 12]) {
        expect(matchDetection(heardSequence[i], [played + other]).verdict).toBe('wrong')
      }
    })
  })

  const chords = listen(loadPianoCases()).slice(-PIANO_CASES.chords.length)

  it('hợp âm đủ nốt được xác nhận', () => {
    PIANO_CASES.chords.forEach(({ midis }, i) => {
      expect(matchDetection(chords[i], midis)).toEqual({ verdict: 'correct', reason: 'match', heard: midis })
    })
  })

  it('hợp âm sai một nốt (lệch 1 hoặc 2 nửa cung) không được xác nhận', () => {
    PIANO_CASES.chords.forEach(({ midis }, i) => {
      for (const changed of midis) {
        for (const shift of [-2, -1, 1, 2]) {
          const targets = midis.map((m) => (m === changed ? m + shift : m))
          expect(matchDetection(chords[i], targets).verdict).not.toBe('correct')
        }
      }
    })
  })

  it('đánh một nốt khi cần cả hợp âm: chưa đủ', () => {
    const c4 = heardSequence[1]
    expect(matchDetection(c4, [60, 64, 67])).toEqual({ verdict: 'partial', reason: 'missing-notes', heard: [60] })
  })

  it('đánh hợp âm khi chỉ cần một nốt: không xác nhận', () => {
    expect(matchDetection(chords[1], [60]).verdict).not.toBe('correct')
  })
})

describe('hai tay cùng chơi (số liệu đo từ đàn piano thật)', () => {
  const peaks = (...list: [number, number][]) => list.map(([hz, amplitude]) => ({ hz, amplitude }))
  const chordRinging = peaks([330, 0.04], [131, 0.03], [196, 0.03], [165, 0.02])
  /** Đánh lại E4 khi E4 và hợp âm C3–E3–G3 còn ngân: chỉ các âm bội tăng rõ */
  const e4Again = detection({
    midi: 64,
    stability: 0.11,
    freshPeaks: peaks([660, 0.032], [990, 0.012], [2328, 0.008], [1322, 0.007]),
    peaks: [...chordRinging, ...peaks([660, 0.032], [990, 0.012])],
  })

  it('nhận ra E4 đánh trên nền hợp âm còn ngân', () => {
    expect(matchDetection(e4Again, [64]).verdict).toBe('correct')
  })

  it('không nhầm sang nốt khác hoặc quãng tám khác', () => {
    for (const other of [48, 52, 55, 60, 63, 65, 67, 76]) expect(matchDetection(e4Again, [other]).verdict).toBe('ignored')
    // Đánh E5: chỉ có âm bội chẵn của E4
    const e5 = { ...e4Again, freshPeaks: peaks([660, 0.05], [1320, 0.02], [2640, 0.01]) }
    expect(matchDetection(e5, [64]).verdict).toBe('ignored')
  })

  const lowPeaks = peaks([293, 0.08], [123, 0.072], [98, 0.067], [147, 0.058], [440, 0.033], [246, 0.028])
  const lowChord = detection({ midi: null, stability: 0, source: 'other', peaks: lowPeaks, freshPeaks: lowPeaks })

  it('hợp âm trầm dày bị phân loại nhầm là tiếng ồn vẫn được nhận khi khớp đủ nốt', () => {
    expect(matchDetection(lowChord, [43, 47, 50, 62]).verdict).toBe('correct')
    expect(matchDetection(lowChord, [43, 48, 50, 62])).toMatchObject({ verdict: 'ignored', reason: 'not-piano' })
  })
})
