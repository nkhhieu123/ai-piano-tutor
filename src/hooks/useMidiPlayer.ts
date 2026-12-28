import { useCallback, useEffect, useState } from 'react'
import { midiPlayer } from '../services/audio/player'
import { pianoSampler } from '../services/audio/pianoSampler'
import type { PlaybackState } from '../services/audio/midiPlayer'
import type { Song } from '../types'

/** Kết nối trình phát MIDI với React. */
export function useMidiPlayer(song: Song | null) {
  const [state, setState] = useState<PlaybackState>(midiPlayer.getState())
  const [currentTime, setCurrentTime] = useState(midiPlayer.getCurrentTime())
  const [error, setError] = useState<string | null>(null)

  useEffect(
    () =>
      midiPlayer.subscribe((snap) => {
        setState(snap.state)
        setCurrentTime(snap.position)
      }),
    [],
  )

  useEffect(() => {
    midiPlayer.load(song?.notes ?? [], song?.duration ?? 0)
  }, [song])

  const play = useCallback(async (from?: number) => {
    try {
      await pianoSampler.ensureAudioStarted()
      if (!pianoSampler.isReady()) {
        setError('Âm thanh piano chưa tải xong')
        return
      }
      setError(null)
      midiPlayer.play(from)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể bật âm thanh')
    }
  }, [])

  const stop = useCallback(() => midiPlayer.stop(), [])
  const seek = useCallback((time: number) => midiPlayer.seek(time), [])

  return { state, currentTime, duration: song?.duration ?? 0, error, play, stop, seek }
}
