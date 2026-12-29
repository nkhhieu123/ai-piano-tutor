import { fireEvent, render, screen } from '@testing-library/react'
import MidiStatus from './MidiStatus'

describe('MidiStatus', () => {
  it('hiện tên thiết bị khi đã kết nối', () => {
    render(<MidiStatus status="on" devices={[{ id: '1', name: 'Yamaha P-45' }]} error={null} onConnect={() => {}} />)
    expect(screen.getByTestId('midi-status')).toHaveTextContent('Yamaha P-45')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('bị từ chối thì cho thử lại; không hỗ trợ thì không có nút', () => {
    const onConnect = vi.fn()
    const { rerender } = render(<MidiStatus status="denied" devices={[]} error="từ chối" onConnect={onConnect} />)
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onConnect).toHaveBeenCalled()
    rerender(<MidiStatus status="unsupported" devices={[]} error="không hỗ trợ" onConnect={onConnect} />)
    expect(screen.getByTestId('midi-status')).toHaveTextContent('Trình duyệt không hỗ trợ MIDI')
    expect(screen.queryByRole('button')).toBeNull()
  })
})
