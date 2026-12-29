import type { ReactNode } from 'react'
import type { InputSource } from '../hooks/usePractice'
import type { PracticeSnapshot } from '../services/practice/practiceSession'
import type { HandFilter } from '../services/practice/practiceSteps'

interface PracticePanelProps {
  active: boolean
  available: boolean
  source: InputSource
  hand: HandFilter
  snapshot: PracticeSnapshot
  /** Trạng thái thiết bị nhận nốt */
  inputStatus?: ReactNode
  onStart: () => void
  onStop: () => void
  onSourceChange: (source: InputSource) => void
  onHandChange: (hand: HandFilter) => void
  /** Tiếng báo đúng/sai */
  feedbackSound: boolean
  onFeedbackSoundChange: (on: boolean) => void
  /** Phát tiếng piano khi nhấn phím trên đàn MIDI */
  keySound: boolean
  onKeySoundChange: (on: boolean) => void
  onPrevious: () => void
  onSkip: () => void
  onRestart: () => void
}

const HAND_OPTIONS: { value: HandFilter; label: string }[] = [
  { value: 'both', label: 'Cả hai tay' },
  { value: 'right', label: 'Tay phải' },
  { value: 'left', label: 'Tay trái' },
]

const SOURCE_OPTIONS: { value: InputSource; label: string }[] = [
  { value: 'microphone', label: 'Microphone' },
  { value: 'midi', label: 'Đàn MIDI' },
]

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-slate-400">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-sky-400" />
      {label}
    </label>
  )
}

export default function PracticePanel({
  active,
  available,
  source,
  hand,
  snapshot,
  inputStatus,
  onStart,
  onStop,
  onSourceChange,
  onHandChange,
  feedbackSound,
  onFeedbackSoundChange,
  keySound,
  onKeySoundChange,
  onPrevious,
  onSkip,
  onRestart,
}: PracticePanelProps) {
  const { index, total, completed, step } = snapshot
  const smallButton =
    'h-8 rounded-md border border-surface-600 bg-surface-800 px-2.5 text-slate-200 hover:border-accent disabled:cursor-not-allowed disabled:opacity-40'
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
      <div role="radiogroup" aria-label="Cách nhận nốt" className="flex rounded-md border border-surface-600 bg-surface-800 p-0.5">
        {SOURCE_OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={source === o.value}
            onClick={() => onSourceChange(o.value)}
            className={`h-6 rounded px-2.5 ${source === o.value ? 'bg-accent font-semibold text-surface-950' : 'text-slate-300 hover:text-white'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {inputStatus}
      <Toggle label="Tiếng báo" checked={feedbackSound} onChange={onFeedbackSoundChange} />
      {source === 'midi' && <Toggle label="Tiếng đàn" checked={keySound} onChange={onKeySoundChange} />}
      {active && (
        <>
          <span data-testid="practice-progress" className="tabular-nums">
            {step ? `Đã xong ${completed.size}/${total}` : `Hoàn thành ${completed.size}/${total}`}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" className={smallButton} onClick={onPrevious} disabled={index === 0}>
              Nốt trước
            </button>
            <button type="button" className={smallButton} onClick={onSkip} disabled={index >= total - 1}>
              Bỏ qua
            </button>
            <button type="button" className={smallButton} onClick={onRestart}>
              Làm lại từ đầu
            </button>
          </div>
        </>
      )}
    </section>
  )
}
