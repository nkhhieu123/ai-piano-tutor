import { computeKeyboardLayout, FULL_PIANO_RANGE } from '../../services/music/keyboardLayout'
import { makeNote } from '../../test/fixtures'
import { drawPianoRoll, gridStep, HIT_LINE_OFFSET, NOTE_COLORS, timeToY, visibleTimeRange, type Viewport } from './pianoRollRenderer'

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
    drawPianoRoll(ctx, { notes, layout, viewport: vp })
    expect(fills).toContain(NOTE_COLORS.right.fill)
    expect(fills).toContain(NOTE_COLORS.left.fill)
  })

  it('bước lưới giãn ra khi thu nhỏ', () => {
    expect(gridStep(100, 0.5)).toBe(0.5)
    expect(gridStep(40, 0.5)).toBe(1)
    expect(gridStep(100)).toBe(1)
  })
})
