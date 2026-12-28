import { formatTime } from './formatTime'

describe('formatTime', () => {
  it.each([
    [0, '0:00'],
    [5.9, '0:05'],
    [65, '1:05'],
    [600, '10:00'],
    [-3, '0:00'],
    [Number.NaN, '0:00'],
  ])('formatTime(%s) = %s', (input, expected) => {
    expect(formatTime(input)).toBe(expected)
  })
})
