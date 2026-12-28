import { render, screen } from '@testing-library/react'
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
})
