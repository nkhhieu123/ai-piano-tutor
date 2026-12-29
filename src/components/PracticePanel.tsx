import type { PracticeSnapshot } from '../services/practice/practiceSession'
import type { HandFilter } from '../services/practice/practiceSteps'

interface PracticePanelProps {
  active: boolean
  available: boolean
  hand: HandFilter
  snapshot: PracticeSnapshot
  onStart: () => void
  onStop: () => void
  onHandChange: (hand: HandFilter) => void
}

const HAND_OPTIONS: { value: HandFilter; label: string }[] = [
  { value: 'both', label: 'Cả hai tay' },
  { value: 'right', label: 'Tay phải' },
  { value: 'left', label: 'Tay trái' },
]

export default function PracticePanel({
  active,
  available,
  hand,
  snapshot,
  onStart,
  onStop,
  onHandChange,
}: PracticePanelProps) {
  const { total, completed, step } = snapshot
  return (
    <section
      aria-label="Luyện tập"
      className="flex h-12 shrink-0 items-center gap-4 border-b border-surface-700 bg-surface-900 px-4 text-xs whitespace-nowrap text-slate-300"
    >
      <button
        type="button"
        onClick={active ? onStop : onStart}
        disabled={!available}
        className={`h-8 rounded-md px-3 font-semibold disabled:opacity-40 ${
          active ? 'border border-surface-600 bg-surface-800 hover:border-accent' : 'bg-green-500 text-surface-950 hover:bg-green-400'
        }`}
      >
        {active ? 'Dừng luyện tập' : 'Bắt đầu luyện tập'}
      </button>
      <label className="flex items-center gap-2 text-slate-400">
        Tay
        <select
          aria-label="Tay luyện tập"
          value={hand}
          onChange={(e) => onHandChange(e.target.value as HandFilter)}
          className="h-8 rounded-md border border-surface-600 bg-surface-800 px-2 text-slate-200"
        >
          {HAND_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {active && (
        <span data-testid="practice-progress" className="tabular-nums">
          {step ? `Đã xong ${completed.size}/${total}` : `Hoàn thành ${completed.size}/${total}`}
        </span>
      )}
    </section>
  )
}
