import { computeKeyboardLayout, FULL_PIANO_RANGE } from '../../services/music/keyboardLayout'
import { makeNote } from '../../test/fixtures'
import {
  clampZoom,
  drawPianoRoll,
  gridStep,
  HIT_LINE_OFFSET,
  MAX_PIXELS_PER_SECOND,
  MIN_PIXELS_PER_SECOND,
  NOTE_COLORS,
  noteRect,
  timeToY,
  visibleTimeRange,
  type Viewport,
} from './pianoRollRenderer'

const layout = computeKeyboardLayout(FULL_PIANO_RANGE)
const vp: Viewport = { width: 1040, height: 600, currentTime: 10, pixelsPerSecond: 100 }

describe('pianoRollRenderer', () => {
  it('thời điểm hiện tại nằm trên vạch, tương lai nằm phía trên', () => {
    expect(timeToY(10, vp)).toBe(600 - HIT_LINE_OFFSET)
    expect(timeToY(11, vp)).toBe(600 - HIT_LINE_OFFSET - 100)
    expect(timeToY(9, vp)).toBeGreaterThan(timeToY(10, vp))
  })

  it('khoảng thời gian hiển thị phụ thuộc zoom', () => {
    const r = visibleTimeRange(vp)
    expect(r.to - r.from).toBeCloseTo(6)
    const zoomed = visibleTimeRange({ ...vp, pixelsPerSecond: 200 })
    expect(zoomed.to - zoomed.from).toBeCloseTo(3)
  })

  it('thanh nốt thẳng hàng với phím trên bàn phím', () => {
    const note = makeNote(60, 10, 0.5)
    const rect = noteRect(note, layout, vp)!
    const key = layout.byMidi.get(60)!
    expect(rect.x).toBeGreaterThanOrEqual(key.x * vp.width)
    expect(rect.x + rect.width).toBeLessThanOrEqual((key.x + key.width) * vp.width)
    expect(rect.y + rect.height).toBeCloseTo(timeToY(10, vp))
    expect(rect.height).toBeCloseTo(50)
    // Phím đen hẹp hơn phím trắng.
    expect(noteRect(makeNote(61, 10, 0.5), layout, vp)!.width).toBeLessThan(rect.width)
  })

  it('bỏ qua nốt ngoài dải phím hiển thị', () => {
    const small = computeKeyboardLayout({ low: 48, high: 72 })
    expect(noteRect(makeNote(30, 10, 1), small, vp)).toBeNull()
  })

  it('nốt tay phải màu xanh, tay trái màu cam', () => {
    const fills: string[] = []
    const ctx = new Proxy({}, {
      get: () => () => {},
      set: (_t, prop, value) => {
        if (prop === 'fillStyle') fills.push(value)
        return true
      },
    }) as unknown as CanvasRenderingContext2D
    const notes = [makeNote(48, 11, 1, 'left'), makeNote(60, 11, 1, 'right')]
    drawPianoRoll(ctx, { notes, layout, viewport: vp, maxDuration: 1 })
    expect(fills).toContain(NOTE_COLORS.right.fill)
    expect(fills).toContain(NOTE_COLORS.left.fill)
  })

  it('giới hạn zoom', () => {
    expect(clampZoom(1)).toBe(MIN_PIXELS_PER_SECOND)
    expect(clampZoom(99999)).toBe(MAX_PIXELS_PER_SECOND)
  })

  it('bước lưới giãn ra khi thu nhỏ', () => {
    expect(gridStep(100, 0.5)).toBe(0.5)
    expect(gridStep(40, 0.5)).toBe(1)
    expect(gridStep(100)).toBe(1)
  })

  it('chỉ vẽ nốt trong khung nhìn và vẽ vạch cần chơi', () => {
    const calls: string[] = []
    const ctx = new Proxy(
      {},
      {
        get: (_t, prop) => {
          if (prop === 'fillRect') return (...a: number[]) => calls.push(`fillRect:${a.join(',')}`)
          return () => {}
        },
        set: () => true,
      },
    ) as unknown as CanvasRenderingContext2D
    const notes = [makeNote(60, 0, 1), makeNote(62, 10, 1, 'left'), makeNote(64, 12, 1), makeNote(65, 40, 1)]
    const drawn = drawPianoRoll(ctx, { notes, layout, viewport: vp, maxDuration: 1 })
    expect(drawn).toBe(2)
    expect(calls).toContain(`fillRect:0,${600 - HIT_LINE_OFFSET - 1},1040,2`)
  })
})
