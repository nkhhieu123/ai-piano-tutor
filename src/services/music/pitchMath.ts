/** Tần số chuẩn của A4 (MIDI 69) */
export const A4_HZ = 440
const A4_MIDI = 69

export interface NearestNote {
  /** Số MIDI của nốt gần nhất */
  midi: number
  /** Độ lệch so với nốt đó, từ -50 đến 50 cent */
  cents: number
}

export function midiToHz(midi: number): number {
  return A4_HZ * 2 ** ((midi - A4_MIDI) / 12)
}

/** Số MIDI dạng số thực: 60.5 là giữa C4 và C#4. */
export function hzToFractionalMidi(hz: number): number {
  if (!(hz > 0) || !Number.isFinite(hz)) throw new RangeError(`Tần số không hợp lệ: ${hz}`)
  return A4_MIDI + 12 * Math.log2(hz / A4_HZ)
}

/** Nốt MIDI gần nhất và độ lệch tính bằng cent. */
export function hzToMidi(hz: number): NearestNote {
  const exact = hzToFractionalMidi(hz)
  const midi = Math.round(exact)
  return { midi, cents: (exact - midi) * 100 }
}
