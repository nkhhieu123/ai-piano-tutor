import { midiToNoteName } from '../services/music/noteUtils'
import type { Hand, NoteEvent } from '../types'

/** Tạo NoteEvent cho unit test. */
export function makeNote(
  midi: number,
  startTime: number,
  duration: number,
  hand: Hand = 'right',
  extra: Partial<NoteEvent> = {},
): NoteEvent {
  return {
    id: `${midi}-${startTime}`,
    midi,
    name: midiToNoteName(midi),
    startTime,
    duration,
    hand,
    ...extra,
  }
}
