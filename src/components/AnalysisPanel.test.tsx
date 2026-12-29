import { render, screen } from '@testing-library/react'
import type { LiveAnalysis } from '../hooks/useAudioAnalysis'
import AnalysisPanel from './AnalysisPanel'

const analysis: LiveAnalysis = {
  frame: { time: 1, levelDb: -20.4, noiseFloorDb: -61.6, signal: true, onset: null, offset: null, pitch: null, peaks: [], verdict: null, note: null },
  onsetCount: 0,
  lastOnset: null,
  lastOffset: null,
  pianoCount: 0,
  otherCount: 0,
  lastVerdict: null,
  lastNote: null,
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

  it('hiển thị tần số cơ bản và các đỉnh phổ', () => {
    const { rerender } = render(<AnalysisPanel analysis={analysis} />)
    expect(screen.getByTestId('analysis-pitch')).toHaveTextContent('Tần số —')
    expect(screen.getByTestId('analysis-peaks')).toHaveTextContent('Đỉnh phổ —')
    const peaks = [523.2, 261.4, 1311.6, 1048.5, 785].map((hz, i) => ({ hz, amplitude: 0.1 / (i + 1) }))
    rerender(
      <AnalysisPanel
        analysis={{ ...analysis, frame: { ...analysis.frame, pitch: { hz: 261.63, clarity: 0.98 }, peaks } }}
      />,
    )
    expect(screen.getByTestId('analysis-pitch')).toHaveTextContent('Tần số 261.6 Hz')
    expect(screen.getByTestId('analysis-note')).toHaveTextContent('Nốt C4 · MIDI 60 (0 cent)')
    expect(screen.getByTestId('analysis-peaks')).toHaveTextContent('Đỉnh phổ 523 · 261 · 1312 · 1049 Hz')
  })

  it('hiển thị nguồn âm', () => {
    const { rerender } = render(<AnalysisPanel analysis={analysis} />)
    expect(screen.getByTestId('analysis-source')).toHaveTextContent('Nguồn âm — (piano 0 · khác 0)')
    const verdict = { startTime: 1, tonality: 0.99, stability: 0.95 }
    rerender(<AnalysisPanel analysis={{ ...analysis, pianoCount: 1, lastVerdict: { ...verdict, source: 'piano' } }} />)
    expect(screen.getByTestId('analysis-source')).toHaveTextContent('Nguồn âm Đàn piano (piano 1 · khác 0)')
    rerender(<AnalysisPanel analysis={{ ...analysis, otherCount: 2, lastVerdict: { ...verdict, source: 'other' } }} />)
    expect(screen.getByTestId('analysis-source')).toHaveTextContent('Nguồn âm Không phải piano (piano 0 · khác 2)')
  })

  it('hiển thị độ ổn định của nốt vừa nghe', () => {
    const { rerender } = render(<AnalysisPanel analysis={analysis} />)
    expect(screen.getByTestId('analysis-stability')).toHaveTextContent('Vừa nghe —')
    const lastNote = { startTime: 1, midi: 60, cents: 2, stability: 0.9, source: 'piano' as const, levelDb: -20, riseDb: 30, peaks: [], freshPeaks: [] }
    rerender(<AnalysisPanel analysis={{ ...analysis, lastNote }} />)
    expect(screen.getByTestId('analysis-stability')).toHaveTextContent('Vừa nghe C4, ổn định 90%')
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
