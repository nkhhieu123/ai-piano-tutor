import { fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import App from './App'

const sampler = vi.hoisted(() => ({
  noteOn: vi.fn(),
  noteOff: vi.fn(),
  playNote: vi.fn(),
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
    playNote: sampler.playNote,
    releaseAll: vi.fn(),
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
    expect(screen.getByRole('status')).toHaveTextContent('Âm thanh sẵn sàng')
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
    await vi.waitFor(() => expect(sampler.noteOn).toHaveBeenCalledWith(60, undefined))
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
    expect(await screen.findByRole('alert')).toHaveTextContent('Không phải file MIDI')
    // Bài đang có vẫn được giữ lại
    expect(screen.getByRole('img', { name: 'Piano Roll: 122 nốt' })).toBeInTheDocument()
  })

  it('nút Phát gửi nốt MIDI tới sampler', async () => {
    render(<App />)
    await screen.findByRole('img', { name: /Piano Roll/ })
    fireEvent.click(screen.getByRole('button', { name: 'Phát' }))
    await vi.waitFor(() => expect(sampler.playNote).toHaveBeenCalled())
    expect(sampler.playNote.mock.calls[0][0]).toBe(48)
    fireEvent.click(await screen.findByRole('button', { name: 'Dừng' }))
    expect(screen.getByRole('button', { name: 'Phát' })).toBeInTheDocument()
  })
})
