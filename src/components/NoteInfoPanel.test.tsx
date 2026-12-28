import { render, screen, within } from '@testing-library/react'
import NoteInfoPanel from './NoteInfoPanel'

describe('NoteInfoPanel', () => {
  it('hiển thị nốt cần đánh và nốt tiếp theo', () => {
    render(
      <NoteInfoPanel
        current={[
          { name: 'E4', hand: 'right' },
          { name: 'C3', hand: 'left' },
        ]}
        upcoming={[{ name: 'F4', hand: 'right' }]}
      />,
    )
    const panel = screen.getByRole('region', { name: 'Thông tin nốt cần đánh' })
    expect(within(panel).getByText('E4')).toHaveAttribute('title', 'Tay phải')
    expect(within(panel).getByText('C3')).toHaveAttribute('title', 'Tay trái')
    expect(within(panel).getByText('F4')).toBeInTheDocument()
  })

  it('hiển thị trạng thái trống', () => {
    render(<NoteInfoPanel current={[]} upcoming={[]} />)
    expect(screen.getAllByText('—')).toHaveLength(2)
  })
})
