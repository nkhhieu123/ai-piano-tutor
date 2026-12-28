/* global registerProcessor, sampleRate, currentFrame */
/**
 * AudioWorklet thu nhận tín hiệu thô từ microphone (kênh 0) trên luồng âm thanh.
 * Gom các block 128 mẫu thành gói CHUNK_SIZE mẫu rồi gửi về luồng chính
 * kèm vị trí mẫu (currentFrame) để phát hiện mất dữ liệu.
 */
const CHUNK_SIZE = 1024

class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.buffer = new Float32Array(CHUNK_SIZE)
    this.filled = 0
    this.startFrame = 0
    this.active = true
    this.port.onmessage = (e) => {
      if (e.data === 'stop') this.active = false
    }
  }

  process(inputs) {
    if (!this.active) return false
    const channel = inputs[0] && inputs[0][0]
    // Không có đầu vào (nguồn chưa kết nối): bỏ qua block nhưng giữ processor sống.
    if (!channel) return true
    let offset = 0
    while (offset < channel.length) {
      if (this.filled === 0) this.startFrame = currentFrame + offset
      const n = Math.min(CHUNK_SIZE - this.filled, channel.length - offset)
      this.buffer.set(channel.subarray(offset, offset + n), this.filled)
      this.filled += n
      offset += n
      if (this.filled === CHUNK_SIZE) {
        const out = this.buffer
        this.port.postMessage({ samples: out, startFrame: this.startFrame, sampleRate }, [out.buffer])
        this.buffer = new Float32Array(CHUNK_SIZE)
        this.filled = 0
      }
    }
    return true
  }
}

registerProcessor('piano-capture-processor', CaptureProcessor)
