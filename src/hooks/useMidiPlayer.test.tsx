import { renderHook } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { useLayoutEffect } from 'react'
import { midiPlayer } from '../services/audio/player'
import { parseMidi } from '../services/midi/midiParser'
import { useMidiPlayer } from './useMidiPlayer'

vi.mock('../services/audio/pianoSampler', () => ({
  pianoSampler: {
    getVolume: () => 0.8,
    playbackOutput: { now: () => 0, noteOn: vi.fn(), noteOff: vi.fn(), stopAll: vi.fn() },
  },
}))

describe('useMidiPlayer', () => {
  it('trình phát có bài ngay khi giao diện hiện bài, không bỏ lỡ lần bấm Phát sớm', () => {
    const file = readFileSync(resolve(__dirname, '../../public/midi/ode-to-joy.mid'))
    const song = parseMidi(new Uint8Array(file).buffer, 'ode-to-joy.mid')
    let stateAfterPlay = ''
    renderHook(() => {
      useMidiPlayer(song)
      // Chạy ngay khi DOM vừa cập nhật, trước các useEffect.
      useLayoutEffect(() => {
        midiPlayer.play()
        stateAfterPlay = midiPlayer.getState()
      }, [])
    })
    expect(stateAfterPlay).toBe('playing')
  })
})
