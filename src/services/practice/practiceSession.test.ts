import type { NoteEvent } from '../../types'
import { feed, loadPianoSequence, TEST_SAMPLE_RATE, whiteNoise } from '../../test/audio'
import { AudioAnalyzer } from '../analysis/audioAnalyzer'
import type { NoteDetection } from '../analysis/noteRecognizer'
import { midiToNoteName, octaveOf, pitchClassOf } from '../music/noteUtils'
import { compareNote } from './noteMatcher'
import { PracticeSession } from './practiceSession'
import { buildPracticeSteps } from './practiceSteps'

const note = (midi: number, startTime: number): NoteEvent => ({
  id: `${midi}@${startTime}`,
  midi,
  name: midiToNoteName(midi),
  pitch: pitchClassOf(midi),
  octave: octaveOf(midi),
  startTime,
  duration: 0.5,
  velocity: 0.8,
  track: 0,
  hand: 'right',
})
/** Bài C4 → D4 → E4 */
const createSession = () => new PracticeSession(buildPracticeSteps([note(60, 0), note(62, 1), note(64, 2)]))

const detection = (midi: number, startTime: number, riseDb = 20): NoteDetection => ({
  startTime,
  midi,
  cents: 0,
  stability: 1,
  source: 'piano',
  levelDb: -25,
  riseDb,
  peaks: [],
  freshPeaks: [],
})

/** Cho phiên luyện tập nghe một đoạn âm thanh qua toàn bộ chuỗi phân tích. */
function play(session: PracticeSession, samples: Float32Array) {
  const analyzer = new AudioAnalyzer(TEST_SAMPLE_RATE)
  feed(samples, (chunk) => analyzer.push(chunk, (f) => f.note && session.submitDetection(f.note)))
}

