import type { LiveAnalysis } from '../hooks/useAudioAnalysis'
import type { SoundSource } from '../services/analysis/sourceClassifier'
import { midiToNoteName } from '../services/music/noteUtils'
import { hzToMidi } from '../services/music/pitchMath'

/** Số đỉnh phổ hiển thị, từ mạnh đến yếu */
const SHOWN_PEAKS = 4

const SOURCE_LABEL: Record<SoundSource, { text: string; className: string }> = {
  piano: { text: 'Đàn piano', className: 'text-green-400' },
  other: { text: 'Không phải piano', className: 'text-amber-400' },
  unclear: { text: 'Chưa rõ', className: '' },
}

/** Tên nốt kèm quãng tám, ví dụ: "C4 · MIDI 60 (+3 cent)" */
function describePitch(hz: number): string {
  const { midi, cents } = hzToMidi(hz)
  const rounded = Math.round(cents)
  return `${midiToNoteName(midi)} · MIDI ${midi} (${rounded > 0 ? '+' : ''}${rounded} cent)`
}

interface AnalysisPanelProps {
  analysis: LiveAnalysis | null
}

/** Kết quả phân tích âm thanh trực tiếp từ microphone. */
export default function AnalysisPanel({ analysis }: AnalysisPanelProps) {
  return (
    <section
      aria-label="Phân tích âm thanh"
      className="flex h-14 shrink-0 flex-col justify-center gap-1 overflow-hidden border-b border-surface-700 bg-surface-900/50 px-4 text-xs whitespace-nowrap tabular-nums text-slate-400"
    >
      {analysis ? <AnalysisDetails analysis={analysis} /> : <span>Đang chờ tín hiệu từ microphone…</span>}
    </section>
  )
}

function AnalysisDetails({ analysis }: { analysis: LiveAnalysis }) {
  const { frame, lastOnset, lastOffset, lastVerdict, lastNote } = analysis
  const source = lastVerdict && SOURCE_LABEL[lastVerdict.source]
  const peaks = frame.peaks.slice(0, SHOWN_PEAKS).map((p) => Math.round(p.hz))

  return (
    <>
      <div className="flex gap-6">
        <span data-testid="analysis-signal" className={`w-20 ${frame.signal ? 'text-green-400' : ''}`}>
          {frame.signal ? 'Có tín hiệu' : 'Im lặng'}
        </span>
        <span className="w-24">Mức {Math.round(frame.levelDb)} dB</span>
        <span className="w-28">Nhiễu nền {Math.round(frame.noiseFloorDb)} dB</span>
        <span data-testid="analysis-pitch" className="w-32 text-slate-200">
          Tần số {frame.pitch ? `${frame.pitch.hz.toFixed(1)} Hz` : '—'}
        </span>
        <span data-testid="analysis-note" className="w-44 text-slate-200">
          Nốt {frame.pitch ? describePitch(frame.pitch.hz) : '—'}
        </span>
        <span data-testid="analysis-peaks">Đỉnh phổ {peaks.length > 0 ? `${peaks.join(' · ')} Hz` : '—'}</span>
      </div>
      <div className="flex gap-6">
        <span data-testid="analysis-source" className="w-72">
          Nguồn âm <span className={source?.className}>{source?.text ?? '—'}</span> (piano {analysis.pianoCount} · khác{' '}
          {analysis.otherCount})
        </span>
        <span data-testid="analysis-stability" className="w-48">
          Vừa nghe{' '}
          {lastNote?.midi != null
            ? `${midiToNoteName(lastNote.midi)}, ổn định ${Math.round(lastNote.stability * 100)}%`
            : '—'}
        </span>
        <span data-testid="analysis-onset">
          {lastOnset
            ? `Đã nghe ${analysis.onsetCount} lần đánh, gần nhất lúc ${lastOnset.time.toFixed(2)} s`
            : 'Chưa nghe thấy nốt nào'}
        </span>
        {lastOffset && (
          <span data-testid="analysis-offset">
            Nốt vừa tắt lúc {lastOffset.time.toFixed(2)} s, ngân {(lastOffset.time - lastOffset.startTime).toFixed(2)} s
          </span>
        )}
      </div>
    </>
  )
}
