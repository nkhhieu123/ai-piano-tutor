import { render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it('renders application name', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /AI Piano Tutor/i })).toBeInTheDocument()
  })
})
