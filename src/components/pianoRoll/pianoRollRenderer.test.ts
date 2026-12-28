import { gridStep, HIT_LINE_OFFSET, timeToY, visibleTimeRange, type Viewport } from './pianoRollRenderer'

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

  it('bước lưới giãn ra khi thu nhỏ', () => {
    expect(gridStep(100, 0.5)).toBe(0.5)
    expect(gridStep(40, 0.5)).toBe(1)
    expect(gridStep(100)).toBe(1)
  })
})
