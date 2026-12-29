import * as Tone from 'tone'
import { appConfig } from '../config'
import { midiToNoteName } from '../music/noteUtils'
import type { NoteOutput } from './midiPlayer'

export type SamplerStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface SamplerState {
  status: SamplerStatus
  error: string | null
}

type Listener = (state: SamplerState) => void

const LOAD_TIMEOUT_MS = 30_000
/** Thời gian nhả phím khi người dùng chơi trên bàn phím (giây). */
const LIVE_RELEASE = 1
/** Thời gian nhả phím khi phát MIDI và khi tạm dừng (giây), gần với giảm âm (damper) của đàn thật. */
const PLAYBACK_RELEASE = 0.35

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
 *
 * Sample chỉ tải một lần; hai sampler dùng chung bộ đệm:
 * - `live`: phím người dùng bấm trên bàn phím.
 * - `playback`: nốt do trình phát MIDI lên lịch (có thể dừng tức thì khi tạm dừng),
 *   tách riêng để note-off của bài nhạc không cắt phím người dùng đang giữ.
 */
export class PianoSampler {
  private buffers: Tone.ToneAudioBuffers | null = null
  private live: Tone.Sampler | null = null
  private playback: Tone.Sampler | null = null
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
    const urls = buildSalamanderUrls()

    this.loadPromise = new Promise<void>((resolve, reject) => {
      let settled = false
      const timer = setTimeout(() => fail(new Error('Hết thời gian chờ tải âm thanh piano')), LOAD_TIMEOUT_MS)
      const fail = (err: unknown) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        this.disposeNodes()
        this.loadPromise = null
        const message = err instanceof Error ? err.message : String(err)
        this.setState({ status: 'error', error: `Không tải được âm thanh piano: ${message}` })
        reject(err instanceof Error ? err : new Error(message))
      }
      const onLoaded = () => {
        if (settled) return
        try {
          const buffers = this.buffers!
          const samples = Object.fromEntries(Object.keys(urls).map((note) => [note, buffers.get(note)]))
          this.volumeNode = new Tone.Volume(Tone.gainToDb(this.volume)).toDestination()
          this.live = new Tone.Sampler({ urls: samples, release: LIVE_RELEASE }).connect(this.volumeNode)
          this.playback = new Tone.Sampler({ urls: samples, release: PLAYBACK_RELEASE }).connect(this.volumeNode)
          this.applyVolume()
        } catch (err) {
          fail(err)
          return
        }
        settled = true
        clearTimeout(timer)
        this.setState({ status: 'ready', error: null })
        resolve()
      }
      try {
        this.buffers = new Tone.ToneAudioBuffers({ urls, baseUrl: this.baseUrl, onload: onLoaded, onerror: fail })
      } catch (err) {
        fail(err)
      }
    })
    return this.loadPromise
  }

  isReady(): boolean {
    return this.state.status === 'ready' && this.live !== null && this.playback !== null
  }

  /** AudioContext chỉ được bật sau thao tác của người dùng. */
  async ensureAudioStarted(): Promise<void> {
    if (Tone.getContext().state !== 'running') await Tone.start()
  }

  /** Thời gian hiện tại của AudioContext (giây). */
  now(): number {
    return Tone.now()
  }

  // ---- Bàn phím (người dùng) ----

  noteOn(midi: number, velocity = 0.8, time?: number): void {
    if (!this.isReady()) return
    this.live!.triggerAttack(midiToNoteName(midi), time, clamp01(velocity))
  }

  noteOff(midi: number, time?: number): void {
    if (!this.isReady()) return
    this.live!.triggerRelease(midiToNoteName(midi), time)
  }

  // ---- Phát MIDI ----

  /** Đầu ra cho MidiPlayer. */
  readonly playbackOutput: NoteOutput = {
    now: () => this.now(),
    noteOn: (midi, time, velocity) => {
      if (this.isReady()) this.playback!.triggerAttack(midiToNoteName(midi), time, clamp01(velocity))
    },
    noteOff: (midi, time) => {
      if (this.isReady()) this.playback!.triggerRelease(midiToNoteName(midi), time)
    },
    stopAll: () => {
      // Dừng cả các nốt đã lên lịch nhưng chưa vang.
      this.playback?.releaseAll(this.now())
    },
  }

  /** Phát một đoạn âm ngắn (âm phản hồi), theo cùng âm lượng với tiếng đàn. */
  playSamples(createSamples: (sampleRate: number) => Float32Array<ArrayBuffer>): void {
    if (!this.volumeNode) return
    const context = Tone.getContext()
    const samples = createSamples(context.sampleRate)
    const buffer = context.createBuffer(1, samples.length, context.sampleRate)
    buffer.copyToChannel(samples, 0)
    const source = new Tone.ToneBufferSource(new Tone.ToneAudioBuffer(buffer)).connect(this.volumeNode)
    source.onended = () => source.dispose()
    source.start()
  }

  /** Âm lượng 0..1 (áp dụng cho cả bàn phím và phát MIDI). */
  setVolume(value: number): void {
    this.volume = clamp01(value)
    this.applyVolume()
  }

  getVolume(): number {
    return this.volume
  }

  /** Node đầu ra (phục vụ đo mức âm thanh khi kiểm thử/chẩn đoán). */
  getOutputNode(): Tone.Volume | null {
    return this.volumeNode
  }

  private applyVolume() {
    if (!this.volumeNode) return
    this.volumeNode.mute = this.volume === 0
    if (this.volume > 0) this.volumeNode.volume.value = Tone.gainToDb(this.volume)
  }

  private disposeNodes() {
    this.live?.dispose()
    this.playback?.dispose()
    this.volumeNode?.dispose()
    this.buffers?.dispose()
    this.live = null
    this.playback = null
    this.volumeNode = null
    this.buffers = null
  }
}

export const pianoSampler = new PianoSampler()
