import { Midi } from '@tonejs/midi'
import type { Hand, HandSource, NoteEvent, Song, TrackInfo } from '../../types'
import { sortNotes } from '../music/noteQueries'
import { midiToNoteName, octaveOf, pitchClassOf } from '../music/noteUtils'

export class MidiParseError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'MidiParseError'
  }
}

/** Kênh 10 (index 9) là bộ gõ theo chuẩn General MIDI. */
const PERCUSSION_CHANNEL = 9

const RIGHT_HAND_PATTERN = /\b(right|rh|r\.?h\.?|treble|upper|melody|soprano)\b|tay\s*ph[aả]i|ph[aả]i/i
const LEFT_HAND_PATTERN = /\b(left|lh|l\.?h\.?|bass|lower|accomp(animent)?)\b|tay\s*tr[aá]i|tr[aá]i/i

/** Đoán tay từ tên track; null nếu tên không gợi ý gì. */
export function handFromTrackName(name: string): Hand | null {
  const right = RIGHT_HAND_PATTERN.test(name)
  const left = LEFT_HAND_PATTERN.test(name)
  if (right && !left) return 'right'
  if (left && !right) return 'left'
  return null
}

interface RawTrack {
  index: number
  name: string
  instrument: string
  channel: number
  notes: Midi['tracks'][number]['notes']
}

/**
 * Xác định tay cho từng track:
 * 1. Theo tên track (Right/Left, RH/LH, Treble/Bass, tay phải/trái…).
 * 2. Nếu có ≥ 2 track: track có cao độ trung bình cao hơn là tay phải.
 * 3. Chỉ có 1 track và tên không gợi ý → không xác định ('unknown').
 */
export function assignHands(tracks: { name: string; meanPitch: number }[]): {
  hands: Hand[]
  source: HandSource
} {
  const byName = tracks.map((t) => handFromTrackName(t.name))
  const named = byName.filter((h) => h !== null)
  if (named.length > 0 && (named.length === tracks.length || new Set(named).size === 2)) {
    // Track không có tên gợi ý: gán theo track có tên gần cao độ nhất.
    const hands = byName.map((h, i) => {
      if (h) return h
      const pitch = tracks[i].meanPitch
      let best: Hand = 'unknown'
      let bestDistance = Infinity
      byName.forEach((other, j) => {
        if (!other) return
        const d = Math.abs(tracks[j].meanPitch - pitch)
        if (d < bestDistance) {
          bestDistance = d
          best = other
        }
      })
      return best
    })
    return { hands, source: 'track-name' }
  }

  if (tracks.length >= 2) {
    const sorted = tracks.map((t) => t.meanPitch).sort((a, b) => a - b)
    // Ngưỡng ở giữa track thấp nhất và cao nhất.
    const threshold = (sorted[0] + sorted[sorted.length - 1]) / 2
    return {
      hands: tracks.map((t) => (t.meanPitch >= threshold ? 'right' : 'left')),
      source: 'track-pitch',
    }
  }
  if (tracks.length === 1 && byName[0]) return { hands: [byName[0]], source: 'track-name' }
  return { hands: tracks.map(() => 'unknown'), source: 'none' }
}

function toUint8Array(data: ArrayBuffer | Uint8Array): Uint8Array {
  return data instanceof Uint8Array ? data : new Uint8Array(data)
}

/** Chuyển dữ liệu file MIDI thành bài nhạc. */
export function parseMidi(data: ArrayBuffer | Uint8Array, fallbackTitle = 'Không tên'): Song {
  const bytes = toUint8Array(data)
  if (bytes.byteLength < 14) throw new MidiParseError('File quá nhỏ, không phải file MIDI hợp lệ')
  const header = String.fromCharCode(...bytes.subarray(0, 4))
  if (header !== 'MThd') throw new MidiParseError('Không phải file MIDI (thiếu header MThd)')

  let midi: Midi
  try {
    midi = new Midi(bytes)
  } catch (err) {
    throw new MidiParseError('File MIDI bị lỗi hoặc không đọc được', { cause: err })
  }

  const rawTracks: RawTrack[] = midi.tracks
    .map((t, index) => ({
      index,
      name: t.name?.trim() ?? '',
      instrument: t.instrument?.name ?? '',
      channel: t.channel,
      notes: t.notes,
    }))
    .filter((t) => t.notes.length > 0 && t.channel !== PERCUSSION_CHANNEL)

  if (rawTracks.length === 0) throw new MidiParseError('File MIDI không chứa nốt nhạc nào')

  const { hands, source } = assignHands(
    rawTracks.map((t) => ({
      name: t.name,
      meanPitch: t.notes.reduce((s, n) => s + n.midi, 0) / t.notes.length,
    })),
  )

  const notes: NoteEvent[] = []
  const tracks: TrackInfo[] = rawTracks.map((t, i) => {
    const hand = hands[i]
    t.notes.forEach((n, j) => {
      if (!(n.duration > 0) || n.midi < 0 || n.midi > 127) return
      notes.push({
        id: `${t.index}-${j}`,
        midi: n.midi,
        name: midiToNoteName(n.midi),
        pitch: pitchClassOf(n.midi),
        octave: octaveOf(n.midi),
        startTime: n.time,
        duration: n.duration,
        velocity: n.velocity,
        track: t.index,
        hand,
      })
    })
    return {
      index: t.index,
      name: t.name || `Track ${t.index + 1}`,
      instrument: t.instrument,
      channel: t.channel,
      noteCount: t.notes.length,
      hand,
    }
  })

  const sorted = sortNotes(notes)
  const duration = sorted.reduce((max, n) => Math.max(max, n.startTime + n.duration), 0)
  const ts = midi.header.timeSignatures[0]?.timeSignature
  return {
    title: midi.header.name?.trim() || fallbackTitle,
    duration,
    bpm: midi.header.tempos[0]?.bpm ?? 120,
    timeSignature: ts && ts.length >= 2 ? [ts[0], ts[1]] : [4, 4],
    tracks,
    notes: sorted,
    handSource: source,
  }
}
