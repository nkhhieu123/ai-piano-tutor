import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadMidiFromFile, loadMidiFromUrl, MAX_MIDI_FILE_BYTES, MidiLoadError } from './midiLoader'
import { MidiParseError } from './midiParser'

const sample = readFileSync(resolve(__dirname, '../../../public/midi/ode-to-joy.mid'))
const sampleBuffer = sample.buffer.slice(sample.byteOffset, sample.byteOffset + sample.byteLength)

afterEach(() => vi.unstubAllGlobals())

describe('loadMidiFromUrl', () => {
  it('tải và phân tích MIDI', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(sampleBuffer)))
    const song = await loadMidiFromUrl('/midi/ode-to-joy.mid')
    expect(song.notes.length).toBe(122)
  })

  it('báo lỗi HTTP', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 404 })))
    await expect(loadMidiFromUrl('/missing.mid')).rejects.toThrow('HTTP 404')
  })

  it('báo lỗi mạng', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(loadMidiFromUrl('/x.mid')).rejects.toBeInstanceOf(MidiLoadError)
  })

  it('báo lỗi nội dung không phải MIDI', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html></html>')))
    await expect(loadMidiFromUrl('/index.html')).rejects.toBeInstanceOf(MidiParseError)
  })
})

describe('loadMidiFromFile', () => {
  it('đọc file người dùng chọn, lấy tên bài từ tên file khi MIDI không có tên', async () => {
    const song = await loadMidiFromFile(new File([sampleBuffer], 'ode-to-joy.mid'))
    expect(song.tracks).toHaveLength(2)
  })

  it('từ chối phần mở rộng không hỗ trợ', async () => {
    await expect(loadMidiFromFile(new File(['x'], 'song.mp3'))).rejects.toThrow(/Chỉ hỗ trợ/)
  })

  it('từ chối file quá lớn', async () => {
    const big = new File([new Uint8Array(MAX_MIDI_FILE_BYTES + 1)], 'big.mid')
    await expect(loadMidiFromFile(big)).rejects.toThrow(/quá lớn/)
  })
})