describe('PracticeSession', () => {
  it('đánh đúng thì đánh dấu nốt hoàn thành', () => {
    const session = createSession()
    const listener = vi.fn()
    session.subscribe(listener)
    expect(session.getSnapshot().completed.size).toBe(0)
    session.apply(compareNote(60, 60))
    expect([...session.getSnapshot().completed]).toEqual([0])
    expect(listener).toHaveBeenCalled()
  })

  it('luồng C4 → D4: sai D4 thì giữ C4, đúng C4 mới chuyển sang D4', () => {
    const session = createSession()
    const current = () => session.getSnapshot().step?.notes[0].name
    session.submitDetection(detection(62, 1))
    expect(current()).toBe('C4')
    session.submitDetection(detection(60, 2))
    expect(current()).toBe('D4')
    session.submitDetection(detection(60, 2.5, 1)) // C4 còn ngân
    expect([current(), session.getSnapshot().wrongTotal]).toEqual(['D4', 1])
    session.submitDetection(detection(62, 3))
    session.submitDetection(detection(64, 4))
    expect(session.getSnapshot()).toMatchObject({ index: 3, step: null, wrongTotal: 1 })
    session.submitDetection(detection(64, 5)) // hết bài: không còn gì để so sánh
    expect(session.getSnapshot().completed.size).toBe(3)
  })

  it('đàn piano thật: đánh đúng cả bài thì chuyển lần lượt từng nốt tới hết', () => {
    const melody = [33, 60, 69, 84, 60, 60, 60].map((midi, i) => note(midi, i))
    const session = new PracticeSession(buildPracticeSteps(melody))
    play(session, loadPianoSequence())
    expect(session.getSnapshot()).toMatchObject({ index: 7, step: null, wrongTotal: 0 })
  })

  it('đánh sai thì giữ nguyên nốt hiện tại và đếm số lần sai', () => {
    const session = createSession()
    session.apply(compareNote(62, 60))
    session.apply(compareNote(72, 60))
    const snap = session.getSnapshot()
    expect(snap.step!.notes[0].name).toBe('C4')
    expect(snap.completed.size).toBe(0)
    expect([snap.wrongAtStep, snap.wrongTotal]).toEqual([2, 2])
    expect(snap.feedback).toMatchObject({ id: 2, reason: 'wrong-octave', heard: [72], expected: [60] })
  })

  it('im lặng hoặc chỉ có nhiễu: tiếp tục chờ, không tính sai', () => {
    const session = createSession()
    const before = session.getSnapshot()
    play(session, new Float32Array(TEST_SAMPLE_RATE * 3))
    play(session, whiteNoise(5, -45))
    expect(session.getSnapshot()).toBe(before)
  })

  it('tiếng ngân của nốt vừa đánh không bị tính thêm lần nữa', () => {
    const session = createSession()
    session.submitDetection(detection(65, 1))
    expect(session.getSnapshot().wrongTotal).toBe(1)
    session.submitDetection(detection(65, 1.05)) // cùng một lần đánh
    session.submitDetection(detection(65, 1.6, 0.5)) // âm không to lên: tiếng ngân
    expect(session.getSnapshot().wrongTotal).toBe(1)
    session.submitDetection(detection(65, 2.2, 6)) // đánh lại thật
    expect(session.getSnapshot().wrongTotal).toBe(2)
  })

  it('bật lại microphone (thời gian về 0) vẫn nghe bình thường', () => {
    const session = createSession()
    session.submitDetection(detection(65, 30))
    session.submitDetection(detection(65, 0.5))
    expect(session.getSnapshot().wrongTotal).toBe(2)
  })

  it('đàn piano thật: 7 nốt đánh sai chỉ bị đếm đúng 7 lần dù mỗi nốt đều ngân', () => {
    const session = new PracticeSession(buildPracticeSteps([note(50, 0)]))
    play(session, loadPianoSequence())
    // Lần cuối là hợp âm: không có một cao độ rõ ràng nên không tính đúng hay sai.
    expect(session.getSnapshot().wrongTotal).toBe(7)
  })

  it('tiếng vỗ tay không làm chuyển nốt và không tính sai', () => {
    const session = createSession()
    const clap = whiteNoise(0.6, -12).map((v, i) => v * Math.exp(-i / (0.03 * TEST_SAMPLE_RATE)))
    const track = whiteNoise(2, -65)
    clap.forEach((v, i) => (track[i + TEST_SAMPLE_RATE] += v))
    play(session, track)
    const snap = session.getSnapshot()
    expect([snap.index, snap.completed.size, snap.wrongTotal]).toEqual([0, 0, 0])
  })

  it('thử lại: đánh sai nhiều lần rồi đánh đúng vẫn được chuyển', () => {
    const session = createSession()
    for (let t = 1; t <= 5; t++) session.submitDetection(detection(61, t))
    expect(session.getSnapshot()).toMatchObject({ index: 0, wrongAtStep: 5 })
    session.submitDetection(detection(60, 6))
    expect(session.getSnapshot()).toMatchObject({ index: 1, wrongAtStep: 0, wrongTotal: 5 })
  })

  it('quay lại nốt trước, bỏ qua nốt và làm lại từ đầu', () => {
    const session = createSession()
    session.goTo(-1)
    expect(session.getSnapshot().index).toBe(0)
    session.submitDetection(detection(60, 1))
    session.submitDetection(detection(60, 2)) // sai ở D4
    session.goTo(0)
    expect(session.getSnapshot()).toMatchObject({ index: 0, wrongAtStep: 0, wrongTotal: 1, feedback: null })
    session.goTo(2)
    session.submitDetection(detection(64, 3))
    expect(session.getSnapshot()).toMatchObject({ index: 3, step: null })
    expect([...session.getSnapshot().completed].sort()).toEqual([0, 2])
    session.restart()
    expect(session.getSnapshot()).toMatchObject({ index: 0, wrongTotal: 0 })
    expect(session.getSnapshot().completed.size).toBe(0)
  })
})

describe('PracticeSession với đàn MIDI', () => {
  const index = (s: PracticeSession) => s.getSnapshot().index

  it('chỉ đúng phím và đúng quãng tám mới được chuyển', () => {
    const session = createSession()
    session.pressKey(62)
    session.pressKey(72)
    expect(session.getSnapshot()).toMatchObject({ index: 0, wrongTotal: 2, feedback: { reason: 'wrong-octave' } })
    session.pressKey(60)
    expect(index(session)).toBe(1)
  })

  it('giữ phím không tự qua nốt giống hệt kế tiếp, phải nhấn lại', () => {
    const session = new PracticeSession(buildPracticeSteps([note(60, 0), note(60, 1)]))
    session.pressKey(60)
    expect(index(session)).toBe(1)
    session.releaseKey(60)
    expect(index(session)).toBe(1)
    session.pressKey(60)
    expect(index(session)).toBe(2)
  })

  it('hợp âm cần giữ đủ các phím cùng lúc', () => {
    const session = new PracticeSession(buildPracticeSteps([note(60, 0), note(64, 0), note(67, 0), note(62, 1)]))
    session.pressKey(60)
    session.pressKey(64)
    expect(session.getSnapshot()).toMatchObject({ index: 0, wrongTotal: 0, feedback: { verdict: 'partial', heard: [60, 64] } })
    session.releaseKey(60)
    session.pressKey(67)
    expect(index(session)).toBe(0)
    session.pressKey(60)
    expect(index(session)).toBe(1)
  })
})
