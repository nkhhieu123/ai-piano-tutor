import { useEffect, useState } from 'react'
import { AudioAnalyzer, type AnalysisFrame } from '../services/analysis/audioAnalyzer'
import { microphone } from '../services/audio/microphone'

/** Giao diện cập nhật tối đa ~10 lần/giây; phân tích vẫn chạy trên mọi khung. */
const UI_UPDATE_MS = 100

/** Phân tích liên tục tín hiệu microphone khi `enabled`. */
export function useAudioAnalysis(enabled: boolean): AnalysisFrame | null {
  const [frame, setFrame] = useState<AnalysisFrame | null>(null)

  useEffect(() => {
    if (!enabled) return
    let analyzer: AudioAnalyzer | null = null
    let lastUpdate = 0
    return microphone.onChunk((chunk) => {
      analyzer ??= new AudioAnalyzer(chunk.sampleRate)
      let latest: AnalysisFrame | null = null
      analyzer.push(chunk.samples, (f) => (latest = f))
      const now = performance.now()
      if (latest && now - lastUpdate >= UI_UPDATE_MS) {
        lastUpdate = now
        setFrame(latest)
      }
    })
  }, [enabled])

  return enabled ? frame : null
}
