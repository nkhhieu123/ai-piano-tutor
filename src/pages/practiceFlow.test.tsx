import { Midi } from '@tonejs/midi'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { AudioChunk } from '../services/audio/audioCapture'
import type { MicState } from '../services/audio/microphone'
import { feed, loadPianoSequence, TEST_SAMPLE_RATE } from '../test/audio'
import { FakeMidiAccess, FakeMidiInput } from '../test/midi'
import HomePage from './HomePage'

const sound = vi.hoisted(() => ({ playSamples: vi.fn(), noteOn: vi.fn() }))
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
      mic.notify()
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
      noteOn: sound.noteOn,
      noteOff: vi.fn(),
      playSamples: sound.playSamples,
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

beforeEach(() => vi.clearAllMocks())
afterEach(() => vi.unstubAllGlobals())

describe('luyện tập qua microphone (đàn piano thật)', () => {
  it('đánh đúng cả bài: tự chuyển từng nốt tới hết', async () => {
    await openSong([33, 60, 69, 84, 60, 60, 60])
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện tập' }))
    await waitFor(() => expect(mic.chunk).not.toBeNull())
    expect(progress()).toBe('Đã xong 0/7')
    expect(requestedNote()).toBe('A1')
    expect(screen.getByRole('button', { name: 'A1' })).toHaveAttribute('data-requested')
    expect(screen.getByRole('button', { name: 'Phát' })).toBeDisabled()
    playIntoMicrophone(loadPianoSequence())
    expect(progress()).toBe('Hoàn thành 7/7')
    expect(screen.getByTestId('practice-wrong')).toHaveTextContent('0 cả bài')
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

it('bấm phím trên màn hình khi tập bằng microphone không được tính là đánh đàn', async () => {
  await openSong([33, 60])
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện tập' }))
  await waitFor(() => expect(mic.chunk).not.toBeNull())
  fireEvent.pointerDown(screen.getByRole('button', { name: 'A1' }), { button: 0, pointerId: 1 })
  playIntoMicrophone(loadPianoSequence().slice(0, 1.9 * TEST_SAMPLE_RATE)) // loa lọt vào mic
  expect(progress()).toBe('Đã xong 0/2')
})

describe('luyện tập bằng đàn MIDI', () => {
  afterEach(() => Reflect.deleteProperty(navigator, 'requestMIDIAccess'))

  it('đọc chính xác phím được nhấn và chuyển nốt khi đúng', async () => {
    const piano = new FakeMidiInput('p1', 'Digital Piano')
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      configurable: true,
      value: async () => new FakeMidiAccess(piano).asAccess(),
    })
    const press = (midi: number) => act(() => piano.send(0x90, midi, 90))
    const release = (midi: number) => act(() => piano.send(0x80, midi, 0))
    await openSong([60, 62, 64])
    fireEvent.click(screen.getByRole('radio', { name: 'Đàn MIDI' }))
    await waitFor(() => expect(screen.getByTestId('midi-status')).toHaveTextContent('Digital Piano'))
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện tập' }))

    press(62)
    const flashOf = (name: string) =>
      screen.getByRole('button', { name }).querySelector('[data-flash]')?.getAttribute('data-flash')
    expect(screen.getByRole('button', { name: 'D4' })).toHaveAttribute('aria-pressed', 'true')
    expect([flashOf('D4'), flashOf('C4')]).toEqual(['wrong', undefined])
    expect(sound.playSamples).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(sound.noteOn).toHaveBeenCalledWith(62, 90 / 127))
    expect([progress(), requestedNote()]).toEqual(['Đã xong 0/3', 'C4'])
    release(62)
    expect(screen.getByRole('button', { name: 'D4' })).toHaveAttribute('aria-pressed', 'false')
    press(60)
    expect([flashOf('D4'), flashOf('C4')]).toEqual([undefined, 'correct'])
    release(60)
    for (const midi of [62, 64]) {
      press(midi)
      release(midi)
    }
    expect(progress()).toBe('Hoàn thành 3/3')
    expect(screen.getByTestId('practice-wrong')).toHaveTextContent('1 cả bài')
    expect(sound.playSamples).toHaveBeenCalledTimes(4)
  })

  it('tắt được tiếng báo và tiếng đàn', async () => {
    const piano = new FakeMidiInput('p1', 'Digital Piano')
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      configurable: true,
      value: async () => new FakeMidiAccess(piano).asAccess(),
    })
    await openSong([60, 62])
    fireEvent.click(screen.getByRole('radio', { name: 'Đàn MIDI' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Tiếng báo' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Tiếng đàn' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện tập' }))
    await waitFor(() => expect(screen.getByTestId('midi-status')).toHaveTextContent('Digital Piano'))
    await act(async () => piano.send(0x90, 60, 90))
    expect(progress()).toBe('Đã xong 1/2')
    expect(sound.playSamples).not.toHaveBeenCalled()
    expect(sound.noteOn).not.toHaveBeenCalled()
  })

  it('chuyển qua lại giữa MIDI và microphone: chỉ nguồn đang chọn được tính', async () => {
    const piano = new FakeMidiInput('p1', 'Digital Piano')
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      configurable: true,
      value: async () => new FakeMidiAccess(piano).asAccess(),
    })
    await openSong([33, 60, 69])
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện tập' }))
    await waitFor(() => expect(mic.chunk).not.toBeNull())
    playIntoMicrophone(loadPianoSequence().slice(0, 1.9 * TEST_SAMPLE_RATE)) // A1
    expect(progress()).toBe('Đã xong 1/3')

    fireEvent.click(screen.getByRole('radio', { name: 'Đàn MIDI' }))
    await waitFor(() => expect(screen.getByTestId('midi-status')).toHaveTextContent('Digital Piano'))
    expect(mic.state.status).toBe('off')
    act(() => piano.send(0x90, 60, 90))
    expect(progress()).toBe('Đã xong 2/3')

    fireEvent.click(screen.getByRole('radio', { name: 'Microphone' }))
    await waitFor(() => expect(mic.state.status).toBe('on'))
    act(() => piano.send(0x90, 69, 90)) // đã ngắt MIDI
    expect(progress()).toBe('Đã xong 2/3')
  })

  it('trình duyệt không hỗ trợ Web MIDI: báo lỗi và vẫn dùng được microphone', async () => {
    await openSong([60])
    fireEvent.click(screen.getByRole('radio', { name: 'Đàn MIDI' }))
    expect(screen.getByRole('alert')).toHaveTextContent('không hỗ trợ Web MIDI')
    fireEvent.click(screen.getByRole('radio', { name: 'Microphone' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
