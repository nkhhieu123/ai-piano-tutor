import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { midiInput, type MidiNoteMessage } from '../services/midi/midiInput'

/** Kết nối đàn MIDI; `onNote` được gọi cho mỗi lần nhấn/nhả phím. */
export function useMidiInput(onNote?: (message: MidiNoteMessage) => void) {
  const state = useSyncExternalStore(midiInput.subscribe, midiInput.getState)
  const [pressedKeys, setPressedKeys] = useState<ReadonlySet<number>>(new Set())
  const onNoteRef = useRef(onNote)
  useEffect(() => {
    onNoteRef.current = onNote
  }, [onNote])

  useEffect(() => {
    const unsubscribe = midiInput.onNote((message) => {
      setPressedKeys((previous) => {
        const next = new Set(previous)
        if (message.type === 'on') next.add(message.midi)
        else next.delete(message.midi)
        return next
      })
      onNoteRef.current?.(message)
    })
    return () => {
      // Ngắt kết nối khi rời trang (tự nhả các phím đang giữ trước khi huỷ đăng ký).
      midiInput.stop()
      unsubscribe()
    }
  }, [])

  const start = useCallback(() => void midiInput.start(), [])
  const stop = useCallback(() => midiInput.stop(), [])

  return { ...state, pressedKeys, start, stop }
}
