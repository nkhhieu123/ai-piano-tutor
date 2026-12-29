import { Midi } from '@tonejs/midi'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { AudioChunk } from '../services/audio/audioCapture'
import type { MicState } from '../services/audio/microphone'
import { feed, loadPianoSequence, TEST_SAMPLE_RATE } from '../test/audio'
import HomePage from './HomePage'

const mic = vi.hoisted(() => ({
  state: { status: 'off', error: null, deviceLabel: null, sampleRate: null } as MicState,
  notify: () => {},
  chunk: null as ((chunk: AudioChunk) => void) | null,
}))

vi.mock('../services/audio/microphone', () => ({
  microphone: {
    getState: () => mic.state,
    subscribe: (cb: () => void) => {
      mic.notify = cb
      return () => {}
    },
    checkPermission: async () => {},
    isSupported: () => true,
    onFrame: () => () => {},
    onChunk: (cb: (chunk: AudioChunk) => void) => {
      mic.chunk = cb
      return () => (mic.chunk = null)
    },
    start: async () => {
      mic.state = { ...mic.state, status: 'on', sampleRate: 48000 }
      mic.notify()
    },
    stop: () => {
      mic.state = { ...mic.state, status: 'off' }
    },
    toggle: async () => {},
  },
}))

vi.mock('../services/audio/pianoSampler', () => {
  const state = { status: 'ready', error: null }
  return {
    pianoSampler: {
      getState: () => state,
      subscribe: () => () => {},
      load: () => Promise.resolve(),
      ensureAudioStarted: () => Promise.resolve(),
      isReady: () => true,
      now: () => performance.now() / 1000,
      noteOn: vi.fn(),
      noteOff: vi.fn(),
      getVolume: () => 0.8,
      setVolume: vi.fn(),
      playbackOutput: { now: () => performance.now() / 1000, noteOn: vi.fn(), noteOff: vi.fn(), stopAll: vi.fn() },
    },
  }
})

/** Mở trang với một bài MIDI một tay gồm các nốt cho trước, mỗi nốt 0,5 giây. */
async function openSong(midis: number[]) {
  const midi = new Midi()
  const track = midi.addTrack()
  midis.forEach((m, i) => track.addNote({ midi: m, time: i * 0.5, duration: 0.4 }))
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(new Uint8Array(midi.toArray()))),
  )
  render(<HomePage />)
  await screen.findByRole('img', { name: `Piano Roll: ${midis.length} nốt` })
}

function playIntoMicrophone(samples: Float32Array) {
  act(() => feed(samples, (s) => mic.chunk!({ samples: s, startSample: 0, sampleRate: TEST_SAMPLE_RATE })))
}

const progress = () => screen.getByTestId('practice-progress').textContent
const requestedNote = () =>
  within(screen.getByRole('region', { name: 'Thông tin nốt cần đánh' })).getAllByRole('listitem')[0].textContent

afterEach(() => vi.unstubAllGlobals())

describe('luyện tập qua microphone (đàn piano thật)', () => {
  it('đánh đúng cả bài: tự chuyển từng nốt tới hết', async () => {
    await openSong([33, 60, 69, 84, 60, 60, 60])
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện tập' }))
    await waitFor(() => expect(mic.chunk).not.toBeNull())
    expect(progress()).toBe('Đã xong 0/7')
    expect(screen.getByRole('button', { name: 'Phát' })).toBeDisabled()
    playIntoMicrophone(loadPianoSequence())
    expect(progress()).toBe('Hoàn thành 7/7')
  })

  it('đánh sai: giữ nguyên nốt cần đánh', async () => {
    await openSong([60, 62, 64])
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện tập' }))
    await waitFor(() => expect(mic.chunk).not.toBeNull())
    const recording = loadPianoSequence()
    playIntoMicrophone(recording.slice(0, 1.9 * TEST_SAMPLE_RATE)) // A1
    expect([progress(), requestedNote()]).toEqual(['Đã xong 0/3', 'C4'])
    playIntoMicrophone(recording.slice(1.9 * TEST_SAMPLE_RATE, 2.9 * TEST_SAMPLE_RATE)) // C4
    expect([progress(), requestedNote()]).toEqual(['Đã xong 1/3', 'D4'])
    playIntoMicrophone(recording.slice(2.9 * TEST_SAMPLE_RATE)) // các nốt khác D4
    expect([progress(), requestedNote()]).toEqual(['Đã xong 1/3', 'D4'])
    fireEvent.click(screen.getByRole('button', { name: 'Nốt trước' }))
    expect(requestedNote()).toBe('C4')
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ qua' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ qua' }))
    expect(requestedNote()).toBe('E4')
    fireEvent.click(screen.getByRole('button', { name: 'Làm lại từ đầu' }))
    expect([progress(), requestedNote()]).toEqual(['Đã xong 0/3', 'C4'])
    fireEvent.click(screen.getByRole('button', { name: 'Dừng luyện tập' }))
    expect(screen.getByRole('button', { name: /Phát$|Tiếp tục/ })).toBeEnabled()
  })
})
