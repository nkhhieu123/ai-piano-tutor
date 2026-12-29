import type { NoteDetection } from '../analysis/noteRecognizer'
import { matchDetection, type MatchResult } from './noteMatcher'
import type { PracticeStep } from './practiceSteps'

/** Kết quả của lần đánh gần nhất, để hiển thị cho người dùng. */
export interface PracticeFeedback extends MatchResult {
  /** Tăng dần, để phân biệt hai lần đánh giống hệt nhau */
  id: number
  /** Các nốt cần đánh lúc đó */
  expected: number[]
}

export interface PracticeSnapshot {
  /** Bước hiện tại */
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
  private listeners = new Set<() => void>()

  constructor(steps: readonly PracticeStep[]) {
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
    if (!step) return
    this.apply(
      matchDetection(
        note,
        step.notes.map((n) => n.midi),
      ),
    )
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

  private complete() {
    const { index, completed } = this.snapshot
    this.update({ completed: new Set(completed).add(index) })
  }

  private update(patch: Partial<PracticeSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch }
    this.listeners.forEach((l) => l())
  }
}
