import type { ReactNode } from 'react'

interface PanelProps {
  label: string
  className?: string
  children?: ReactNode
}

/** Khung khu vực có nhãn truy cập (aria-label) dùng cho các vùng chính của màn hình. */
export default function Panel({ label, className = '', children }: PanelProps) {
  return (
    <section aria-label={label} className={`relative ${className}`}>
      {children}
    </section>
  )
}
