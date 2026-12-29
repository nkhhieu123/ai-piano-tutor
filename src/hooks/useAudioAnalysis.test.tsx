import { act, renderHook } from '@testing-library/react'
import type { AudioChunk } from '../services/audio/audioCapture'
import { feed, loadPianoSequence, PIANO_SEQUENCE, TEST_SAMPLE_RATE } from '../test/audio'
import { useAudioAnalysis } from './useAudioAnalysis'

const mic = vi.hoisted(() => ({ listener: null as ((chunk: AudioChunk) => void) | null }))
vi.mock('../services/audio/microphone', () => ({
  microphone: {
    onChunk: (listener: (chunk: AudioChunk) => void) => {
      mic.listener = listener
      return () => (mic.listener = null)
    },
  },
}))

describe('useAudioAnalysis', () => {
  it('báo đúng một nốt cho mỗi lần đánh nghe từ microphone', () => {
    const heard: (number | null)[] = []
    const { result, unmount } = renderHook(() => useAudioAnalysis(true, (note) => heard.push(note.midi)))
    act(() => {
      feed(loadPianoSequence(), (samples) => mic.listener!({ samples, startSample: 0, sampleRate: TEST_SAMPLE_RATE }))
    })
    expect(heard).toHaveLength(PIANO_SEQUENCE.length)
    expect(heard.slice(0, -1)).toEqual(PIANO_SEQUENCE.slice(0, -1).map((n) => n.midis[0]))
    expect(result.current).not.toBeNull()
    unmount()
    expect(mic.listener).toBeNull()
  })

  it('không nghe khi microphone tắt', () => {
    const { result } = renderHook(() => useAudioAnalysis(false))
    expect(mic.listener).toBeNull()
    expect(result.current).toBeNull()
  })
})
