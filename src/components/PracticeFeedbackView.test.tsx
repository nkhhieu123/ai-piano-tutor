import { render, screen } from '@testing-library/react'
import type { PracticeFeedback, PracticeSnapshot } from '../services/practice/practiceSession'
import type { PracticeStep } from '../services/practice/practiceSteps'
import PracticeFeedbackView from './PracticeFeedbackView'

const step: PracticeStep = { index: 0, startTime: 0, notes: [] }
const snapshot = (over: Partial<PracticeSnapshot> = {}): PracticeSnapshot => ({
  index: 0,
  step,
  total: 3,
  completed: new Set(),
  wrongAtStep: 0,
  wrongTotal: 0,
  feedback: null,
  ...over,
})
const feedback = (over: Partial<PracticeFeedback>): PracticeFeedback => ({
  id: 1,
  verdict: 'correct',
  reason: 'match',
  heard: [60],
  expected: [60],
  ...over,
})

describe('PracticeFeedbackView', () => {
  it('hiển thị nốt vừa nhận diện', () => {
    const { rerender } = render(<PracticeFeedbackView snapshot={snapshot()} />)
    expect(screen.getByTestId('practice-heard')).toHaveTextContent('—')
    rerender(<PracticeFeedbackView snapshot={snapshot({ feedback: feedback({ heard: [60, 64] }) })} />)
    expect(screen.getByTestId('practice-heard')).toHaveTextContent('C4 E4')
  })

  it.each([
    ['chờ', snapshot(), 'waiting', 'ĐANG CHỜ'],
    ['đúng', snapshot({ feedback: feedback({}) }), 'correct', 'ĐÚNG'],
    [
      'sai nốt',
      snapshot({ feedback: feedback({ verdict: 'wrong', reason: 'wrong-note', heard: [62] }) }),
      'wrong',
      'SAICần C4',
    ],
    [
      'sai quãng tám',
      snapshot({ feedback: feedback({ verdict: 'wrong', reason: 'wrong-octave', heard: [72] }) }),
      'wrong',
      'sai quãng tám, cần C4',
    ],
    [
      'thiếu nốt hợp âm',
      snapshot({ feedback: feedback({ verdict: 'partial', reason: 'missing-notes', expected: [60, 64] }) }),
      'partial',
      'Cần đủ C4 E4',
    ],
    [
      'chưa rõ',
      snapshot({ feedback: feedback({ verdict: 'ignored', reason: 'too-quiet', heard: [] }) }),
      'ignored',
      'Âm quá nhỏ',
    ],
    ['xong bài', snapshot({ index: 3, step: null, feedback: feedback({}) }), 'finished', 'HOÀN THÀNH'],
  ])('trạng thái %s', (_, snap, kind, text) => {
    render(<PracticeFeedbackView snapshot={snap} />)
    expect(screen.getByTestId('practice-status')).toHaveAttribute('data-status', kind)
    expect(screen.getByTestId('practice-status')).toHaveTextContent(text)
  })

  it('hiển thị số lần đánh sai', () => {
    render(<PracticeFeedbackView snapshot={snapshot({ wrongAtStep: 2, wrongTotal: 5 })} />)
    expect(screen.getByTestId('practice-wrong')).toHaveTextContent('Đánh sai: 2 ở nốt này · 5 cả bài')
  })
})
