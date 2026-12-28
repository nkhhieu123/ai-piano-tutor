import type { KeyboardLayout } from '../../services/music/keyboardLayout'
import { getNotesInWindow } from '../../services/music/noteQueries'
import type { Hand, NoteEvent } from '../../types'

export const MIN_PIXELS_PER_SECOND = 40
export const MAX_PIXELS_PER_SECOND = 640
export const DEFAULT_PIXELS_PER_SECOND = 160
/** Khoảng cách từ vạch thời điểm cần chơi tới đáy Piano Roll (px). */
export const HIT_LINE_OFFSET = 28

export const NOTE_COLORS: Record<Hand, { fill: string; active: string; border: string }> = {
  right: { fill: '#16a34a', active: '#4ade80', border: '#14532d' },
  left: { fill: '#ea8a0c', active: '#fbbf24', border: '#7c2d12' },
  unknown: { fill: '#0284c7', active: '#38bdf8', border: '#0c4a6e' },
}

export interface Viewport {
  width: number
  height: number
  currentTime: number
  pixelsPerSecond: number
}

export interface NoteRect {
  x: number
  y: number
  width: number
  height: number
}

export function clampZoom(pps: number): number {
  return Math.min(Math.max(pps, MIN_PIXELS_PER_SECOND), MAX_PIXELS_PER_SECOND)
}

export function hitLineY(vp: Pick<Viewport, 'height'>): number {
  return Math.max(vp.height - HIT_LINE_OFFSET, 0)
}

/** Toạ độ y (px) của thời điểm `time`; thời gian tương lai nằm phía trên vạch. */
export function timeToY(time: number, vp: Viewport): number {
  return hitLineY(vp) - (time - vp.currentTime) * vp.pixelsPerSecond
}

/** Khoảng thời gian đang hiển thị [from, to]. */
export function visibleTimeRange(vp: Viewport): { from: number; to: number } {
  const below = (vp.height - hitLineY(vp)) / vp.pixelsPerSecond
  const above = hitLineY(vp) / vp.pixelsPerSecond
  return { from: vp.currentTime - below, to: vp.currentTime + above }
}

/** Hình chữ nhật của nốt, thẳng hàng với phím tương ứng; null nếu ngoài dải phím. */
export function noteRect(note: NoteEvent, layout: KeyboardLayout, vp: Viewport): NoteRect | null {
  const key = layout.byMidi.get(note.midi)
  if (!key) return null
  const inset = Math.min(1, key.width * vp.width * 0.08)
  const top = timeToY(note.startTime + note.duration, vp)
  const bottom = timeToY(note.startTime, vp)
  return {
    x: key.x * vp.width + inset,
    y: top,
    width: Math.max(key.width * vp.width - inset * 2, 1),
    height: Math.max(bottom - top, 2),
  }
}

/** Bước lưới thời gian: theo phách nếu biết tempo, ngược lại theo giây; giãn khi zoom nhỏ. */
export function gridStep(pps: number, beatSeconds?: number): number {
  let step = beatSeconds && beatSeconds > 0 ? beatSeconds : 1
  while (step * pps < 28) step *= 2
  return step
}

function roundRect(ctx: CanvasRenderingContext2D, r: NoteRect, radius: number) {
  const rad = Math.min(radius, r.width / 2, r.height / 2)
  ctx.beginPath()
  ctx.moveTo(r.x + rad, r.y)
  ctx.arcTo(r.x + r.width, r.y, r.x + r.width, r.y + r.height, rad)
  ctx.arcTo(r.x + r.width, r.y + r.height, r.x, r.y + r.height, rad)
  ctx.arcTo(r.x, r.y + r.height, r.x, r.y, rad)
  ctx.arcTo(r.x, r.y, r.x + r.width, r.y, rad)
  ctx.closePath()
}

export interface DrawOptions {
  notes: readonly NoteEvent[]
  layout: KeyboardLayout
  viewport: Viewport
  maxDuration: number
  beatSeconds?: number
  /** Số phách mỗi ô nhịp, để kẻ vạch nhịp đậm hơn */
  beatsPerBar?: number
}

/** Vẽ toàn bộ Piano Roll. Trả về số nốt đã vẽ. */
export function drawPianoRoll(ctx: CanvasRenderingContext2D, opts: DrawOptions): number {
  const { notes, layout, viewport: vp, maxDuration, beatSeconds, beatsPerBar = 4 } = opts
  const { width, height } = vp
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = '#0b0d12'
  ctx.fillRect(0, 0, width, height)

  // Làn phím đen tối hơn, vạch ngăn quãng tám tại phím C.
  for (const key of layout.keys) {
    const x = key.x * width
    if (key.isBlack) {
      ctx.fillStyle = '#07080c'
      ctx.fillRect(x, 0, key.width * width, height)
    } else {
      ctx.fillStyle = key.midi % 12 === 0 ? '#2a3142' : '#151923'
      ctx.fillRect(Math.round(x), 0, 1, height)
    }
  }

  // Lưới thời gian.
  const { from, to } = visibleTimeRange(vp)
  const step = gridStep(vp.pixelsPerSecond, beatSeconds)
  const barLength = beatSeconds ? beatSeconds * beatsPerBar : 0
  ctx.font = '10px system-ui, sans-serif'
  ctx.textBaseline = 'bottom'
  for (let t = Math.max(0, Math.floor(from / step) * step); t <= to; t += step) {
    const y = Math.round(timeToY(t, vp))
    const isBar = barLength > 0 && Math.abs(t / barLength - Math.round(t / barLength)) < 1e-6
    const isMajor = isBar || (!beatSeconds && Math.abs(t - Math.round(t)) < 1e-6)
    ctx.fillStyle = isMajor ? '#262c3b' : '#161a24'
    ctx.fillRect(0, y, width, 1)
    if (isMajor) {
      ctx.fillStyle = '#4b5568'
      const label = barLength > 0 ? `${Math.round(t / barLength) + 1}` : `${Math.round(t)}s`
      ctx.fillText(label, 4, y - 2)
    }
  }

  // Thanh nốt.
  const visible = getNotesInWindow(notes, from, to, maxDuration)
  let drawn = 0
  for (const note of visible) {
    const rect = noteRect(note, layout, vp)
    if (!rect) continue
    const active = note.startTime <= vp.currentTime && vp.currentTime < note.startTime + note.duration
    const colors = NOTE_COLORS[note.hand]
    ctx.fillStyle = active ? colors.active : colors.fill
    ctx.globalAlpha = 0.55 + 0.45 * Math.min(Math.max(note.velocity, 0), 1)
    roundRect(ctx, rect, 4)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = colors.border
    ctx.lineWidth = 1
    ctx.stroke()
    if (rect.width >= 14 && rect.height >= 14) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)'
      ctx.textBaseline = 'bottom'
      ctx.textAlign = 'center'
      ctx.fillText(note.name.replace(/\d+$/, ''), rect.x + rect.width / 2, rect.y + rect.height - 2)
      ctx.textAlign = 'start'
    }
    drawn++
  }

  // Vạch ngang đánh dấu thời điểm cần chơi.
  const hy = hitLineY(vp)
  ctx.fillStyle = 'rgba(239, 68, 68, 0.15)'
  ctx.fillRect(0, hy, width, height - hy)
  ctx.fillStyle = '#ef4444'
  ctx.fillRect(0, hy - 1, width, 2)
  return drawn
}
