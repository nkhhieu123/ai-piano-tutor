import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { computeKeyboardLayout } from '../../services/music/keyboardLayout'
import { maxNoteDuration } from '../../services/music/noteQueries'
import type { KeyRange, NoteEvent } from '../../types'
import { clampZoom, drawPianoRoll } from './pianoRollRenderer'

export interface PianoRollProps {
  /** Danh sách nốt đã sắp xếp theo startTime */
  notes: readonly NoteEvent[]
  range: KeyRange
  /** Thời điểm nằm trên vạch cần chơi (giây) */
  currentTime: number
  /** Độ dài bài (giây), giới hạn phạm vi cuộn */
  duration: number
  pixelsPerSecond: number
  beatSeconds?: number
  beatsPerBar?: number
  /** Cuộn tới thời điểm mới (giây). Không truyền = không cho cuộn. */
  onScrollTime?: (time: number) => void
  onZoomChange?: (pixelsPerSecond: number) => void
}

const ZOOM_FACTOR = 1.25

export default function PianoRoll({
  notes,
  range,
  currentTime,
  duration,
  pixelsPerSecond,
  beatSeconds,
  beatsPerBar,
  onScrollTime,
  onZoomChange,
}: PianoRollProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const layout = useMemo(() => computeKeyboardLayout(range), [range])
  const maxDuration = useMemo(() => maxNoteDuration(notes), [notes])

  // Giá trị mới nhất cho các handler gắn một lần.
  const latest = useRef({ currentTime, duration, pixelsPerSecond, onScrollTime, onZoomChange })
  useLayoutEffect(() => {
    latest.current = { currentTime, duration, pixelsPerSecond, onScrollTime, onZoomChange }
  })

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight })
    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || size.width === 0 || size.height === 0) return
    const dpr = window.devicePixelRatio || 1
    const w = Math.round(size.width * dpr)
    const h = Math.round(size.height * dpr)
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawPianoRoll(ctx, {
      notes,
      layout,
      maxDuration,
      beatSeconds,
      beatsPerBar,
      viewport: { width: size.width, height: size.height, currentTime, pixelsPerSecond },
    })
  }, [notes, layout, maxDuration, beatSeconds, beatsPerBar, size, currentTime, pixelsPerSecond])

  // Wheel: cuộn thời gian; Ctrl/⌘ + wheel: zoom. Cần listener non-passive để chặn cuộn trang.
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const s = latest.current
      if (e.ctrlKey || e.metaKey) {
        if (!s.onZoomChange) return
        e.preventDefault()
        s.onZoomChange(clampZoom(s.pixelsPerSecond * (e.deltaY < 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR)))
        return
      }
      if (!s.onScrollTime || s.duration <= 0) return
      e.preventDefault()
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      // Cuộn lên (deltaY < 0) để xem phần tiếp theo của bài ở phía trên.
      s.onScrollTime(clampTime(s.currentTime - delta / s.pixelsPerSecond, s.duration))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // Kéo chuột để cuộn.
  const drag = useRef<{ pointerId: number; startY: number; startTime: number } | null>(null)
  const canScroll = Boolean(onScrollTime) && duration > 0

  const zoom = (factor: number) => onZoomChange?.(clampZoom(pixelsPerSecond * factor))

  return (
    <div
      ref={containerRef}
      data-testid="piano-roll"
      className={`relative h-full w-full overflow-hidden ${canScroll ? 'cursor-grab active:cursor-grabbing' : ''}`}
      onPointerDown={(e) => {
        if (!canScroll || e.button !== 0) return
        drag.current = { pointerId: e.pointerId, startY: e.clientY, startTime: currentTime }
        e.currentTarget.setPointerCapture?.(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.pointerId !== e.pointerId) return
        onScrollTime!(clampTime(d.startTime + (e.clientY - d.startY) / pixelsPerSecond, duration))
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Piano Roll: ${notes.length} nốt`}
        className="absolute inset-0 h-full w-full"
      />
      {onZoomChange && (
        <div
          className="absolute right-3 top-3 flex items-center gap-1 rounded-md border border-surface-600 bg-surface-900/90 p-1 text-xs text-slate-300 shadow"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label="Thu nhỏ Piano Roll"
            onClick={() => zoom(1 / ZOOM_FACTOR)}
            className="h-6 w-6 rounded hover:bg-surface-700"
          >
            −
          </button>
          <span className="w-12 text-center tabular-nums" aria-label="Mức zoom">
            {Math.round(pixelsPerSecond)}px/s
          </span>
          <button
            type="button"
            aria-label="Phóng to Piano Roll"
            onClick={() => zoom(ZOOM_FACTOR)}
            className="h-6 w-6 rounded hover:bg-surface-700"
          >
            +
          </button>
        </div>
      )}
    </div>
  )
}

function clampTime(time: number, duration: number): number {
  return Math.min(Math.max(time, 0), Math.max(duration, 0))
}
