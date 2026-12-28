import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { pianoSampler, type SamplerState } from '../services/audio/pianoSampler'

/**
 * Kết nối React với dịch vụ âm thanh piano: tự tải sample khi mount
 * và cung cấp hàm nhấn/nhả phím.
 */
export function usePianoAudio() {
  const state: SamplerState = useSyncExternalStore(
    (cb) => pianoSampler.subscribe(cb),
    () => pianoSampler.getState(),
  )

  useEffect(() => {
    // Lỗi đã được phản ánh vào state; chặn unhandled rejection.
    pianoSampler.load().catch(() => {})
  }, [])

  const retry = useCallback(() => {
    pianoSampler.load().catch(() => {})
  }, [])

  const noteOn = useCallback((midi: number, velocity?: number) => {
    void pianoSampler
      .ensureAudioStarted()
      .then(() => pianoSampler.noteOn(midi, velocity))
      .catch((err) => console.error('Không thể bật âm thanh', err))
  }, [])

  const noteOff = useCallback((midi: number) => {
    pianoSampler.noteOff(midi)
  }, [])

  return { status: state.status, error: state.error, noteOn, noteOff, retry }
}
