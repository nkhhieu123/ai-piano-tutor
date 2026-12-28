import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import type { PlaybackState } from '../services/audio/midiPlayer'
import { pianoSampler } from '../services/audio/pianoSampler'
import { midiPlayer } from '../services/audio/player'
import type { Song } from '../types'

/**
 * Kết nối trình phát MIDI với React. `currentTime` được cập nhật mỗi khung
 * hình (requestAnimationFrame) khi đang phát để Piano Roll chạy mượt.
 */
export function useMidiPlayer(song: Song | null) {
  const [state, setState] = useState<PlaybackState>(midiPlayer.getState())
  const [currentTime, setCurrentTime] = useState(midiPlayer.getCurrentTime())
  const [rate, setRateState] = useState(midiPlayer.getRate())
  const [volume, setVolumeState] = useState(pianoSampler.getVolume())
  const [error, setError] = useState<string | null>(null)

  useEffect(
    () =>
      midiPlayer.subscribe((snap) => {
        setState(snap.state)
        setCurrentTime(snap.position)
        setRateState(snap.rate)
      }),
    [],
  )

  // Layout effect: khi bài vừa hiện lên thì trình phát đã sẵn sàng, bấm Phát ngay không bị bỏ lỡ.
  useLayoutEffect(() => {
    midiPlayer.load(song?.notes ?? [], song?.duration ?? 0)
  }, [song])

  // Dừng phát khi rời trang.
  useEffect(() => () => midiPlayer.stop(), [])

  useEffect(() => {
    if (state !== 'playing') return
    let frame = requestAnimationFrame(function loop() {
      setCurrentTime(midiPlayer.getCurrentTime())
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [state])

  /** Bật AudioContext (cần thao tác người dùng) rồi thực hiện hành động phát. */
  const withAudio = useCallback(async (action: () => void) => {
    try {
      await pianoSampler.ensureAudioStarted()
      if (!pianoSampler.isReady()) {
        setError('Âm thanh piano chưa tải xong')
        return
      }
      setError(null)
      action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể bật âm thanh')
    }
  }, [])

  const play = useCallback(() => withAudio(() => midiPlayer.play()), [withAudio])
  const resume = useCallback(() => withAudio(() => midiPlayer.resume()), [withAudio])
  const restart = useCallback(() => withAudio(() => midiPlayer.restart()), [withAudio])
  const pause = useCallback(() => midiPlayer.pause(), [])
  const stop = useCallback(() => midiPlayer.stop(), [])
  const seek = useCallback((time: number) => midiPlayer.seek(time), [])
  const setRate = useCallback((value: number) => midiPlayer.setRate(value), [])
  const setVolume = useCallback((value: number) => {
    pianoSampler.setVolume(value)
    setVolumeState(pianoSampler.getVolume())
  }, [])

  /** Phát / tạm dừng / tiếp tục tuỳ trạng thái hiện tại. */
  const toggle = useCallback(() => {
    const s = midiPlayer.getState()
    if (s === 'playing') pause()
    else if (s === 'paused') void resume()
    else void play()
  }, [pause, play, resume])

  return {
    state,
    currentTime,
    duration: song?.duration ?? 0,
    rate,
    volume,
    error,
    play,
    pause,
    resume,
    restart,
    stop,
    toggle,
    seek,
    setRate,
    setVolume,
  }
}
