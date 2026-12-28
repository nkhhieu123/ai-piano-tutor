import { render, screen } from '@testing-library/react'
import App from './App'

describe('App layout', () => {
  it('hiển thị đầy đủ các khu vực chính', () => {
    render(<App />)
    expect(screen.getByRole('banner')).toHaveTextContent('AI Piano Tutor')
    expect(screen.getByRole('region', { name: 'Thông tin nốt cần đánh' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Piano Roll' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Bàn phím Piano' })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Tiến độ bài nhạc' })).toBeInTheDocument()
  })
})
