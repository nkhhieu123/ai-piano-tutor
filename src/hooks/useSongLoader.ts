import { useCallback, useEffect, useRef, useState } from 'react'
import { loadMidiFromFile, loadMidiFromUrl } from '../services/midi/midiLoader'
import type { Song } from '../types'

export type SongLoadStatus = 'idle' | 'loading' | 'loaded' | 'error'

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Lỗi không xác định khi tải MIDI'
}

/** Quản lý việc tải bài nhạc từ URL hoặc file người dùng chọn. */
export function useSongLoader() {
  const [song, setSong] = useState<Song | null>(null)
  const [status, setStatus] = useState<SongLoadStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)
  const abort = useRef<AbortController | null>(null)

  const run = useCallback(async (load: (signal: AbortSignal) => Promise<Song>) => {
    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller
    const id = ++requestId.current
    setStatus('loading')
    setError(null)
    try {
      const next = await load(controller.signal)
      if (id !== requestId.current) return
      setSong(next)
      setStatus('loaded')
    } catch (err) {
      if (id !== requestId.current || controller.signal.aborted) return
      setError(errorMessage(err))
      // Giữ bài đang có (nếu có) khi tải bài mới thất bại.
      setStatus('error')
    }
  }, [])

  const loadUrl = useCallback((url: string) => run((signal) => loadMidiFromUrl(url, signal)), [run])
  const loadFile = useCallback((file: File) => run(() => loadMidiFromFile(file)), [run])

  useEffect(() => () => abort.current?.abort(), [])

  return { song, status, error, loadUrl, loadFile }
}
