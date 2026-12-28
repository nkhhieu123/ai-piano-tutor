import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { microphone, type MicState } from '../services/audio/microphone'

export function useMicrophone() {
  const state: MicState = useSyncExternalStore(
    (cb) => microphone.subscribe(cb),
    () => microphone.getState(),
  )

  // Tắt microphone khi rời trang.
  useEffect(() => () => microphone.stop(), [])

  const start = useCallback(() => void microphone.start(), [])

  return { ...state, start }
}
