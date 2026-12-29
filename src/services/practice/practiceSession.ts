import type { MatchResult } from './noteMatcher'
import type { PracticeStep } from './practiceSteps'

export interface PracticeSnapshot {
  /** Bước hiện tại */
  index: number
  step: PracticeStep | null
  total: number
  /** Chỉ số các bước đã đánh đúng */
  completed: ReadonlySet<number>
}

/** Điều khiển tiến độ luyện tập: giữ bước hiện tại và quyết định khi nào hoàn thành. */
export class PracticeSession {
  private snapshot: PracticeSnapshot
  private listeners = new Set<() => void>()

  constructor(steps: readonly PracticeStep[]) {
    this.snapshot = { index: 0, step: steps[0] ?? null, total: steps.length, completed: new Set() }
  }

  getSnapshot = (): PracticeSnapshot => this.snapshot

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Xử lý kết quả so sánh của một lần đánh. */
  apply(result: MatchResult): void {
    if (!this.snapshot.step) return
    if (result.verdict === 'correct') this.complete()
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
