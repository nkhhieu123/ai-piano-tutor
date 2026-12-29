import type { NoteEvent } from '../../types'
import { feed, TEST_SAMPLE_RATE, whiteNoise } from '../../test/audio'
import { AudioAnalyzer } from '../analysis/audioAnalyzer'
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

  it('tiếng vỗ tay không làm chuyển nốt và không tính sai', () => {
    const session = createSession()
    const clap = whiteNoise(0.6, -12).map((v, i) => v * Math.exp(-i / (0.03 * TEST_SAMPLE_RATE)))
    const track = whiteNoise(2, -65)
    clap.forEach((v, i) => (track[i + TEST_SAMPLE_RATE] += v))
    play(session, track)
    const snap = session.getSnapshot()
    expect([snap.index, snap.completed.size, snap.wrongTotal]).toEqual([0, 0, 0])
  })
})
