import { Midi } from '@tonejs/midi'
import type { NoteEvent, Song, TrackInfo } from '../../types'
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

interface RawTrack {
  index: number
  name: string
  instrument: string
  channel: number
  notes: Midi['tracks'][number]['notes']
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

  const notes: NoteEvent[] = []
  const tracks: TrackInfo[] = rawTracks.map((t) => {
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
        hand: 'unknown',
      })
    })
    return {
      index: t.index,
      name: t.name || `Track ${t.index + 1}`,
      instrument: t.instrument,
      channel: t.channel,
      noteCount: t.notes.length,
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
  }
}
