import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'
import type { NoteDetection } from '../services/analysis/noteRecognizer'
import type { MidiNoteMessage } from '../services/midi/midiInput'
import { PracticeSession } from '../services/practice/practiceSession'
import { buildPracticeSteps, stepIndexAt, type HandFilter } from '../services/practice/practiceSteps'
import type { NoteEvent } from '../types'
import { buildGuide } from './useNoteGuide'

/** Thiết bị nhận nốt người dùng đánh */
export type InputSource = 'microphone' | 'midi'

/** Chế độ luyện tập: bài nhạc đứng yên ở nốt hiện tại cho tới khi người dùng đánh đúng. */
export function usePractice(notes: readonly NoteEvent[], duration: number) {
  const [active, setActive] = useState(false)
  const [source, setSource] = useState<InputSource>('microphone')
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
      if (active && source === 'microphone') session.submitDetection(note)
    },
    [active, source, session],
  )

  const submitKey = useCallback(
    ({ type, midi }: MidiNoteMessage) => {
      if (type === 'off') session.releaseKey(midi)
      else if (active && source === 'midi') session.pressKey(midi)
    },
    [active, source, session],
  )
  const previous = useCallback(() => session.goTo(session.getSnapshot().index - 1), [session])
  const skip = useCallback(() => session.goTo(session.getSnapshot().index + 1), [session])
  const restart = useCallback(() => session.restart(), [session])
  const seek = useCallback((time: number) => session.goTo(stepIndexAt(steps, time)), [session, steps])

  return {
    active,
    source,
    hand,
    snapshot,
    guide,
    /** Vị trí trong bài (giây) ứng với bước hiện tại */
    time: snapshot.step?.startTime ?? duration,
    available: steps.length > 0,
    start,
    stop,
    setHand,
    setSource,
    submitDetection,
    submitKey,
    previous,
    skip,
    restart,
    seek,
  }
}
