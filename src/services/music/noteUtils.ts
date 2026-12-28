import type { PitchClass } from '../../types'

/** Phím thấp nhất (A0) và cao nhất (C8) của đàn Piano 88 phím. */
export const PIANO_LOWEST_MIDI = 21
export const PIANO_HIGHEST_MIDI = 108
export const MIDDLE_C = 60

export const PITCH_CLASSES: readonly PitchClass[] = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
]

const BLACK_PITCH_INDEXES = new Set([1, 3, 6, 8, 10])

function assertMidi(midi: number): void {
  if (!Number.isInteger(midi) || midi < 0 || midi > 127) {
    throw new RangeError(`Số MIDI không hợp lệ: ${midi}`)
  }
}

export function pitchClassOf(midi: number): PitchClass {
  assertMidi(midi)
  return PITCH_CLASSES[midi % 12]
}

/** Quãng tám theo quy ước khoa học: MIDI 60 = C4. */
export function octaveOf(midi: number): number {
  assertMidi(midi)
  return Math.floor(midi / 12) - 1
}

/** Tên nốt đầy đủ, ví dụ 61 → "C#4". */
export function midiToNoteName(midi: number): string {
  return `${pitchClassOf(midi)}${octaveOf(midi)}`
}

/** Chuyển tên nốt ("C4", "F#3", "Bb2", "Ds1") thành số MIDI. */
export function noteNameToMidi(name: string): number {
  const match = /^([A-Ga-g])(#|b|s)?(-?\d)$/.exec(name.trim())
  if (!match) throw new Error(`Tên nốt không hợp lệ: ${name}`)
  const [, letter, accidental, octave] = match
  let index = PITCH_CLASSES.indexOf(letter.toUpperCase() as PitchClass)
  if (accidental === '#' || accidental === 's') index += 1
  if (accidental === 'b') index -= 1
  const midi = (Number(octave) + 1) * 12 + index
  assertMidi(midi)
  return midi
}

export function isBlackKey(midi: number): boolean {
  assertMidi(midi)
  return BLACK_PITCH_INDEXES.has(midi % 12)
}

export function isInPianoRange(midi: number): boolean {
  return midi >= PIANO_LOWEST_MIDI && midi <= PIANO_HIGHEST_MIDI
}
