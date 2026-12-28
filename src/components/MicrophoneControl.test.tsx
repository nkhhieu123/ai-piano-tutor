import { render, screen } from '@testing-library/react'
import MicrophoneControl from './MicrophoneControl'

describe('MicrophoneControl', () => {
  it('hiển thị trạng thái microphone', () => {
    const { rerender } = render(<MicrophoneControl status="off" deviceLabel={null} onStart={() => {}} />)
    expect(screen.getByTestId('mic-status')).toHaveTextContent('Mic tắt')
    rerender(<MicrophoneControl status="on" deviceLabel="USB Mic" onStart={() => {}} />)
    expect(screen.getByTestId('mic-status')).toHaveTextContent('Mic đang bật')
  })
})
