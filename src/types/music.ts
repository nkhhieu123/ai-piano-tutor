/** Tay chơi nốt. 'unknown' khi dữ liệu không cho phép xác định. */
export type Hand = 'left' | 'right' | 'unknown'

export type PitchClass = 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F' | 'F#' | 'G' | 'G#' | 'A' | 'A#' | 'B'

/** Khoảng phím hiển thị trên bàn phím (số MIDI, bao gồm cả hai đầu). */
export interface KeyRange {
  low: number
  high: number
}

/** Một nốt nhạc trong bài (thời gian tính bằng giây). */
export interface NoteEvent {
  id: string
  /** Số MIDI 0..127 */
  midi: number
  /** Tên nốt đầy đủ, ví dụ "C#4" */
  name: string
  pitch: PitchClass
  octave: number
  startTime: number
  duration: number
  /** Cường độ 0..1 */
  velocity: number
  /** Chỉ số track trong file MIDI */
  track: number
  hand: Hand
}

/** Nguồn xác định tay trái/phải. */
export type HandSource = 'track-name' | 'track-pitch' | 'none'

export interface TrackInfo {
  index: number
  name: string
  instrument: string
  channel: number
  noteCount: number
  hand: Hand
}

/** Bài nhạc đã được chuyển từ MIDI. */
export interface Song {
  title: string
  /** Thời điểm kết thúc nốt cuối cùng (giây) */
  duration: number
  /** Tempo đầu bài */
  bpm: number
  timeSignature: [number, number]
  tracks: TrackInfo[]
  /** Đã sắp xếp theo startTime, rồi theo cao độ */
  notes: NoteEvent[]
  handSource: HandSource
}
