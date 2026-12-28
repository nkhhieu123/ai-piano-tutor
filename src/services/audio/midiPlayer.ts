import type { NoteEvent } from '../../types'

/** Đầu ra âm thanh mà trình phát cần (PianoSampler đáp ứng interface này). */
export interface NoteOutput {
  /** Thời gian hiện tại của đồng hồ âm thanh (giây) */
  now(): number
  playNote(midi: number, duration: number, time: number, velocity: number): void
  releaseAll(): void
}

export type PlaybackState = 'stopped' | 'playing' | 'ended'

export interface PlayerSnapshot {
  state: PlaybackState
  position: number
  duration: number
}

export interface MidiPlayerOptions {
  /** Lên lịch trước bao nhiêu giây */
  lookahead?: number
  /** Chu kỳ lên lịch (ms) */
  intervalMs?: number
  /** Độ trễ khi bắt đầu để không lỡ nốt đầu tiên (giây) */
  startDelay?: number
}

type Listener = (snapshot: PlayerSnapshot) => void

/** Chỉ số nốt đầu tiên có startTime ≥ time. */
function lowerBound(notes: readonly NoteEvent[], time: number): number {
  let lo = 0
  let hi = notes.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (notes[mid].startTime < time) lo = mid + 1
    else hi = mid
  }
  return lo
}

/**
 * Trình phát MIDI dùng bộ lập lịch "lookahead": định kỳ lên lịch các nốt
 * sắp tới theo đồng hồ AudioContext, nên thời gian phát chính xác kể cả
 * khi luồng chính bận. Vị trí phát được suy ra từ đồng hồ âm thanh.
 */
export class MidiPlayer {
  private notes: readonly NoteEvent[] = []
  private duration = 0
  private state: PlaybackState = 'stopped'
  /** Vị trí (giây) khi không phát */
  private position = 0
  /** Mốc đồng bộ: songAnchor ứng với ctxAnchor */
  private ctxAnchor = 0
  private songAnchor = 0
  private nextIndex = 0
  private timer: ReturnType<typeof setInterval> | null = null
  private listeners = new Set<Listener>()
  private readonly lookahead: number
  private readonly intervalMs: number
  private readonly startDelay: number
  private readonly output: NoteOutput

  constructor(output: NoteOutput, options: MidiPlayerOptions = {}) {
    this.output = output
    this.lookahead = options.lookahead ?? 0.15
    this.intervalMs = options.intervalMs ?? 25
    this.startDelay = options.startDelay ?? 0.05
  }

  /** Nạp bài mới (dừng bài đang phát). */
  load(notes: readonly NoteEvent[], duration: number): void {
    this.halt()
    this.notes = notes
    this.duration = Math.max(0, duration)
    this.position = 0
    this.state = 'stopped'
    this.emit()
  }

  getState(): PlaybackState {
    return this.state
  }

  getDuration(): number {
    return this.duration
  }

  /** Vị trí hiện tại (giây), được giới hạn trong [0, duration]. */
  getCurrentTime(): number {
    if (this.state !== 'playing') return this.position
    const t = this.songAnchor + (this.output.now() - this.ctxAnchor)
    return Math.min(Math.max(t, this.songAnchor), this.duration)
  }

  getSnapshot(): PlayerSnapshot {
    return { state: this.state, position: this.getCurrentTime(), duration: this.duration }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Phát từ vị trí `from` (mặc định: vị trí hiện tại; nếu đã hết bài thì từ đầu). */
  play(from?: number): void {
    if (this.notes.length === 0 || this.duration <= 0) return
    let start = from ?? this.getCurrentTime()
    if (start >= this.duration) start = 0
    this.halt()
    this.startAt(Math.max(0, start))
  }

  /** Dừng và giữ nguyên vị trí. */
  stop(): void {
    if (this.state === 'playing') this.position = this.getCurrentTime()
    this.halt()
    if (this.state !== 'stopped') {
      this.state = 'stopped'
      this.emit()
    }
  }

  /** Di chuyển tới vị trí mới; nếu đang phát thì tiếp tục phát từ đó. */
  seek(time: number): void {
    const target = Math.min(Math.max(time, 0), this.duration)
    if (this.state === 'playing') {
      this.halt()
      this.startAt(target)
      return
    }
    this.position = target
    if (this.state === 'ended') this.state = 'stopped'
    this.emit()
  }

  dispose(): void {
    this.halt()
    this.listeners.clear()
  }

  private startAt(songTime: number) {
    this.songAnchor = songTime
    this.ctxAnchor = this.output.now() + this.startDelay
    this.nextIndex = lowerBound(this.notes, songTime)
    this.state = 'playing'
    this.tick()
    this.timer = setInterval(() => this.tick(), this.intervalMs)
    this.emit()
  }

  private halt() {
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
    if (this.state === 'playing') this.output.releaseAll()
  }

  private tick() {
    const now = this.output.now()
    const horizon = this.songAnchor + (now + this.lookahead - this.ctxAnchor)
    while (this.nextIndex < this.notes.length && this.notes[this.nextIndex].startTime < horizon) {
      const n = this.notes[this.nextIndex++]
      const at = this.ctxAnchor + (n.startTime - this.songAnchor)
      this.output.playNote(n.midi, n.duration, Math.max(at, now), n.velocity)
    }
    if (this.getCurrentTime() >= this.duration) {
      if (this.timer !== null) clearInterval(this.timer)
      this.timer = null
      this.position = this.duration
      this.state = 'ended'
      this.emit()
    }
  }

  private emit() {
    const snapshot = this.getSnapshot()
    this.listeners.forEach((l) => l(snapshot))
  }
}
