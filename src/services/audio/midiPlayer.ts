import type { NoteEvent } from '../../types'

/** Đầu ra âm thanh mà trình phát cần (PianoSampler.playbackOutput đáp ứng interface này). */
export interface NoteOutput {
  /** Thời gian hiện tại của đồng hồ âm thanh (giây) */
  now(): number
  noteOn(midi: number, time: number, velocity: number): void
  noteOff(midi: number, time: number): void
  /** Dừng ngay mọi nốt đang vang hoặc đã lên lịch */
  stopAll(): void
}

export type PlaybackState = 'idle' | 'playing' | 'paused' | 'ended'

export interface PlayerSnapshot {
  state: PlaybackState
  position: number
  duration: number
  rate: number
}

export interface MidiPlayerOptions {
  /** Lên lịch trước bao nhiêu giây (thời gian thực) */
  lookahead?: number
  /** Chu kỳ lên lịch (ms) */
  intervalMs?: number
  /** Độ trễ khi bắt đầu để không lỡ nốt đầu tiên (giây) */
  startDelay?: number
}

export const MIN_RATE = 0.25
export const MAX_RATE = 2

interface ScheduledEvent {
  time: number
  type: 'on' | 'off'
  note: NoteEvent
}

type Listener = (snapshot: PlayerSnapshot) => void

/** Danh sách sự kiện note-on/off theo thời gian; note-off đứng trước note-on khi trùng thời điểm. */
export function buildEvents(notes: readonly NoteEvent[]): ScheduledEvent[] {
  const events: ScheduledEvent[] = []
  for (const note of notes) {
    events.push({ time: note.startTime, type: 'on', note })
    events.push({ time: note.startTime + note.duration, type: 'off', note })
  }
  return events.sort((a, b) => a.time - b.time || (a.type === b.type ? 0 : a.type === 'off' ? -1 : 1))
}

function firstEventAtOrAfter(events: readonly ScheduledEvent[], time: number): number {
  let lo = 0
  let hi = events.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (events[mid].time < time) lo = mid + 1
    else hi = mid
  }
  return lo
}

function clampRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1
  return Math.min(Math.max(rate, MIN_RATE), MAX_RATE)
}

/**
 * Trình phát MIDI dùng bộ lập lịch "lookahead": định kỳ lên lịch các sự kiện
 * sắp tới theo đồng hồ AudioContext, nên thời gian phát chính xác kể cả khi
 * luồng chính bận. Vị trí phát được suy ra từ đồng hồ âm thanh:
 *
 *   songTime = songAnchor + (ctxNow − ctxAnchor) × rate
 */
export class MidiPlayer {
  private events: ScheduledEvent[] = []
  private noteCount = 0
  private duration = 0
  private state: PlaybackState = 'idle'
  /** Vị trí (giây trong bài) khi không phát */
  private position = 0
  private rate = 1
  private ctxAnchor = 0
  private songAnchor = 0
  /** Vị trí bắt đầu của lượt phát hiện tại: bỏ qua note-off của nốt bắt đầu trước đó */
  private sessionStart = 0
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

  /** Nạp bài mới (dừng bài đang phát, về đầu bài). */
  load(notes: readonly NoteEvent[], duration: number): void {
    this.halt()
    this.events = buildEvents(notes)
    this.noteCount = notes.length
    this.duration = Math.max(0, duration)
    this.position = 0
    this.state = 'idle'
    this.emit()
  }

  getState(): PlaybackState {
    return this.state
  }

  getDuration(): number {
    return this.duration
  }

  getRate(): number {
    return this.rate
  }

  /** Vị trí hiện tại (giây trong bài), giới hạn trong [0, duration]. */
  getCurrentTime(): number {
    if (this.state !== 'playing') return this.position
    const t = this.songAnchor + (this.output.now() - this.ctxAnchor) * this.rate
    return Math.min(Math.max(t, this.songAnchor), this.duration)
  }

  getSnapshot(): PlayerSnapshot {
    return { state: this.state, position: this.getCurrentTime(), duration: this.duration, rate: this.rate }
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Phát từ vị trí hiện tại; nếu đã hết bài thì phát lại từ đầu. */
  play(): void {
    if (!this.canPlay() || this.state === 'playing') return
    const from = this.state === 'ended' || this.position >= this.duration ? 0 : this.position
    this.startAt(from)
  }

  /** Tạm dừng, giữ nguyên vị trí. */
  pause(): void {
    if (this.state !== 'playing') return
    this.position = this.getCurrentTime()
    this.halt()
    this.state = 'paused'
    this.emit()
  }

  /** Tiếp tục từ vị trí đã tạm dừng. */
  resume(): void {
    if (this.state !== 'paused' || !this.canPlay()) return
    this.startAt(this.position)
  }

  /** Phát lại từ đầu bài. */
  restart(): void {
    if (!this.canPlay()) return
    this.halt()
    this.startAt(0)
  }

  /** Dừng hẳn và về đầu bài. */
  stop(): void {
    this.halt()
    this.position = 0
    this.state = 'idle'
    this.emit()
  }

  /** Di chuyển tới vị trí mới; nếu đang phát thì tiếp tục phát từ đó. */
  seek(time: number): void {
    const target = Math.min(Math.max(Number.isFinite(time) ? time : 0, 0), this.duration)
    if (this.state === 'playing') {
      this.halt()
      this.startAt(target)
      return
    }
    this.position = target
    if (this.state === 'ended') this.state = target >= this.duration ? 'ended' : 'paused'
    this.emit()
  }

  /** Đổi tốc độ phát (0.25×–2×), giữ nguyên vị trí hiện tại. */
  setRate(rate: number): void {
    const next = clampRate(rate)
    if (next === this.rate) return
    if (this.state === 'playing') {
      // Đặt lại mốc đồng bộ tại thời điểm hiện tại (trừ khi vẫn đang trong độ trễ khởi động).
      const now = this.output.now()
      if (now > this.ctxAnchor) {
        this.songAnchor = this.getCurrentTime()
        this.ctxAnchor = now
      }
    }
    this.rate = next
    this.emit()
  }

  dispose(): void {
    this.halt()
    this.listeners.clear()
  }

  private canPlay(): boolean {
    return this.noteCount > 0 && this.duration > 0
  }

  private startAt(songTime: number) {
    const start = Math.min(Math.max(songTime, 0), this.duration)
    this.songAnchor = start
    this.sessionStart = start
    this.ctxAnchor = this.output.now() + this.startDelay
    this.nextIndex = firstEventAtOrAfter(this.events, start)
    this.state = 'playing'
    this.emit()
    this.tick()
    if (this.state === 'playing') this.timer = setInterval(() => this.tick(), this.intervalMs)
  }

  private halt() {
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
    if (this.state === 'playing') this.output.stopAll()
  }

  private toCtxTime(songTime: number): number {
    return this.ctxAnchor + (songTime - this.songAnchor) / this.rate
  }

  private tick() {
    const now = this.output.now()
    const horizon = this.songAnchor + (now + this.lookahead - this.ctxAnchor) * this.rate
    while (this.nextIndex < this.events.length && this.events[this.nextIndex].time < horizon) {
      const ev = this.events[this.nextIndex++]
      const at = Math.max(this.toCtxTime(ev.time), now)
      if (ev.type === 'on') {
        this.output.noteOn(ev.note.midi, at, ev.note.velocity)
      } else if (ev.note.startTime >= this.sessionStart) {
        this.output.noteOff(ev.note.midi, at)
      }
    }
    if (this.getCurrentTime() >= this.duration) {
      // Kết thúc bài: các nốt cuối đã có note-off nên tự tắt tự nhiên.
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
