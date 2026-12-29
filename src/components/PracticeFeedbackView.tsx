import { midiToNoteName } from '../services/music/noteUtils'
import type { MatchReason } from '../services/practice/noteMatcher'
import type { PracticeFeedback, PracticeSnapshot } from '../services/practice/practiceSession'

interface PracticeFeedbackViewProps {
  snapshot: PracticeSnapshot
}

/** Lý do chưa kết luận được, viết cho người đang tập */
const UNCLEAR_TEXT: Partial<Record<MatchReason, string>> = {
  'not-piano': 'Âm này không giống tiếng piano',
  unclear: 'Âm quá ngắn, hãy giữ phím lâu hơn',
  'too-quiet': 'Âm quá nhỏ, hãy đánh mạnh hơn',
  unstable: 'Chưa nghe rõ cao độ, hãy đánh lại',
  'no-pitch': 'Chưa nghe rõ một nốt, hãy đánh lại',
  'off-pitch': 'Cao độ lệch quá nhiều, đàn có thể cần lên dây',
}

interface Status {
  kind: 'waiting' | 'correct' | 'partial' | 'wrong' | 'ignored' | 'finished'
  label: string
  detail: string
}

function describe(feedback: PracticeFeedback | null, finished: boolean): Status {
  if (finished) return { kind: 'finished', label: 'HOÀN THÀNH', detail: 'Đã tới cuối bài' }
  if (!feedback) return { kind: 'waiting', label: 'ĐANG CHỜ', detail: 'Hãy đánh nốt được yêu cầu' }
  const expected = feedback.expected.map(midiToNoteName).join(' ')
  switch (feedback.verdict) {
    case 'correct':
      return { kind: 'correct', label: 'ĐÚNG', detail: expected }
    case 'partial':
      return { kind: 'partial', label: 'CÒN THIẾU', detail: `Cần đủ ${expected}` }
    case 'wrong': {
      const octave = feedback.reason === 'wrong-octave' ? 'Đúng tên nốt nhưng sai quãng tám, ' : ''
      return { kind: 'wrong', label: 'SAI', detail: `${octave}${octave ? 'cần' : 'Cần'} ${expected}` }
    }
    case 'ignored':
      return { kind: 'ignored', label: 'CHƯA RÕ', detail: UNCLEAR_TEXT[feedback.reason] ?? 'Hãy đánh lại' }
  }
}

const STATUS_CLASS: Record<Status['kind'], string> = {
  waiting: 'bg-surface-700 text-slate-300',
  correct: 'bg-green-500 text-surface-950',
  partial: 'bg-amber-400 text-surface-950',
  wrong: 'bg-red-500 text-white',
  ignored: 'bg-surface-700 text-amber-300',
  finished: 'bg-green-500 text-surface-950',
}

/** Phản hồi cho lần đánh gần nhất. */
export default function PracticeFeedbackView({ snapshot }: PracticeFeedbackViewProps) {
  const { feedback } = snapshot
  const status = describe(feedback, snapshot.step === null && snapshot.total > 0)
  const heard = feedback?.heard.map(midiToNoteName).join(' ') || '—'
  return (
    <div className="flex items-center gap-6">
      <div className="flex items-center gap-3">
        <span className="text-xs uppercase tracking-wide text-slate-500">Vừa đánh</span>
        <span data-testid="practice-heard" className="min-w-12 text-2xl font-semibold text-slate-100">
          {heard}
        </span>
      </div>
      <div role="status" data-testid="practice-status" data-status={status.kind} className="flex items-center gap-3">
        <span className={`rounded-md px-3 py-1 text-sm font-bold ${STATUS_CLASS[status.kind]}`}>{status.label}</span>
        <span className="text-xs text-slate-300">{status.detail}</span>
      </div>
      <div data-testid="practice-wrong" className="text-xs text-slate-400 tabular-nums">
        Đánh sai: <strong className={snapshot.wrongAtStep > 0 ? 'text-red-400' : 'text-slate-200'}>{snapshot.wrongAtStep}</strong>{' '}
        ở nốt này · <strong className="text-slate-200">{snapshot.wrongTotal}</strong> cả bài
      </div>
    </div>
  )
}
