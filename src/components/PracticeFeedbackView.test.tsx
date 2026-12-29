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
})
