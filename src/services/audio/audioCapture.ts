import captureProcessorUrl from './worklets/capture-processor.js?url'

/** Một gói mẫu liên tục thu được từ microphone. */
export interface AudioChunk {
  samples: Float32Array
  /** Vị trí mẫu đầu tiên tính từ khi bắt đầu thu */
  startSample: number
  sampleRate: number
}

export type CaptureMode = 'worklet' | 'script-processor'

export interface CaptureStats {
  mode: CaptureMode
  sampleRate: number
  /** Tổng số mẫu đã nhận */
  samplesCaptured: number
  chunks: number
  /** Số lần phát hiện mất mẫu (khoảng trống giữa hai gói) */
  gaps: number
  /** Tổng số mẫu bị mất */
  droppedSamples: number
}

type ChunkListener = (chunk: AudioChunk) => void

const SCRIPT_PROCESSOR_SIZE = 1024

/**
 * Thu nhận tín hiệu thô, liên tục từ một AudioNode nguồn.
 * Ưu tiên AudioWorklet (chạy trên luồng âm thanh, không bị gián đoạn khi
 * luồng chính bận hoặc tab bị ẩn); dự phòng ScriptProcessorNode.
 * Đầu ra nối vào GainNode gain = 0 để node luôn được xử lý mà không phát ra loa.
 */
export class AudioCapture {
  private node: AudioWorkletNode | ScriptProcessorNode | null = null
  private sink: GainNode | null = null
  private firstFrame: number | null = null
  private nextExpected = 0
  private stats: CaptureStats
  private readonly listener: ChunkListener
  private readonly context: BaseAudioContext

  private constructor(context: BaseAudioContext, mode: CaptureMode, listener: ChunkListener) {
    this.context = context
    this.listener = listener
    this.stats = { mode, sampleRate: context.sampleRate, samplesCaptured: 0, chunks: 0, gaps: 0, droppedSamples: 0 }
  }

  static async create(context: AudioContext, source: AudioNode, listener: ChunkListener): Promise<AudioCapture> {
    const useWorklet = typeof AudioWorkletNode !== 'undefined' && !!context.audioWorklet
    const capture = new AudioCapture(context, useWorklet ? 'worklet' : 'script-processor', listener)
    const sink = context.createGain()
    sink.gain.value = 0
    sink.connect(context.destination)
    capture.sink = sink

    if (useWorklet) {
      await context.audioWorklet.addModule(captureProcessorUrl)
      const node = new AudioWorkletNode(context, 'piano-capture-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        channelCount: 1,
        channelCountMode: 'explicit',
      })
      node.port.onmessage = (e: MessageEvent<{ samples: Float32Array; startFrame: number }>) =>
        capture.receive(e.data.samples, e.data.startFrame)
      capture.node = node
    } else {
      const node = context.createScriptProcessor(SCRIPT_PROCESSOR_SIZE, 1, 1)
      node.onaudioprocess = (e) =>
        capture.receive(new Float32Array(e.inputBuffer.getChannelData(0)), Math.round(e.playbackTime * context.sampleRate))
      capture.node = node
    }
    source.connect(capture.node)
    capture.node.connect(sink)
    return capture
  }

  getStats(): CaptureStats {
    return { ...this.stats }
  }

  /** Nhận một gói từ luồng âm thanh; tính vị trí tương đối và phát hiện mất mẫu. */
  receive(samples: Float32Array, frame: number): void {
    if (this.firstFrame === null) {
      this.firstFrame = frame
      this.nextExpected = frame
    }
    const gap = frame - this.nextExpected
    if (gap > 0) {
      this.stats.gaps++
      this.stats.droppedSamples += gap
    }
    this.nextExpected = frame + samples.length
    this.stats.samplesCaptured += samples.length
    this.stats.chunks++
    this.listener({ samples, startSample: frame - this.firstFrame, sampleRate: this.context.sampleRate })
  }

  dispose(): void {
    const node = this.node
    if (node) {
      if ('port' in node) {
        node.port.postMessage('stop')
        node.port.onmessage = null
      } else {
        node.onaudioprocess = null
      }
      try {
        node.disconnect()
      } catch {
        /* đã ngắt */
      }
    }
    try {
      this.sink?.disconnect()
    } catch {
      /* đã ngắt */
    }
    this.node = null
    this.sink = null
  }
}
