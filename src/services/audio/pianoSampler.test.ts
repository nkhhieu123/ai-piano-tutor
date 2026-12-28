import { buildSalamanderUrls } from './pianoSampler'
import { noteNameToMidi } from '../music/noteUtils'

vi.mock('tone', () => ({}))

describe('buildSalamanderUrls', () => {
  it('phủ toàn bộ dải A0–C8 với khoảng cách tối đa 3 nửa cung', () => {
    const urls = buildSalamanderUrls()
    const midis = Object.keys(urls).map(noteNameToMidi).sort((a, b) => a - b)
    expect(midis[0]).toBe(21)
    expect(midis[midis.length - 1]).toBe(108)
    for (let i = 1; i < midis.length; i++) expect(midis[i] - midis[i - 1]).toBeLessThanOrEqual(3)
  })

  it('ánh xạ tên nốt thăng sang tên file của bộ Salamander', () => {
    const urls = buildSalamanderUrls()
    expect(urls['D#4']).toBe('Ds4.mp3')
    expect(urls['F#1']).toBe('Fs1.mp3')
    expect(Object.keys(urls)).toHaveLength(30)
  })
})
