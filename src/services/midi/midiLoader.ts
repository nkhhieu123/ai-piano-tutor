import type { Song } from '../../types'
import { MidiParseError, parseMidi } from './midiParser'

export const MAX_MIDI_FILE_BYTES = 5 * 1024 * 1024
const MIDI_EXTENSIONS = /\.(mid|midi|kar)$/i

export class MidiLoadError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'MidiLoadError'
  }
}

function titleFromPath(path: string): string {
  const file = decodeURIComponent(path.split(/[?#]/)[0].split('/').pop() ?? '')
  return file.replace(MIDI_EXTENSIONS, '').replace(/[-_]+/g, ' ').trim() || 'Không tên'
}

function wrapParse(buffer: ArrayBuffer, title: string): Song {
  try {
    return parseMidi(buffer, title)
  } catch (err) {
    if (err instanceof MidiParseError) throw err
    throw new MidiParseError('Không đọc được file MIDI', { cause: err })
  }
}

/** Tải và phân tích file MIDI từ URL. */
export async function loadMidiFromUrl(url: string, signal?: AbortSignal): Promise<Song> {
  let response: Response
  try {
    response = await fetch(url, { signal })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new MidiLoadError(`Không kết nối được tới ${url}`, { cause: err })
  }
  if (!response.ok) throw new MidiLoadError(`Tải MIDI thất bại (HTTP ${response.status})`)
  const buffer = await response.arrayBuffer()
  if (buffer.byteLength > MAX_MIDI_FILE_BYTES) throw new MidiLoadError('File MIDI quá lớn (tối đa 5 MB)')
  return wrapParse(buffer, titleFromPath(url))
}

/** Phân tích file MIDI người dùng chọn. */
export async function loadMidiFromFile(file: File): Promise<Song> {
  if (!MIDI_EXTENSIONS.test(file.name)) throw new MidiLoadError('Chỉ hỗ trợ file .mid, .midi hoặc .kar')
  if (file.size > MAX_MIDI_FILE_BYTES) throw new MidiLoadError('File MIDI quá lớn (tối đa 5 MB)')
  let buffer: ArrayBuffer
  try {
    buffer = await file.arrayBuffer()
  } catch (err) {
    throw new MidiLoadError('Không đọc được file', { cause: err })
  }
  return wrapParse(buffer, titleFromPath(file.name))
}
