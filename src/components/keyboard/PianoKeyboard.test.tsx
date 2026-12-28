import { fireEvent, render, screen } from '@testing-library/react'
import PianoKeyboard from './PianoKeyboard'

const FULL = { low: 21, high: 108 }

describe('PianoKeyboard', () => {
  it('hiển thị 88 phím: 52 trắng, 36 đen', () => {
    render(<PianoKeyboard range={FULL} />)
    const keys = screen.getAllByRole('button')
    expect(keys).toHaveLength(88)
    expect(screen.getByRole('group')).toHaveAttribute('data-key-count', '88')
    const blacks = keys.filter((k) => k.getAttribute('aria-label')!.includes('#'))
    expect(blacks).toHaveLength(36)
    expect(blacks[0]).toHaveClass('z-10')
    expect(screen.getByRole('button', { name: 'A0' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'C8' })).toBeInTheDocument()
  })

  it('đánh dấu tên nốt C–B và số quãng tám trên phím C', () => {
    render(<PianoKeyboard range={{ low: 60, high: 71 }} />)
    expect(screen.getByRole('button', { name: 'C4' })).toHaveTextContent('C4')
    for (const letter of ['D', 'E', 'F', 'G', 'A', 'B']) {
      expect(screen.getByRole('button', { name: `${letter}4` })).toHaveTextContent(letter)
    }
    expect(screen.getByRole('button', { name: 'C#4' })).toHaveTextContent('')
  })

  it('hiển thị nhiều quãng tám theo khoảng được chọn', () => {
    const { rerender } = render(<PianoKeyboard range={{ low: 48, high: 72 }} />)
    expect(screen.getAllByRole('button')).toHaveLength(25)
    rerender(<PianoKeyboard range={{ low: 36, high: 96 }} />)
    expect(screen.getAllByRole('button')).toHaveLength(61)
  })

  it('click phím gọi onKeyDown/onKeyUp', () => {
    const onKeyDown = vi.fn()
    const onKeyUp = vi.fn()
    render(<PianoKeyboard range={FULL} onKeyDown={onKeyDown} onKeyUp={onKeyUp} />)
    const c4 = screen.getByRole('button', { name: 'C4' })
    fireEvent.pointerDown(c4, { button: 0, pointerId: 1 })
    expect(onKeyDown).toHaveBeenCalledWith(60)
    expect(c4).toHaveAttribute('aria-pressed', 'true')
    fireEvent.pointerUp(window, { pointerId: 1 })
    expect(onKeyUp).toHaveBeenCalledWith(60)
    expect(c4).toHaveAttribute('aria-pressed', 'false')
  })

  it('vuốt sang phím khác khi đang giữ chuột', () => {
    const onKeyDown = vi.fn()
    const onKeyUp = vi.fn()
    render(<PianoKeyboard range={FULL} onKeyDown={onKeyDown} onKeyUp={onKeyUp} />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'C4' }), { button: 0, pointerId: 7 })
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'D4' }), { pointerId: 7 })
    expect(onKeyUp).toHaveBeenCalledWith(60)
    expect(onKeyDown).toHaveBeenLastCalledWith(62)
  })

  it('hỗ trợ bàn phím máy tính (Space/Enter)', () => {
    const onKeyDown = vi.fn()
    const onKeyUp = vi.fn()
    render(<PianoKeyboard range={FULL} onKeyDown={onKeyDown} onKeyUp={onKeyUp} />)
    const a4 = screen.getByRole('button', { name: 'A4' })
    fireEvent.keyDown(a4, { key: ' ' })
    fireEvent.keyUp(a4, { key: ' ' })
    expect(onKeyDown).toHaveBeenCalledWith(69)
    expect(onKeyUp).toHaveBeenCalledWith(69)
  })

  it('tô sáng phím đang được yêu cầu theo tay', () => {
    const requested = new Map([
      [64, 'right' as const],
      [48, 'left' as const],
    ])
    render(<PianoKeyboard range={FULL} requestedKeys={requested} />)
    expect(screen.getByRole('button', { name: 'E4' })).toHaveAttribute('data-requested', 'right')
    expect(screen.getByRole('button', { name: 'E4' })).toHaveClass('bg-note-right')
    expect(screen.getByRole('button', { name: 'C3' })).toHaveClass('bg-note-left')
    expect(screen.getByRole('button', { name: 'D4' })).not.toHaveAttribute('data-requested')
  })
})
