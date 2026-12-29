import type { NoteEvent } from '../../types'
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
})
