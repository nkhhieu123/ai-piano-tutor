import type { KeyRange } from '../../types'
import { isBlackKey, PIANO_HIGHEST_MIDI, PIANO_LOWEST_MIDI } from './noteUtils'

/** Vị trí một phím theo tỉ lệ chiều rộng bàn phím (0..1). */
export interface KeyGeometry {
  midi: number
  isBlack: boolean
  /** Mép trái, tỉ lệ 0..1 */
  x: number
  /** Chiều rộng, tỉ lệ 0..1 */
  width: number
}

export interface KeyboardLayout {
  range: KeyRange
  whiteKeyCount: number
  keys: KeyGeometry[]
  byMidi: Map<number, KeyGeometry>
}

/** Độ rộng phím đen so với phím trắng. */
export const BLACK_KEY_WIDTH_RATIO = 0.6

export interface KeyRangePreset {
  id: string
  label: string
  range: KeyRange
}

/** Các chế độ hiển thị số quãng tám. */
export const KEY_RANGE_PRESETS: readonly KeyRangePreset[] = [
  { id: '88', label: '88 phím (A0–C8)', range: { low: 21, high: 108 } },
  { id: '61', label: '5 quãng (C2–C7)', range: { low: 36, high: 96 } },
  { id: '49', label: '4 quãng (C2–C6)', range: { low: 36, high: 84 } },
  { id: '37', label: '3 quãng (C3–C6)', range: { low: 48, high: 84 } },
  { id: '25', label: '2 quãng (C3–C5)', range: { low: 48, high: 72 } },
]

export const FULL_PIANO_RANGE: KeyRange = { low: PIANO_LOWEST_MIDI, high: PIANO_HIGHEST_MIDI }

/**
 * Chuẩn hoá khoảng phím: nằm trong 88 phím và hai đầu là phím trắng
 * (bàn phím thật không bắt đầu/kết thúc bằng phím đen).
 */
export function normalizeRange(range: KeyRange): KeyRange {
  let low = Math.max(PIANO_LOWEST_MIDI, Math.min(range.low, range.high))
  let high = Math.min(PIANO_HIGHEST_MIDI, Math.max(range.low, range.high))
  if (isBlackKey(low)) low -= 1
  if (isBlackKey(high)) high += 1
  return { low, high }
}

/**
 * Tính vị trí các phím. Dùng chung cho bàn phím và Piano Roll để
 * thanh nốt luôn thẳng hàng với phím tương ứng.
 */
export function computeKeyboardLayout(range: KeyRange): KeyboardLayout {
  const normalized = normalizeRange(range)
  let whiteKeyCount = 0
  for (let m = normalized.low; m <= normalized.high; m++) if (!isBlackKey(m)) whiteKeyCount++

  const whiteWidth = 1 / whiteKeyCount
  const blackWidth = whiteWidth * BLACK_KEY_WIDTH_RATIO
  const keys: KeyGeometry[] = []
  let whiteIndex = 0
  for (let midi = normalized.low; midi <= normalized.high; midi++) {
    if (isBlackKey(midi)) {
      // Phím đen nằm giữa ranh giới của phím trắng trước và sau nó.
      const boundary = whiteIndex * whiteWidth
      keys.push({ midi, isBlack: true, x: boundary - blackWidth / 2, width: blackWidth })
    } else {
      keys.push({ midi, isBlack: false, x: whiteIndex * whiteWidth, width: whiteWidth })
      whiteIndex++
    }
  }
  return { range: normalized, whiteKeyCount, keys, byMidi: new Map(keys.map((k) => [k.midi, k])) }
}
