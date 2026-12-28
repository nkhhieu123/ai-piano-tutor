/** Tay chơi nốt. 'unknown' khi dữ liệu không cho phép xác định. */
export type Hand = 'left' | 'right' | 'unknown'

export type PitchClass = 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F' | 'F#' | 'G' | 'G#' | 'A' | 'A#' | 'B'

/** Khoảng phím hiển thị trên bàn phím (số MIDI, bao gồm cả hai đầu). */
export interface KeyRange {
  low: number
  high: number
}
