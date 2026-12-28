import * as Tone from 'tone'
import { appConfig } from '../config'
import { midiToNoteName } from '../music/noteUtils'

export type SamplerStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface SamplerState {
  status: SamplerStatus
  error: string | null
}

type Listener = (state: SamplerState) => void

const LOAD_TIMEOUT_MS = 30_000

/**
 * Bộ sample Salamander Grand Piano (Yamaha C5, CC-BY 3.0, Alexander Holm):
 * ghi âm mỗi quãng ba thứ từ A0 tới C8, Tone.Sampler nội suy các nốt còn lại.
 */
export function buildSalamanderUrls(): Record<string, string> {
  const urls: Record<string, string> = { A0: 'A0.mp3' }
  for (let octave = 1; octave <= 7; octave++) {
    urls[`C${octave}`] = `C${octave}.mp3`
    urls[`D#${octave}`] = `Ds${octave}.mp3`
    urls[`F#${octave}`] = `Fs${octave}.mp3`
    urls[`A${octave}`] = `A${octave}.mp3`
  }
  urls.C8 = 'C8.mp3'
  return urls
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(Math.max(value, 0), 1)
}

/**
 * Dịch vụ phát âm thanh Piano thật dựa trên Tone.Sampler.
 * Dùng chung một instance cho bàn phím và trình phát MIDI.
 */
export class PianoSampler {
  private sampler: Tone.Sampler | null = null
  private volumeNode: Tone.Volume | null = null
  private loadPromise: Promise<void> | null = null
  private state: SamplerState = { status: 'idle', error: null }
  private listeners = new Set<Listener>()
  private volume = 0.8
  private readonly baseUrl: string

  constructor(baseUrl: string = appConfig.sampleBaseUrl) {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  }

  getState(): SamplerState {
    return this.state
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private setState(next: SamplerState) {
    this.state = next
    this.listeners.forEach((l) => l(next))
  }

  /** Tải sample (chỉ tải một lần; gọi lại sau lỗi sẽ thử tải lại). */
  load(): Promise<void> {
    if (this.loadPromise) return this.loadPromise
    this.setState({ status: 'loading', error: null })

    this.loadPromise = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => fail(new Error('Hết thời gian chờ tải âm thanh piano')),
        LOAD_TIMEOUT_MS,
      )
      const fail = (err: unknown) => {
        clearTimeout(timer)
        this.disposeNodes()
        this.loadPromise = null
        const message = err instanceof Error ? err.message : String(err)
        this.setState({ status: 'error', error: `Không tải được âm thanh piano: ${message}` })
        reject(err instanceof Error ? err : new Error(message))
      }
      try {
        this.volumeNode = new Tone.Volume(Tone.gainToDb(this.volume)).toDestination()
        this.sampler = new Tone.Sampler({
          urls: buildSalamanderUrls(),
          baseUrl: this.baseUrl,
          release: 1,
          onload: () => {
            clearTimeout(timer)
            this.setState({ status: 'ready', error: null })
            resolve()
          },
          onerror: fail,
        }).connect(this.volumeNode)
      } catch (err) {
        fail(err)
      }
    })
    return this.loadPromise
  }

  isReady(): boolean {
    return this.state.status === 'ready' && this.sampler !== null
  }

  /** AudioContext chỉ được bật sau thao tác của người dùng. */
  async ensureAudioStarted(): Promise<void> {
    if (Tone.getContext().state !== 'running') await Tone.start()
  }

  /** Thời gian hiện tại của AudioContext (giây). */
  now(): number {
    return Tone.now()
  }

  noteOn(midi: number, velocity = 0.8, time?: number): void {
    if (!this.isReady()) return
    this.sampler!.triggerAttack(midiToNoteName(midi), time, clamp01(velocity))
  }

  noteOff(midi: number, time?: number): void {
    if (!this.isReady()) return
    this.sampler!.triggerRelease(midiToNoteName(midi), time)
  }

  /** Phát một nốt với thời lượng xác định (dùng cho phát MIDI). */
  playNote(midi: number, duration: number, time?: number, velocity = 0.8): void {
    if (!this.isReady() || duration <= 0) return
    this.sampler!.triggerAttackRelease(midiToNoteName(midi), duration, time, clamp01(velocity))
  }

  releaseAll(): void {
    this.sampler?.releaseAll()
  }

  /** Âm lượng 0..1. */
  setVolume(value: number): void {
    this.volume = clamp01(value)
    if (this.volumeNode) {
      this.volumeNode.mute = this.volume === 0
      this.volumeNode.volume.value = this.volume === 0 ? -Infinity : Tone.gainToDb(this.volume)
    }
  }

  getVolume(): number {
    return this.volume
  }

  /** Node đầu ra (phục vụ đo mức âm thanh khi kiểm thử/chẩn đoán). */
  getOutputNode(): Tone.Volume | null {
    return this.volumeNode
  }

  private disposeNodes() {
    this.sampler?.dispose()
    this.volumeNode?.dispose()
    this.sampler = null
    this.volumeNode = null
  }
}

export const pianoSampler = new PianoSampler()
