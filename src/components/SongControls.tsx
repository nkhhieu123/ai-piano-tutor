import { useRef } from 'react'

interface SongControlsProps {
  loading: boolean
  onOpenFile: (file: File) => void
  onLoadSample: () => void
}

/** Mở file MIDI từ máy hoặc tải bài mẫu. */
export default function SongControls({ loading, onOpenFile, onLoadSample }: SongControlsProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const btn =
    'rounded-md border border-surface-600 bg-surface-800 px-2.5 py-1 text-xs text-slate-200 hover:border-accent disabled:opacity-50'
  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <input
        ref={inputRef}
        type="file"
        accept=".mid,.midi,.kar,audio/midi,audio/x-midi"
        aria-label="Chọn file MIDI"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onOpenFile(file)
          e.target.value = ''
        }}
      />
      <button type="button" className={btn} disabled={loading} onClick={() => inputRef.current?.click()}>
        Mở MIDI…
      </button>
      <button type="button" className={btn} disabled={loading} onClick={onLoadSample}>
        Bài mẫu
      </button>
    </div>
  )
}
