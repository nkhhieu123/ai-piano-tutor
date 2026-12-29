import type { ReactNode } from 'react'

export interface NoteInfoItem {
  /** Tên nốt, ví dụ "C4" */
  name: string
  hand: 'left' | 'right' | 'unknown'
}

interface NoteInfoPanelProps {
  /** Các nốt cần đánh tại thời điểm hiện tại */
  current: NoteInfoItem[]
  /** Các nốt sắp tới */
  upcoming: NoteInfoItem[]
  /** Phóng to nốt cần đánh (khi luyện tập) để nhìn rõ từ xa */
  emphasized?: boolean
  children?: ReactNode
}

const HAND_LABEL: Record<NoteInfoItem['hand'], string> = {
  right: 'Tay phải',
  left: 'Tay trái',
  unknown: 'Nốt',
}

const HAND_CLASS: Record<NoteInfoItem['hand'], string> = {
  right: 'bg-note-right/15 text-note-right ring-note-right/40',
  left: 'bg-note-left/15 text-note-left ring-note-left/40',
  unknown: 'bg-slate-500/15 text-slate-300 ring-slate-500/40',
}

function NoteChips({ items, large = false }: { items: NoteInfoItem[]; large?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item, i) => (
        <li
          key={`${item.name}-${item.hand}-${i}`}
          title={HAND_LABEL[item.hand]}
          className={`rounded font-semibold ring-1 ${large ? 'px-3 py-1 text-2xl' : 'px-2 py-0.5 text-xs'} ${HAND_CLASS[item.hand]}`}
        >
          {item.name}
        </li>
      ))}
    </ul>
  )
}

export default function NoteInfoPanel({ current, upcoming, emphasized = false, children }: NoteInfoPanelProps) {
  return (
    <section
      aria-label="Thông tin nốt cần đánh"
      className={`flex shrink-0 items-center gap-6 border-b border-surface-700 bg-surface-900/70 px-4 py-2 text-sm ${emphasized ? 'min-h-16' : 'min-h-12'}`}
    >
      <div className="flex items-center gap-3">
        <span className="text-xs uppercase tracking-wide text-slate-500">Cần đánh</span>
        {current.length > 0 ? (
          <NoteChips items={current} large={emphasized} />
        ) : (
          <span className="text-slate-500">—</span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <span className="text-xs uppercase tracking-wide text-slate-500">Tiếp theo</span>
        {upcoming.length > 0 ? (
          <NoteChips items={upcoming} />
        ) : (
          <span className="text-slate-500">—</span>
        )}
      </div>
      {children}
      <div className="ml-auto flex items-center gap-3 text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-note-right" /> Tay phải
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-note-left" /> Tay trái
        </span>
      </div>
    </section>
  )
}
