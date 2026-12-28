/**
 * Ghép các gói mẫu liên tục thành các khung phân tích có kích thước cố định,
 * chồng lấn với bước nhảy (hop) cố định. Mỗi khung kèm vị trí mẫu đầu tiên
 * nên thời gian của khung luôn chính xác, không phụ thuộc thời điểm nhận gói.
 */
export class FrameAssembler {
  private readonly ring: Float32Array
  private readonly frame: Float32Array
  /** Tổng số mẫu đã ghi vào ring */
  private written = 0
  /** Vị trí mẫu bắt đầu của khung kế tiếp */
  private nextFrameStart = 0
  readonly frameSize: number
  readonly hopSize: number

  constructor(frameSize: number, hopSize: number) {
    if (!Number.isInteger(frameSize) || frameSize <= 0) throw new RangeError('frameSize phải là số nguyên dương')
    if (!Number.isInteger(hopSize) || hopSize <= 0 || hopSize > frameSize) {
      throw new RangeError('hopSize phải trong khoảng 1..frameSize')
    }
    this.frameSize = frameSize
    this.hopSize = hopSize
    this.ring = new Float32Array(frameSize + hopSize + 8192)
    this.frame = new Float32Array(frameSize)
  }

  /**
   * Thêm mẫu; gọi `onFrame` cho mỗi khung đầy đủ. Buffer `frame` được tái sử dụng.
   */
  push(samples: Float32Array, onFrame: (frame: Float32Array, startSample: number) => void): void {
    let offset = 0
    while (offset < samples.length) {
      // Ghi tối đa sao cho không đè lên khung đang chờ đọc.
      const capacity = this.ring.length - (this.written - this.nextFrameStart)
      const n = Math.min(samples.length - offset, capacity)
      for (let i = 0; i < n; i++) this.ring[(this.written + i) % this.ring.length] = samples[offset + i]
      this.written += n
      offset += n
      while (this.written - this.nextFrameStart >= this.frameSize) {
        const start = this.nextFrameStart % this.ring.length
        const firstPart = Math.min(this.frameSize, this.ring.length - start)
        this.frame.set(this.ring.subarray(start, start + firstPart), 0)
        if (firstPart < this.frameSize) this.frame.set(this.ring.subarray(0, this.frameSize - firstPart), firstPart)
        onFrame(this.frame, this.nextFrameStart)
        this.nextFrameStart += this.hopSize
      }
    }
  }

  reset(): void {
    this.written = 0
    this.nextFrameStart = 0
  }
}
