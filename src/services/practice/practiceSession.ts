import type { NoteDetection } from '../analysis/noteRecognizer'
import { compareNote, matchDetection, type MatchResult } from './noteMatcher'
import type { PracticeStep } from './practiceSteps'

/** Hai lần bắt đầu gần nhau hơn mức này (giây) thuộc cùng một lần đánh, ví dụ hợp âm rải nhẹ */
const DUPLICATE_WINDOW = 0.1
/** Đánh lại cùng một nốt phải làm âm to lên ít nhất bấy nhiêu dB; nếu không, đó chỉ là tiếng ngân */
const MIN_RESTRIKE_RISE_DB = 2.5

/** Kết quả của lần đánh gần nhất, để hiển thị cho người dùng. */
export interface PracticeFeedback extends MatchResult {
  /** Tăng dần, để phân biệt hai lần đánh giống hệt nhau */
  id: number
  /** Các nốt cần đánh lúc đó */
  expected: number[]
}

export interface PracticeSnapshot {
  /** Bước hiện tại; bằng `total` khi đã xong cả bài */
  index: number
  step: PracticeStep | null
  total: number
  /** Chỉ số các bước đã đánh đúng */
  completed: ReadonlySet<number>
  /** Số lần đánh sai ở bước hiện tại / cả buổi */
  wrongAtStep: number
  wrongTotal: number
  feedback: PracticeFeedback | null
}

/** Điều khiển tiến độ luyện tập: giữ bước hiện tại và quyết định khi nào hoàn thành. */
export class PracticeSession {
  private snapshot: PracticeSnapshot
  private feedbackId = 0
  /** Lần đánh gần nhất đã được kết luận đúng hoặc sai */
  private lastStrike: { midis: number[]; startTime: number } | null = null
  /** Phím của bước hiện tại đang được giữ trên đàn MIDI */
  private heldTargets = new Set<number>()
  private listeners = new Set<() => void>()

  private readonly steps: readonly PracticeStep[]

  constructor(steps: readonly PracticeStep[]) {
    this.steps = steps
    this.snapshot = {
      index: 0,
      step: steps[0] ?? null,
      total: steps.length,
      completed: new Set(),
      wrongAtStep: 0,
      wrongTotal: 0,
      feedback: null,
    }
  }

  getSnapshot = (): PracticeSnapshot => this.snapshot

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /**
   * Nhận một lần đánh nghe từ microphone. Khi im lặng thì không có lần đánh nào, nên bước
   * hiện tại cứ chờ, không giới hạn thời gian; âm không rõ hoặc không phải piano cũng vậy.
   */
  submitDetection(note: NoteDetection): void {
    const { step } = this.snapshot
    if (!step || this.isRinging(note)) return
    const targets = step.notes.map((n) => n.midi)
    const result = matchDetection(note, targets)
    if (result.verdict === 'correct' || result.verdict === 'wrong') {
      const midis = result.verdict === 'correct' ? targets : result.heard
      this.lastStrike = { midis: note.midi === null ? midis : [...midis, note.midi], startTime: note.startTime }
    }
    this.apply(result)
  }

  /**
   * Nhận một phím vừa nhấn trên đàn MIDI: chính xác tuyệt đối nên không cần kiểm tra độ tin cậy.
   * Hợp âm được xác nhận khi mọi phím của nó cùng được giữ.
   */
  pressKey(midi: number): void {
    const { step } = this.snapshot
    if (!step) return
    const targets = step.notes.map((n) => n.midi)
    if (!targets.includes(midi)) {
      const sameName = targets.find((t) => (t - midi) % 12 === 0)
      this.apply(compareNote(midi, sameName ?? targets[0]))
      return
    }
    this.heldTargets.add(midi)
    const heard = targets.filter((t) => this.heldTargets.has(t))
    const complete = heard.length === targets.length
    this.apply({ verdict: complete ? 'correct' : 'partial', reason: complete ? 'match' : 'missing-notes', heard })
  }

  releaseKey(midi: number): void {
    this.heldTargets.delete(midi)
  }

  /** Tiếng ngân của nốt vừa đánh bị nhận lại lần nữa, không phải một lần đánh mới. */
  private isRinging(note: NoteDetection): boolean {
    const last = this.lastStrike
    // Mốc thời gian quay về 0 khi microphone được bật lại.
    if (!last || note.startTime < last.startTime) return false
    if (note.startTime - last.startTime < DUPLICATE_WINDOW) return true
    const sameNote = note.midi === null || last.midis.includes(note.midi)
    return sameNote && note.riseDb < MIN_RESTRIKE_RISE_DB
  }

  /** Xử lý kết quả so sánh của một lần đánh. */
  apply(result: MatchResult): void {
    const { step, wrongAtStep, wrongTotal } = this.snapshot
    if (!step) return
    this.update({ feedback: { ...result, id: ++this.feedbackId, expected: step.notes.map((n) => n.midi) } })
    if (result.verdict === 'correct') this.complete()
    // Sai: giữ nguyên bước hiện tại, chỉ đếm số lần sai.
    if (result.verdict === 'wrong') this.update({ wrongAtStep: wrongAtStep + 1, wrongTotal: wrongTotal + 1 })
  }

  /** Bước hiện tại đã được xác nhận: đánh dấu rồi mới chuyển sang bước kế tiếp. */
  private complete() {
    const { index, completed } = this.snapshot
    this.update({
      completed: new Set(completed).add(index),
      index: index + 1,
      step: this.steps[index + 1] ?? null,
      wrongAtStep: 0,
    })
  }

  /** Chuyển tới một bước bất kỳ để tập lại (giữ các nốt đã hoàn thành và tổng số lần sai). */
  goTo(index: number): void {
    const target = Math.min(Math.max(Math.trunc(index), 0), Math.max(this.steps.length - 1, 0))
    this.update({ index: target, step: this.steps[target] ?? null, wrongAtStep: 0, feedback: null })
  }

  /** Làm lại từ đầu, xoá kết quả cũ. */
  restart(): void {
    this.update({ completed: new Set(), wrongTotal: 0 })
    this.goTo(0)
  }

  private update(patch: Partial<PracticeSnapshot>) {
    // Sang bước mới phải nhấn phím mới, phím đang giữ từ bước trước không được tính.
    if (patch.index !== undefined) this.heldTargets.clear()
    this.snapshot = { ...this.snapshot, ...patch }
    this.listeners.forEach((l) => l())
  }
}
