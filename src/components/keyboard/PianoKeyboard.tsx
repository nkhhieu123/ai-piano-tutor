import { useMemo } from 'react'
import { computeKeyboardLayout } from '../../services/music/keyboardLayout'
import { midiToNoteName } from '../../services/music/noteUtils'
import type { KeyRange } from '../../types'

export interface PianoKeyboardProps {
  range: KeyRange
}

export default function PianoKeyboard({ range }: PianoKeyboardProps) {
  const layout = useMemo(() => computeKeyboardLayout(range), [range])

  return (
    <div
      role="group"
      aria-label={`Bàn phím piano ${layout.keys.length} phím`}
      data-key-count={layout.keys.length}
      className="relative h-full w-full touch-none select-none"
    >
      {layout.keys.map((key) => (
        <button
          key={key.midi}
          type="button"
          aria-label={midiToNoteName(key.midi)}
          data-midi={key.midi}
          className="absolute top-0 h-full rounded-b-md border border-zinc-500 bg-white"
          style={{ left: `${key.x * 100}%`, width: `${key.width * 100}%` }}
        />
      ))}
    </div>
  )
}
