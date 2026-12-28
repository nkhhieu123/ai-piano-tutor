import { render, screen } from '@testing-library/react'
import type { LiveAnalysis } from '../hooks/useAudioAnalysis'
import AnalysisPanel from './AnalysisPanel'

const analysis: LiveAnalysis = {
  frame: { time: 1, levelDb: -20.4, noiseFloorDb: -61.6, signal: true, onset: null, offset: null },
  onsetCount: 0,
  lastOnset: null,
  lastOffset: null,
}

describe('AnalysisPanel', () => {
  it('chờ dữ liệu khi chưa có khung nào', () => {
    render(<AnalysisPanel analysis={null} />)
    expect(screen.getByText(/Đang chờ tín hiệu/)).toBeInTheDocument()
  })

  it('hiển thị mức tín hiệu và nhiễu nền', () => {
    const { rerender } = render(<AnalysisPanel analysis={analysis} />)
    expect(screen.getByTestId('analysis-signal')).toHaveTextContent('Có tín hiệu')
    expect(screen.getByText('Mức -20 dB')).toBeInTheDocument()
    expect(screen.getByText('Nhiễu nền -62 dB')).toBeInTheDocument()
    rerender(<AnalysisPanel analysis={{ ...analysis, frame: { ...analysis.frame, signal: false } }} />)
    expect(screen.getByTestId('analysis-signal')).toHaveTextContent('Im lặng')
  })

  it('hiển thị lần đánh nốt gần nhất', () => {
    const { rerender } = render(<AnalysisPanel analysis={analysis} />)
    expect(screen.getByTestId('analysis-onset')).toHaveTextContent('Chưa nghe thấy nốt nào')
    rerender(<AnalysisPanel analysis={{ ...analysis, onsetCount: 3, lastOnset: { time: 2.016, strength: 2 } }} />)
    expect(screen.getByTestId('analysis-onset')).toHaveTextContent('Đã nghe 3 lần đánh, gần nhất lúc 2.02 s')
  })

  it('hiển thị thời điểm tắt và độ ngân của nốt vừa kết thúc', () => {
    const { rerender } = render(<AnalysisPanel analysis={analysis} />)
    expect(screen.queryByTestId('analysis-offset')).toBeNull()
    rerender(
      <AnalysisPanel analysis={{ ...analysis, lastOffset: { time: 2.75, startTime: 2, reason: 'released' } }} />,
    )
    expect(screen.getByTestId('analysis-offset')).toHaveTextContent('Nốt vừa tắt lúc 2.75 s, ngân 0.75 s')
  })
})
