import type { AnalysisFrame } from '../services/analysis/audioAnalyzer'

interface AnalysisPanelProps {
  frame: AnalysisFrame | null
}

/** Kết quả phân tích âm thanh trực tiếp từ microphone. */
export default function AnalysisPanel({ frame }: AnalysisPanelProps) {
  return (
    <section
      aria-label="Phân tích âm thanh"
      className="flex min-h-8 shrink-0 items-center gap-6 border-b border-surface-700 bg-surface-900/50 px-4 py-1.5 text-xs tabular-nums text-slate-400"
    >
      {frame ? (
        <>
          <span data-testid="analysis-signal" className={`w-24 ${frame.signal ? 'text-green-400' : ''}`}>
            {frame.signal ? 'Có tín hiệu' : 'Im lặng'}
          </span>
          <span className="w-24">Mức {Math.round(frame.levelDb)} dB</span>
          <span className="w-32">Nhiễu nền {Math.round(frame.noiseFloorDb)} dB</span>
        </>
      ) : (
        <span>Đang chờ tín hiệu từ microphone…</span>
      )}
    </section>
  )
}
