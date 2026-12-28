import type { LiveAnalysis } from '../hooks/useAudioAnalysis'

interface AnalysisPanelProps {
  analysis: LiveAnalysis | null
}

/** Kết quả phân tích âm thanh trực tiếp từ microphone. */
export default function AnalysisPanel({ analysis }: AnalysisPanelProps) {
  const frame = analysis?.frame
  return (
    <section
      aria-label="Phân tích âm thanh"
      className="flex min-h-8 shrink-0 items-center gap-6 border-b border-surface-700 bg-surface-900/50 px-4 py-1.5 text-xs tabular-nums text-slate-400"
    >
      {analysis && frame ? (
        <>
          <span data-testid="analysis-signal" className={`w-24 ${frame.signal ? 'text-green-400' : ''}`}>
            {frame.signal ? 'Có tín hiệu' : 'Im lặng'}
          </span>
          <span className="w-24">Mức {Math.round(frame.levelDb)} dB</span>
          <span className="w-32">Nhiễu nền {Math.round(frame.noiseFloorDb)} dB</span>
          <span data-testid="analysis-onset">
            {analysis.lastOnset
              ? `Đã nghe ${analysis.onsetCount} lần đánh, gần nhất lúc ${analysis.lastOnset.time.toFixed(2)} s`
              : 'Chưa nghe thấy nốt nào'}
          </span>
          {analysis.lastOffset && (
            <span data-testid="analysis-offset">
              Nốt vừa tắt lúc {analysis.lastOffset.time.toFixed(2)} s, ngân{' '}
              {(analysis.lastOffset.time - analysis.lastOffset.startTime).toFixed(2)} s
            </span>
          )}
        </>
      ) : (
        <span>Đang chờ tín hiệu từ microphone…</span>
      )}
    </section>
  )
}
