import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import App from './App'

const sampler = vi.hoisted(() => ({
  noteOn: vi.fn(),
  noteOff: vi.fn(),
  playbackOn: vi.fn(),
  state: { status: 'ready', error: null },
}))

vi.mock('./services/audio/pianoSampler', () => ({
  pianoSampler: {
    getState: () => sampler.state,
    subscribe: () => () => {},
    load: () => Promise.resolve(),
    ensureAudioStarted: () => Promise.resolve(),
    isReady: () => true,
    now: () => performance.now() / 1000,
    noteOn: sampler.noteOn,
    noteOff: sampler.noteOff,
    getVolume: () => 0.8,
    setVolume: vi.fn(),
    playbackOutput: {
      now: () => performance.now() / 1000,
      noteOn: sampler.playbackOn,
      noteOff: vi.fn(),
      stopAll: vi.fn(),
    },
  },
}))

const sample = readFileSync(resolve(__dirname, '../public/midi/ode-to-joy.mid'))

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async () => new Response(new Uint8Array(sample))),
  )
})
afterEach(() => vi.unstubAllGlobals())

describe('App', () => {
  it('hiển thị đầy đủ các khu vực chính và tự tải bài mẫu', async () => {
    render(<App />)
    expect(screen.getByRole('banner')).toHaveTextContent('AI Piano Tutor')
    expect(screen.getByRole('region', { name: 'Thông tin nốt cần đánh' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Bàn phím Piano' })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Tiến độ bài nhạc' })).toBeInTheDocument()
    expect(screen.getByText('Âm thanh sẵn sàng')).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'Piano Roll: 122 nốt' })).toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('Ode to Joy · 100 BPM · 4/4')
    // Ở thời điểm 0: tay phải E4, tay trái hợp âm C
    const info = screen.getByRole('region', { name: 'Thông tin nốt cần đánh' })
    expect(within(info).getAllByText('E4')).toHaveLength(2) // cần đánh + tiếp theo
    expect(within(info).getByText('C3')).toHaveAttribute('title', 'Tay trái')
    expect(screen.getByRole('button', { name: 'E4' })).toHaveAttribute('data-requested', 'right')
    expect(screen.getByRole('button', { name: 'C3' })).toHaveAttribute('data-requested', 'left')
  })

  it('click phím phát âm thanh qua pianoSampler', async () => {
    render(<App />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'C4' }), { button: 0, pointerId: 1 })
    await waitFor(() => expect(sampler.noteOn).toHaveBeenCalledWith(60, undefined))
    fireEvent.pointerUp(window, { pointerId: 1 })
    expect(sampler.noteOff).toHaveBeenCalledWith(60)
  })

  it('đổi số quãng tám hiển thị', () => {
    render(<App />)
    expect(screen.getAllByRole('button', { name: /^[A-G]#?\d$/ })).toHaveLength(88)
    fireEvent.change(screen.getByRole('combobox', { name: 'Số quãng tám hiển thị' }), {
      target: { value: '25' },
    })
    expect(screen.getAllByRole('button', { name: /^[A-G]#?\d$/ })).toHaveLength(25)
  })

  it('báo lỗi khi file người dùng chọn không hợp lệ', async () => {
    render(<App />)
    await screen.findByRole('img', { name: /Piano Roll/ })
    fireEvent.change(screen.getByLabelText('Chọn file MIDI'), {
      target: { files: [new File(['this is definitely not a midi file'], 'bad.mid')] },
    })
    expect(await screen.findByText(/Không phải file MIDI/)).toHaveAttribute('role', 'alert')
    // Bài đang có vẫn được giữ lại
    expect(screen.getByRole('img', { name: 'Piano Roll: 122 nốt' })).toBeInTheDocument()
  })

  it('microphone: báo không hỗ trợ khi trình duyệt không có getUserMedia', async () => {
    render(<App />)
    expect(await screen.findByTestId('mic-error')).toHaveTextContent(/không hỗ trợ microphone|HTTPS/)
    expect(screen.getByRole('button', { name: 'Bật microphone' })).toBeDisabled()
  })

  it('Play / Pause / Resume / Restart, tốc độ và âm lượng', async () => {
    render(<App />)
    await screen.findByRole('img', { name: /Piano Roll/ })
    fireEvent.click(screen.getByRole('button', { name: 'Phát' }))
    await waitFor(() => expect(sampler.playbackOn).toHaveBeenCalled())
    expect(sampler.playbackOn.mock.calls[0][0]).toBe(48)
    expect(screen.getByTestId('playback-state')).toHaveTextContent('Đang phát')

    fireEvent.click(screen.getByRole('button', { name: 'Tạm dừng' }))
    expect(screen.getByTestId('playback-state')).toHaveTextContent('Đã tạm dừng')
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }))
    await screen.findByRole('button', { name: 'Tạm dừng' })

    fireEvent.change(screen.getByRole('slider', { name: 'Tốc độ phát' }), { target: { value: '0.5' } })
    expect(screen.getByText('50%')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('slider', { name: 'Âm lượng' }), { target: { value: '0.3' } })

    fireEvent.click(screen.getByRole('button', { name: 'Phát lại từ đầu' }))
    await waitFor(() => expect(screen.getByRole('slider', { name: 'Tiến độ bài nhạc' })).toHaveAttribute('aria-valuenow', '0'))
    fireEvent.click(screen.getByRole('button', { name: 'Tạm dừng' }))
  })

  it('phím Space phát / tạm dừng', async () => {
    const addListener = vi.spyOn(window, 'addEventListener')
    render(<App />)
    await screen.findByRole('img', { name: /Piano Roll/ })
    // Listener được gắn trong effect, có thể chạy sau khi Piano Roll đã hiện.
    await waitFor(() => expect(addListener).toHaveBeenCalledWith('keydown', expect.any(Function)))
    fireEvent.keyDown(document.body, { code: 'Space' })
    await screen.findByRole('button', { name: 'Tạm dừng' })
    fireEvent.keyDown(document.body, { code: 'Space' })
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeInTheDocument()
  })
})
