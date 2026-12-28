/** FFT phức radix-2 tại chỗ; độ dài phải là luỹ thừa của 2. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1
    const stepRe = Math.cos((-2 * Math.PI) / size)
    const stepIm = Math.sin((-2 * Math.PI) / size)
    for (let start = 0; start < n; start += size) {
      let wr = 1
      let wi = 0
      for (let k = start; k < start + half; k++) {
        const m = k + half
        const tr = re[m] * wr - im[m] * wi
        const ti = re[m] * wi + im[m] * wr
        re[m] = re[k] - tr
        im[m] = im[k] - ti
        re[k] += tr
        im[k] += ti
        const next = wr * stepRe - wi * stepIm
        wi = wr * stepIm + wi * stepRe
        wr = next
      }
    }
  }
}

/** Phổ biên độ với cửa sổ Hann; sin biên độ A cho đỉnh xấp xỉ A. */
export class SpectrumAnalyzer {
  private readonly window: Float64Array
  private readonly re: Float64Array
  private readonly im: Float64Array
  readonly size: number

  constructor(size: number) {
    if (size < 2 || (size & (size - 1)) !== 0) throw new RangeError('Kích thước FFT phải là luỹ thừa của 2')
    this.size = size
    this.re = new Float64Array(size)
    this.im = new Float64Array(size)
    this.window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size))
  }

  /** Tính phổ của `size` mẫu bắt đầu từ `offset`; trả về mảng mới dài size/2. */
  magnitudes(samples: Float32Array, offset = 0): Float32Array {
    for (let i = 0; i < this.size; i++) this.re[i] = samples[offset + i] * this.window[i]
    this.im.fill(0)
    fft(this.re, this.im)
    const out = new Float32Array(this.size / 2)
    for (let i = 0; i < out.length; i++) out[i] = (Math.hypot(this.re[i], this.im[i]) * 4) / this.size
    return out
  }
}
