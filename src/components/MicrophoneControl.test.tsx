import { render, screen } from '@testing-library/react'
import { levelToPercent } from '../utils/audioLevel'
import MicrophoneControl from './MicrophoneControl'

describe('levelToPercent', () => {
  it('thang dB: -60 dB → 0%, 0 dB → 100%', () => {
    expect(levelToPercent(0)).toBe(0)
    expect(levelToPercent(0.001)).toBeCloseTo(0)
    expect(levelToPercent(1)).toBe(100)
    expect(levelToPercent(0.1)).toBeCloseTo(66.67, 1)
  })
})

describe('MicrophoneControl', () => {
  it('hiển thị trạng thái microphone', () => {
    const { rerender } = render(<MicrophoneControl status="off" deviceLabel={null} rms={0} peak={0} onStart={() => {}} />)
    expect(screen.getByTestId('mic-status')).toHaveTextContent('Mic tắt')
    rerender(<MicrophoneControl status="on" deviceLabel="USB Mic" rms={0.1} peak={0.3} onStart={() => {}} />)
    expect(screen.getByTestId('mic-status')).toHaveTextContent('Mic đang bật')
  })
})
