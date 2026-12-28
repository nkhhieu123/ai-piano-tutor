import { fireEvent, render, screen } from '@testing-library/react'
import { makeNote } from '../../test/fixtures'
import PianoRoll from './PianoRoll'

const notes = [makeNote(60, 0, 1), makeNote(48, 0, 2, 'left'), makeNote(64, 1, 1)]
const range = { low: 21, high: 108 }

function setup(props: Partial<Parameters<typeof PianoRoll>[0]> = {}) {
  const onScrollTime = vi.fn()
  const onZoomChange = vi.fn()
  render(
    <PianoRoll
      notes={notes}
      range={range}
      currentTime={1}
      duration={10}
      pixelsPerSecond={100}
      onScrollTime={onScrollTime}
      onZoomChange={onZoomChange}
      {...props}
    />,
  )
  return { onScrollTime, onZoomChange, roll: screen.getByTestId('piano-roll') }
}

describe('PianoRoll', () => {
  it('hiển thị canvas với số nốt', () => {
    setup()
    expect(screen.getByRole('img', { name: 'Piano Roll: 3 nốt' })).toBeInTheDocument()
  })

  it('cuộn chuột để di chuyển thời gian (giới hạn trong bài)', () => {
    const { roll, onScrollTime } = setup()
    fireEvent.wheel(roll, { deltaY: -100 })
    expect(onScrollTime).toHaveBeenLastCalledWith(2)
    fireEvent.wheel(roll, { deltaY: 1000 })
    expect(onScrollTime).toHaveBeenLastCalledWith(0)
  })

  it('Ctrl + cuộn chuột để zoom', () => {
    const { roll, onZoomChange, onScrollTime } = setup()
    fireEvent.wheel(roll, { deltaY: -100, ctrlKey: true })
    expect(onZoomChange).toHaveBeenLastCalledWith(125)
    expect(onScrollTime).not.toHaveBeenCalled()
  })

  it('nút zoom +/-', () => {
    const { onZoomChange } = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Phóng to Piano Roll' }))
    expect(onZoomChange).toHaveBeenLastCalledWith(125)
    fireEvent.click(screen.getByRole('button', { name: 'Thu nhỏ Piano Roll' }))
    expect(onZoomChange).toHaveBeenLastCalledWith(80)
  })

  it('kéo chuột để cuộn', () => {
    const { roll, onScrollTime } = setup()
    fireEvent.pointerDown(roll, { button: 0, pointerId: 1, clientY: 100 })
    fireEvent.pointerMove(roll, { pointerId: 1, clientY: 250 })
    expect(onScrollTime).toHaveBeenLastCalledWith(2.5)
  })

  it('không cuộn khi chưa có bài', () => {
    const { roll, onScrollTime } = setup({ duration: 0 })
    fireEvent.wheel(roll, { deltaY: -100 })
    expect(onScrollTime).not.toHaveBeenCalled()
  })
})
