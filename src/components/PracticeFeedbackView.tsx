import { midiToNoteName } from '../services/music/noteUtils'
import type { PracticeSnapshot } from '../services/practice/practiceSession'

interface PracticeFeedbackViewProps {
  snapshot: PracticeSnapshot
}

/** Phản hồi cho lần đánh gần nhất. */
export default function PracticeFeedbackView({ snapshot }: PracticeFeedbackViewProps) {
  const { feedback } = snapshot
  const heard = feedback?.heard.map(midiToNoteName).join(' ') || '—'
  return (
    <div className="flex items-center gap-6">
      <div className="flex items-center gap-3">
        <span className="text-xs uppercase tracking-wide text-slate-500">Vừa đánh</span>
        <span data-testid="practice-heard" className="min-w-12 text-2xl font-semibold text-slate-100">
          {heard}
        </span>
      </div>
    </div>
  )
}
