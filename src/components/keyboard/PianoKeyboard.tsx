import { useMemo } from 'react'
import { computeKeyboardLayout, type KeyGeometry } from '../../services/music/keyboardLayout'
import { midiToNoteName, octaveOf, pitchClassOf } from '../../services/music/noteUtils'
import type { KeyRange } from '../../types'

export interface PianoKeyboardProps {
  range: KeyRange
  showLabels?: boolean
}

function keyClass(key: KeyGeometry): string {
  if (key.isBlack) {
    return 'bg-gradient-to-b from-zinc-800 to-black z-10 h-[62%] rounded-b-md border border-black shadow-[0_2px_3px_rgba(0,0,0,0.6)]'
  }
  return 'bg-gradient-to-b from-white to-zinc-200 h-full rounded-b-md border border-zinc-500'
}

export default function PianoKeyboard({ range, showLabels = true }: PianoKeyboardProps) {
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
          className={`absolute top-0 flex items-end justify-center pb-1.5 ${keyClass(key)}`}
          style={{ left: `${key.x * 100}%`, width: `${key.width * 100}%` }}
        >
          {showLabels && !key.isBlack && (
            <span
              className={`pointer-events-none text-[10px] leading-none ${pitchClassOf(key.midi) === 'C' ? 'font-bold text-zinc-900' : 'text-zinc-500'}`}
            >
              {pitchClassOf(key.midi) === 'C' ? `C${octaveOf(key.midi)}` : pitchClassOf(key.midi)}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
