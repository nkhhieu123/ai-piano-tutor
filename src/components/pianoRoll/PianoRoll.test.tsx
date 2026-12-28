import { render, screen } from '@testing-library/react'
import PianoRoll from './PianoRoll'

describe('PianoRoll', () => {
  it('hiển thị canvas', () => {
    render(<PianoRoll range={{ low: 21, high: 108 }} currentTime={0} pixelsPerSecond={100} />)
    expect(screen.getByRole('img', { name: 'Piano Roll' })).toBeInTheDocument()
  })
})
