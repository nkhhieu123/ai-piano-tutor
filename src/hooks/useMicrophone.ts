import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { microphone, type MicState } from '../services/audio/microphone'

/** Mức tín hiệu được cập nhật tối đa ~15 lần/giây cho UI. */
const LEVEL_UPDATE_MS = 66

export function useMicrophone() {
  const state: MicState = useSyncExternalStore(
    (cb) => microphone.subscribe(cb),
    () => microphone.getState(),
  )
  const [level, setLevel] = useState({ rms: 0, peak: 0 })

  useEffect(() => {
    void microphone.checkPermission()
    // Tắt microphone khi rời trang.
    return () => microphone.stop()
  }, [])

  useEffect(() => {
    let last = 0
    let peakHold = 0
    const off = microphone.onFrame((frame) => {
      peakHold = Math.max(peakHold, frame.peak)
      if (frame.timestamp - last < LEVEL_UPDATE_MS) return
      last = frame.timestamp
      setLevel({ rms: frame.rms, peak: peakHold })
      peakHold = 0
    })
    return off
  }, [])

  const isOn = state.status === 'on'
  const displayLevel = isOn ? level : { rms: 0, peak: 0 }

  const start = useCallback(() => void microphone.start(), [])
  const stop = useCallback(() => microphone.stop(), [])
  const toggle = useCallback(() => void microphone.toggle(), [])

  return { ...state, level: displayLevel, start, stop, toggle, supported: microphone.isSupported() }
}
