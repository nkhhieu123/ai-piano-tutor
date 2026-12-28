import type { KeyboardLayout } from '../../services/music/keyboardLayout'

export const DEFAULT_PIXELS_PER_SECOND = 160
/** Khoảng cách từ vạch thời điểm cần chơi tới đáy Piano Roll (px). */
export const HIT_LINE_OFFSET = 28

export interface Viewport {
  width: number
  height: number
  currentTime: number
  pixelsPerSecond: number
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

/** Bước lưới thời gian: theo phách nếu biết tempo, ngược lại theo giây; giãn khi zoom nhỏ. */
export function gridStep(pps: number, beatSeconds?: number): number {
  let step = beatSeconds && beatSeconds > 0 ? beatSeconds : 1
  while (step * pps < 28) step *= 2
  return step
}

export interface DrawOptions {
  layout: KeyboardLayout
  viewport: Viewport
  beatSeconds?: number
  /** Số phách mỗi ô nhịp, để kẻ vạch nhịp đậm hơn */
  beatsPerBar?: number
}

/** Vẽ lưới thời gian và cao độ của Piano Roll. */
export function drawPianoRoll(ctx: CanvasRenderingContext2D, opts: DrawOptions): void {
  const { layout, viewport: vp, beatSeconds, beatsPerBar = 4 } = opts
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
}
