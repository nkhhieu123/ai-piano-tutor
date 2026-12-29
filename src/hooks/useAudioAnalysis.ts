import { useEffect, useRef, useState } from 'react'
import { AudioAnalyzer, type AnalysisFrame } from '../services/analysis/audioAnalyzer'
import type { NoteDetection } from '../services/analysis/noteRecognizer'
import type { NoteOff } from '../services/analysis/noteSegmenter'
import type { Onset } from '../services/analysis/onsetDetector'
import type { SourceVerdict } from '../services/analysis/sourceClassifier'
import { microphone } from '../services/audio/microphone'

/** Giao diện cập nhật tối đa ~10 lần/giây; phân tích vẫn chạy trên mọi khung. */
const UI_UPDATE_MS = 100

export interface LiveAnalysis {
  /** Khung mới nhất */
  frame: AnalysisFrame
  /** Số lần đánh nốt đã nghe từ khi bật mic */
  onsetCount: number
  lastOnset: Onset | null
  lastOffset: NoteOff | null
  /** Số âm được nhận là piano / không phải piano */
  pianoCount: number
  otherCount: number
  lastVerdict: SourceVerdict | null
  lastNote: NoteDetection | null
}

/**
 * Phân tích liên tục tín hiệu microphone khi `enabled`.
 * `onNote` được gọi ngay cho mỗi lần đánh, không phụ thuộc nhịp cập nhật giao diện.
 */
export function useAudioAnalysis(
  enabled: boolean,
  onNote?: (note: NoteDetection) => void,
): LiveAnalysis | null {
  const onNoteRef = useRef(onNote)
  useEffect(() => {
    onNoteRef.current = onNote
  }, [onNote])
  const [analysis, setAnalysis] = useState<LiveAnalysis | null>(null)

  useEffect(() => {
    if (!enabled) return
    let analyzer: AudioAnalyzer | null = null
    let live: LiveAnalysis | null = null
    let lastUpdate = -Infinity
    const unsubscribe = microphone.onChunk((chunk) => {
      analyzer ??= new AudioAnalyzer(chunk.sampleRate)
      analyzer.push(chunk.samples, (frame) => {
        if (frame.note) onNoteRef.current?.(frame.note)
        live = {
          frame,
          onsetCount: (live?.onsetCount ?? 0) + (frame.onset ? 1 : 0),
          lastOnset: frame.onset ?? live?.lastOnset ?? null,
          lastOffset: frame.offset ?? live?.lastOffset ?? null,
          pianoCount: (live?.pianoCount ?? 0) + (frame.verdict?.source === 'piano' ? 1 : 0),
          otherCount: (live?.otherCount ?? 0) + (frame.verdict?.source === 'other' ? 1 : 0),
          lastVerdict: frame.verdict ?? live?.lastVerdict ?? null,
          lastNote: frame.note ?? live?.lastNote ?? null,
        }
      })
      const now = performance.now()
      if (live && now - lastUpdate >= UI_UPDATE_MS) {
        lastUpdate = now
        setAnalysis(live)
      }
    })
    return () => {
      unsubscribe()
      setAnalysis(null)
    }
  }, [enabled])

  return enabled ? analysis : null
}
