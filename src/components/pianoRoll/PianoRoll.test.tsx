import { render, screen } from '@testing-library/react'
import { makeNote } from '../../test/fixtures'
import PianoRoll from './PianoRoll'

describe('PianoRoll', () => {
  it('hiển thị canvas', () => {
    render(<PianoRoll notes={[makeNote(60, 0, 1), makeNote(48, 0, 2, 'left')]} range={{ low: 21, high: 108 }} currentTime={0} pixelsPerSecond={100} />)
    expect(screen.getByRole('img', { name: 'Piano Roll: 2 nốt' })).toBeInTheDocument()
  })
})
