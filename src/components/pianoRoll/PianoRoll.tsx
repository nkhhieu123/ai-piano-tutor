import { useEffect, useMemo, useRef, useState } from 'react'
import { computeKeyboardLayout } from '../../services/music/keyboardLayout'
import { maxNoteDuration } from '../../services/music/noteQueries'
import type { KeyRange, NoteEvent } from '../../types'
import { drawPianoRoll } from './pianoRollRenderer'

export interface PianoRollProps {
  notes: readonly NoteEvent[]
  range: KeyRange
  /** Thời điểm nằm tại vị trí cần chơi (giây) */
  currentTime: number
  pixelsPerSecond: number
  beatSeconds?: number
  beatsPerBar?: number
}

export default function PianoRoll({
  notes,
  range,
  currentTime,
  pixelsPerSecond,
  beatSeconds,
  beatsPerBar,
}: PianoRollProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const layout = useMemo(() => computeKeyboardLayout(range), [range])
  const maxDuration = useMemo(() => maxNoteDuration(notes), [notes])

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

  return (
    <div ref={containerRef} data-testid="piano-roll" className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Piano Roll: ${notes.length} nốt`}
        className="absolute inset-0 h-full w-full"
      />
    </div>
  )
}
