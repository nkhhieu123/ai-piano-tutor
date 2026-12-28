import { fireEvent, render, screen } from '@testing-library/react'
import ProgressBar from './ProgressBar'

describe('ProgressBar', () => {
  it('hiển thị thời gian hiện tại và tổng thời lượng', () => {
    render(<ProgressBar currentTime={30} duration={120} />)
    expect(screen.getByText('0:30')).toBeInTheDocument()
    expect(screen.getByText('2:00')).toBeInTheDocument()
    expect(screen.getByTestId('progress-fill')).toHaveStyle({ width: '25%' })
  })

  it('giới hạn tiến độ trong khoảng [0, duration]', () => {
    render(<ProgressBar currentTime={500} duration={100} />)
    expect(screen.getByTestId('progress-fill')).toHaveStyle({ width: '100%' })
  })

  it('không tương tác khi chưa có bài nhạc', () => {
    const onSeek = vi.fn()
    render(<ProgressBar currentTime={0} duration={0} onSeek={onSeek} />)
    const slider = screen.getByRole('slider')
    expect(slider).toHaveAttribute('aria-disabled', 'true')
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(onSeek).not.toHaveBeenCalled()
  })

  it('tua bằng phím mũi tên và click chuột', () => {
    const onSeek = vi.fn()
    render(<ProgressBar currentTime={10} duration={100} onSeek={onSeek} />)
    const slider = screen.getByRole('slider')
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(onSeek).toHaveBeenLastCalledWith(15)
    fireEvent.keyDown(slider, { key: 'Home' })
    expect(onSeek).toHaveBeenLastCalledWith(0)

    slider.getBoundingClientRect = () =>
      ({ left: 0, width: 200, top: 0, height: 8, right: 200, bottom: 8, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    fireEvent.pointerDown(slider, { clientX: 50 })
    expect(onSeek).toHaveBeenLastCalledWith(25)
  })
})
