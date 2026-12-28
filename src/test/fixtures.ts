import { midiToNoteName, octaveOf, pitchClassOf } from '../services/music/noteUtils'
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
    pitch: pitchClassOf(midi),
    octave: octaveOf(midi),
    startTime,
    duration,
    velocity: 0.8,
    track: hand === 'left' ? 1 : 0,
    hand,
    ...extra,
  }
}
