import { computeKeyboardLayout, FULL_PIANO_RANGE, KEY_RANGE_PRESETS, normalizeRange } from './keyboardLayout'

describe('keyboardLayout', () => {
  it('88 phím gồm 52 phím trắng và 36 phím đen', () => {
    const layout = computeKeyboardLayout(FULL_PIANO_RANGE)
    expect(layout.keys).toHaveLength(88)
    expect(layout.whiteKeyCount).toBe(52)
    expect(layout.keys.filter((k) => k.isBlack)).toHaveLength(36)
  })

  it('phím trắng phủ kín chiều rộng 0..1 không chồng lấn', () => {
    const whites = computeKeyboardLayout(FULL_PIANO_RANGE).keys.filter((k) => !k.isBlack)
    expect(whites[0].x).toBe(0)
    whites.forEach((k, i) => {
      if (i > 0) expect(k.x).toBeCloseTo(whites[i - 1].x + whites[i - 1].width)
    })
    const last = whites[whites.length - 1]
    expect(last.x + last.width).toBeCloseTo(1)
  })

  it('phím đen nằm giữa hai phím trắng kề nhau', () => {
    const layout = computeKeyboardLayout({ low: 60, high: 72 })
    const c = layout.byMidi.get(60)!
    const cs = layout.byMidi.get(61)!
    expect(cs.isBlack).toBe(true)
    expect(cs.x + cs.width / 2).toBeCloseTo(c.x + c.width)
  })

  it('chuẩn hoá khoảng có đầu mút là phím đen hoặc vượt phạm vi', () => {
    expect(normalizeRange({ low: 61, high: 70 })).toEqual({ low: 60, high: 71 })
    expect(normalizeRange({ low: 0, high: 127 })).toEqual(FULL_PIANO_RANGE)
    expect(normalizeRange({ low: 72, high: 60 })).toEqual({ low: 60, high: 72 })
  })

  it('các preset có số phím đúng', () => {
    const counts = KEY_RANGE_PRESETS.map((p) => computeKeyboardLayout(p.range).keys.length)
    expect(counts).toEqual([88, 61, 49, 37, 25])
  })
})
