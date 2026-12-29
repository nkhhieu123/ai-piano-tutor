import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { computeKeyboardLayout, type KeyGeometry } from '../../services/music/keyboardLayout'
import { midiToNoteName, octaveOf, pitchClassOf } from '../../services/music/noteUtils'
import type { Hand, KeyRange } from '../../types'

/** Loé sáng các phím để phản hồi một lần đánh. */
export interface KeyFlash {
  /** Đổi giá trị để chạy lại hiệu ứng */
  id: number
  kind: 'correct' | 'wrong'
  midis: readonly number[]
}

export interface PianoKeyboardProps {
  range: KeyRange
  /** Phím đang được yêu cầu đánh (tô sáng theo tay). */
  requestedKeys?: ReadonlyMap<number, Hand>
  /** Phím đang được nhấn trên đàn thật (MIDI). */
  activeKeys?: ReadonlySet<number>
  flash?: KeyFlash | null
  onKeyDown?: (midi: number) => void
  onKeyUp?: (midi: number) => void
  showLabels?: boolean
}

const REQUESTED_WHITE: Record<Hand, string> = {
  right: 'bg-note-right',
  left: 'bg-note-left',
  unknown: 'bg-sky-400',
}
const REQUESTED_BLACK: Record<Hand, string> = {
  right: 'bg-green-600',
  left: 'bg-amber-600',
  unknown: 'bg-sky-600',
}

const FLASH_CLASS: Record<KeyFlash['kind'], string> = {
  correct: 'bg-green-400 shadow-[0_0_24px_6px_#4ade80]',
  wrong: 'bg-red-500 shadow-[0_0_24px_6px_#ef4444]',
}

function keyClass(key: KeyGeometry, pressed: boolean, requested: Hand | undefined): string {
  if (key.isBlack) {
    const color = pressed ? 'bg-accent' : requested ? REQUESTED_BLACK[requested] : 'bg-gradient-to-b from-zinc-800 to-black'
    return `${color} z-10 h-[62%] rounded-b-md border border-black shadow-[0_2px_3px_rgba(0,0,0,0.6)]`
  }
  const color = pressed ? 'bg-accent/80' : requested ? REQUESTED_WHITE[requested] : 'bg-gradient-to-b from-white to-zinc-200'
  return `${color} h-full rounded-b-md border border-zinc-500`
}

function PianoKeyboard({
  range,
  requestedKeys,
  activeKeys,
  flash,
  onKeyDown,
  onKeyUp,
  showLabels = true,
}: PianoKeyboardProps) {
  const layout = useMemo(() => computeKeyboardLayout(range), [range])
  const [pressed, setPressed] = useState<ReadonlySet<number>>(new Set())
  // Mỗi con trỏ (chuột/ngón tay) giữ một phím; hỗ trợ vuốt (glissando).
  const pointerKeys = useRef(new Map<number, number>())

  const press = useCallback(
    (midi: number) => {
      setPressed((prev) => new Set(prev).add(midi))
      onKeyDown?.(midi)
    },
    [onKeyDown],
  )
  const release = useCallback(
    (midi: number) => {
      setPressed((prev) => {
        if (!prev.has(midi)) return prev
        const next = new Set(prev)
        next.delete(midi)
        return next
      })
      onKeyUp?.(midi)
    },
    [onKeyUp],
  )

  useEffect(() => {
    const map = pointerKeys.current
    const end = (e: globalThis.PointerEvent) => {
      const midi = map.get(e.pointerId)
      if (midi === undefined) return
      map.delete(e.pointerId)
      release(midi)
    }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
  }, [release])

  const handlePointerDown = (midi: number) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    // Bỏ capture ngầm định để pointerenter hoạt động khi vuốt sang phím khác.
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    pointerKeys.current.set(e.pointerId, midi)
    press(midi)
  }

  const handlePointerEnter = (midi: number) => (e: PointerEvent<HTMLButtonElement>) => {
    const current = pointerKeys.current.get(e.pointerId)
    if (current === undefined || current === midi) return
    pointerKeys.current.set(e.pointerId, midi)
    release(current)
    press(midi)
  }

  const handleKey = (midi: number, down: boolean) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault()
    if (down && !e.repeat) press(midi)
    if (!down) release(midi)
  }

  return (
    <div
      role="group"
      aria-label={`Bàn phím piano ${layout.keys.length} phím`}
      data-key-count={layout.keys.length}
      className="relative h-full w-full touch-none select-none"
    >
      {layout.keys.map((key) => {
        const name = midiToNoteName(key.midi)
        const requested = requestedKeys?.get(key.midi)
        const isPressed = pressed.has(key.midi) || Boolean(activeKeys?.has(key.midi))
        const pitch = pitchClassOf(key.midi)
        const isC = pitch === 'C'
        return (
          <button
            key={key.midi}
            type="button"
            aria-label={name}
            aria-pressed={isPressed}
            data-midi={key.midi}
            data-requested={requested ?? undefined}
            onPointerDown={handlePointerDown(key.midi)}
            onPointerEnter={handlePointerEnter(key.midi)}
            onKeyDown={handleKey(key.midi, true)}
            onKeyUp={handleKey(key.midi, false)}
            className={`absolute top-0 flex items-end justify-center pb-1.5 outline-none focus-visible:ring-2 focus-visible:ring-accent ${keyClass(key, isPressed, requested)}`}
            style={{ left: `${key.x * 100}%`, width: `${key.width * 100}%` }}
          >
            {flash?.midis.includes(key.midi) && (
              <span
                key={flash.id}
                data-flash={flash.kind}
                className={`key-flash pointer-events-none absolute inset-0 rounded-b-md ${FLASH_CLASS[flash.kind]}`}
              />
            )}
            {showLabels && !key.isBlack && (
              <span
                className={`pointer-events-none relative text-[10px] leading-none ${isC ? 'font-bold text-zinc-900' : 'text-zinc-500'}`}
              >
                {isC ? `C${octaveOf(key.midi)}` : pitch}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export default memo(PianoKeyboard)
