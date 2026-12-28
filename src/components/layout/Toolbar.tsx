import type { ReactNode } from 'react'

interface ToolbarProps {
  title: string
  subtitle?: string
  /** Khu vực điều khiển ở giữa (play/pause, tốc độ…) */
  children?: ReactNode
  /** Khu vực bên phải (trạng thái, cài đặt…) */
  actions?: ReactNode
}

export default function Toolbar({ title, subtitle, children, actions }: ToolbarProps) {
  return (
    <header
      role="banner"
      className="flex h-14 shrink-0 items-center gap-4 border-b border-surface-700 bg-surface-900 px-4"
    >
      <div className="flex min-w-0 max-w-80 shrink items-center gap-3">
        <div
          aria-hidden
          className="flex h-8 w-8 items-center justify-center rounded-md bg-accent/15 text-lg text-accent"
        >
          ♪
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold text-white">{title}</h1>
          {subtitle && (
            <p className="truncate text-xs text-slate-400" title={subtitle}>
              {subtitle}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-1 shrink-0 items-center justify-center gap-4">{children}</div>
      <div className="flex shrink-0 items-center gap-3">{actions}</div>
    </header>
  )
}
