import { fireEvent, render, screen } from '@testing-library/react'
import App from './App'

const sampler = vi.hoisted(() => ({
  noteOn: vi.fn(),
  noteOff: vi.fn(),
  state: { status: 'ready', error: null },
}))

vi.mock('./services/audio/pianoSampler', () => ({
  pianoSampler: {
    getState: () => sampler.state,
    subscribe: () => () => {},
    load: () => Promise.resolve(),
    ensureAudioStarted: () => Promise.resolve(),
    noteOn: sampler.noteOn,
    noteOff: sampler.noteOff,
  },
}))

describe('App', () => {
  it('hiển thị đầy đủ các khu vực chính', () => {
    render(<App />)
    expect(screen.getByRole('banner')).toHaveTextContent('AI Piano Tutor')
    expect(screen.getByRole('region', { name: 'Thông tin nốt cần đánh' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Piano Roll' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Bàn phím Piano' })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Tiến độ bài nhạc' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Âm thanh sẵn sàng')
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
})
