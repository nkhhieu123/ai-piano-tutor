import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'
import type { NoteDetection } from '../services/analysis/noteRecognizer'
import type { MidiNoteMessage } from '../services/midi/midiInput'
import { PracticeSession } from '../services/practice/practiceSession'
import { buildPracticeSteps, stepIndexAt, type HandFilter } from '../services/practice/practiceSteps'
import type { NoteEvent } from '../types'
import { buildGuide } from './useNoteGuide'

/** Chế độ luyện tập: bài nhạc đứng yên ở nốt hiện tại cho tới khi người dùng đánh đúng. */
export function usePractice(notes: readonly NoteEvent[], duration: number) {
  const [active, setActive] = useState(false)
  const [hand, setHand] = useState<HandFilter>('both')
  const steps = useMemo(() => buildPracticeSteps(notes, hand), [notes, hand])
  const session = useMemo(() => new PracticeSession(steps), [steps])
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot)
  const { index } = snapshot
  const guide = useMemo(() => buildGuide(steps[index]?.notes ?? [], steps[index + 1]?.notes ?? []), [steps, index])

  const start = useCallback(() => setActive(true), [])
  const stop = useCallback(() => setActive(false), [])
  const submitDetection = useCallback(
    (note: NoteDetection) => {
      if (active) session.submitDetection(note)
    },
    [active, session],
  )

  const submitKey = useCallback(
    ({ type, midi }: MidiNoteMessage) => {
      if (type === 'off') session.releaseKey(midi)
      else if (active) session.pressKey(midi)
    },
    [active, session],
  )
  const previous = useCallback(() => session.goTo(session.getSnapshot().index - 1), [session])
  const skip = useCallback(() => session.goTo(session.getSnapshot().index + 1), [session])
  const restart = useCallback(() => session.restart(), [session])
  const seek = useCallback((time: number) => session.goTo(stepIndexAt(steps, time)), [session, steps])

  return {
    active,
    hand,
    snapshot,
    guide,
    /** Vị trí trong bài (giây) ứng với bước hiện tại */
    time: snapshot.step?.startTime ?? duration,
    available: steps.length > 0,
    start,
    stop,
    setHand,
    submitDetection,
    submitKey,
    previous,
    skip,
    restart,
    seek,
  }
}
