import { FrameAssembler } from './frameAssembler'

const ramp = (from: number, n: number) => Float32Array.from({ length: n }, (_, i) => from + i)

describe('FrameAssembler', () => {
  it('tạo khung chồng lấn đúng kích thước và bước nhảy', () => {
    const fa = new FrameAssembler(8, 4)
    const frames: { start: number; data: number[] }[] = []
    fa.push(ramp(0, 20), (f, start) => frames.push({ start, data: [...f] }))
    expect(frames.map((f) => f.start)).toEqual([0, 4, 8, 12])
    expect(frames[1].data).toEqual([4, 5, 6, 7, 8, 9, 10, 11])
  })

  it('kết quả giống nhau dù dữ liệu đến theo gói nhỏ bất kỳ', () => {
    const whole: number[][] = []
    new FrameAssembler(64, 16).push(ramp(0, 1000), (f) => whole.push([...f]))
    const fa = new FrameAssembler(64, 16)
    const chunked: number[][] = []
    let pos = 0
    for (const size of [1, 7, 128, 3, 500, 361]) {
      fa.push(ramp(pos, size), (f) => chunked.push([...f]))
      pos += size
    }
    expect(chunked).toEqual(whole)
  })

  it('xử lý gói lớn hơn bộ đệm vòng', () => {
    const fa = new FrameAssembler(4096, 512)
    let count = 0
    let lastStart = -1
    let ok = true
    fa.push(ramp(0, 48000), (f, start) => {
      count++
      if (f[0] !== start || f[4095] !== start + 4095) ok = false
      lastStart = start
    })
    expect(ok).toBe(true)
    expect(count).toBe(Math.floor((48000 - 4096) / 512) + 1)
    expect(lastStart).toBe((count - 1) * 512)
  })

  it('kiểm tra tham số', () => {
    expect(() => new FrameAssembler(0, 1)).toThrow()
    expect(() => new FrameAssembler(8, 16)).toThrow()
  })
})
