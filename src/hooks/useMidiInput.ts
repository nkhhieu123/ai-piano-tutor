import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { midiInput } from '../services/midi/midiInput'

export function useMidiInput() {
  const state = useSyncExternalStore(midiInput.subscribe, midiInput.getState)

  // Ngắt kết nối khi rời trang.
  useEffect(() => () => midiInput.stop(), [])

  const start = useCallback(() => void midiInput.start(), [])
  const stop = useCallback(() => midiInput.stop(), [])

  return { ...state, start, stop }
}
