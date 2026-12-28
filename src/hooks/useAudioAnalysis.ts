import { useEffect, useState } from 'react'
import { AudioAnalyzer, type AnalysisFrame } from '../services/analysis/audioAnalyzer'
import type { NoteOff } from '../services/analysis/noteSegmenter'
import type { Onset } from '../services/analysis/onsetDetector'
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
}

/** Phân tích liên tục tín hiệu microphone khi `enabled`. */
export function useAudioAnalysis(enabled: boolean): LiveAnalysis | null {
  const [analysis, setAnalysis] = useState<LiveAnalysis | null>(null)

  useEffect(() => {
    if (!enabled) return
    let analyzer: AudioAnalyzer | null = null
    let live: LiveAnalysis | null = null
    let lastUpdate = -Infinity
    const unsubscribe = microphone.onChunk((chunk) => {
      analyzer ??= new AudioAnalyzer(chunk.sampleRate)
      analyzer.push(chunk.samples, (frame) => {
        live = {
          frame,
          onsetCount: (live?.onsetCount ?? 0) + (frame.onset ? 1 : 0),
          lastOnset: frame.onset ?? live?.lastOnset ?? null,
          lastOffset: frame.offset ?? live?.lastOffset ?? null,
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
