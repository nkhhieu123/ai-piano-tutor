import { render, screen } from '@testing-library/react'
import AnalysisPanel from './AnalysisPanel'

const frame = { time: 1, levelDb: -20.4, noiseFloorDb: -61.6, signal: true }

describe('AnalysisPanel', () => {
  it('chờ dữ liệu khi chưa có khung nào', () => {
    render(<AnalysisPanel frame={null} />)
    expect(screen.getByText(/Đang chờ tín hiệu/)).toBeInTheDocument()
  })

  it('hiển thị mức tín hiệu và nhiễu nền', () => {
    const { rerender } = render(<AnalysisPanel frame={frame} />)
    expect(screen.getByTestId('analysis-signal')).toHaveTextContent('Có tín hiệu')
    expect(screen.getByText('Mức -20 dB')).toBeInTheDocument()
    expect(screen.getByText('Nhiễu nền -62 dB')).toBeInTheDocument()
    rerender(<AnalysisPanel frame={{ ...frame, signal: false }} />)
    expect(screen.getByTestId('analysis-signal')).toHaveTextContent('Im lặng')
  })
})
