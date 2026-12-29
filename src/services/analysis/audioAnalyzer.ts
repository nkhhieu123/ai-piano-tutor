import { FrameAssembler } from './frameAssembler'
import { HighPassFilter, NoiseGate, rmsOf, toDb } from './noiseFilter'
import { NoteRecognizer, type NoteDetection } from './noteRecognizer'
import { NoteSegmenter, type NoteOff } from './noteSegmenter'
import { OnsetDetector, type Onset } from './onsetDetector'
import { estimatePitch, findSpectralPeaks, MAX_PITCH_HZ, MIN_PITCH_HZ, type Pitch, type SpectralPeak } from './pitchDetector'
import { SourceClassifier, tonalityOf, type SourceVerdict } from './sourceClassifier'
import { SpectrumAnalyzer } from './spectrum'
import { YinDetector } from './yin'

export const FRAME_SIZE = 4096
export const HOP_SIZE = 512
/** Phần cuối khung dùng để đo mức tức thời và bắt đầu nốt (~21 ms ở 48 kHz) */
export const SHORT_WINDOW = 1024
const MAX_PEAKS = 24
/** Phổ mịn (~5,9 Hz mỗi bậc) để tách các nốt trầm sát nhau trong hợp âm; chỉ tính khi cần */
const FINE_SIZE = 8192
const RECENT_SIZE = FINE_SIZE + 4096
/** Phân loại nguồn âm chỉ cần các đỉnh chính */
const MAIN_PEAKS = 12

/** Kết quả phân tích một khung. */
export interface AnalysisFrame {
  /** Thời điểm cuối khung, tính từ khi bắt đầu thu (giây) */
  time: number
  levelDb: number
  noiseFloorDb: number
  /** Có tín hiệu nổi trên nhiễu nền */
  signal: boolean
  /** Nốt vừa được đánh (phát hiện ở khung này), nếu có */
  onset: Onset | null
  /** Nốt vừa kết thúc (phát hiện ở khung này), nếu có */
  offset: NoteOff | null
  /** Tần số cơ bản khi nghe rõ một nốt đơn */
  pitch: Pitch | null
  /** Các tần số mạnh nhất, giảm dần; rỗng khi im lặng */
  peaks: SpectralPeak[]
  /** Kết luận piano / âm khác, có sau khi âm bắt đầu khoảng 0,2 giây */
  verdict: SourceVerdict | null
  /** Kết luận về lần đánh vừa rồi, mỗi lần đánh đúng một lần */
  note: NoteDetection | null
}

/** Chuỗi xử lý: mẫu thô → lọc thông cao → khung → cổng nhiễu → bắt đầu/kết thúc nốt → tần số → nguồn âm → nốt nhạc. */
export class AudioAnalyzer {
  private readonly highPass: HighPassFilter
  private readonly assembler = new FrameAssembler(FRAME_SIZE, HOP_SIZE)
  private readonly gate = new NoiseGate()
  private readonly shortSpectrum = new SpectrumAnalyzer(SHORT_WINDOW)
  private readonly fineSpectrum = new SpectrumAnalyzer(FINE_SIZE)
  /** Các mẫu gần nhất, mẫu mới nhất ở cuối */
  private readonly recent = new Float32Array(RECENT_SIZE)
  private readonly longSpectrum = new SpectrumAnalyzer(FRAME_SIZE)
  private readonly yin: YinDetector
  private readonly onsets: OnsetDetector
  private readonly classifier = new SourceClassifier()
  private readonly recognizer = new NoteRecognizer()
  private readonly segmenter = new NoteSegmenter()
  readonly sampleRate: number

  constructor(sampleRate: number) {
    this.sampleRate = sampleRate
    this.highPass = new HighPassFilter(sampleRate)
    this.yin = new YinDetector(sampleRate, FRAME_SIZE, { minHz: MIN_PITCH_HZ, maxHz: MAX_PITCH_HZ })
    this.onsets = new OnsetDetector(sampleRate, SHORT_WINDOW)
  }

  push(samples: Float32Array, onFrame: (frame: AnalysisFrame) => void): void {
    this.assembler.push(this.highPass.process(samples), (frame, start) => onFrame(this.analyze(frame, start)))
  }

  /** Các đỉnh trong phổ mịn của đoạn kết thúc ở `endTime`, khi khung mới nhất kết thúc ở `now`. */
  private finePeaks(now: number, endTime: number): SpectralPeak[] {
    const back = Math.min(Math.max(Math.round((now - endTime) * this.sampleRate), 0), RECENT_SIZE - FINE_SIZE)
    const spectrum = this.fineSpectrum.magnitudes(this.recent, RECENT_SIZE - FINE_SIZE - back)
    return findSpectralPeaks(spectrum, this.sampleRate, { maxPeaks: MAX_PEAKS })
  }

  private analyze(frame: Float32Array, start: number): AnalysisFrame {
    this.recent.copyWithin(0, HOP_SIZE)
    this.recent.set(frame.subarray(FRAME_SIZE - HOP_SIZE), RECENT_SIZE - HOP_SIZE)
    const levelDb = toDb(rmsOf(frame, FRAME_SIZE - SHORT_WINDOW))
    const { floorDb, open } = this.gate.update(levelDb, HOP_SIZE / this.sampleRate)
    const time = (start + FRAME_SIZE) / this.sampleRate
    const spectrum = this.shortSpectrum.magnitudes(frame, FRAME_SIZE - SHORT_WINDOW)
    const center = time - SHORT_WINDOW / 2 / this.sampleRate
    const onset = this.onsets.update(spectrum, center, open)
    const offset = this.segmenter.update(center, levelDb, open, onset)
    // Không tốn công phân tích tần số khi chỉ có nhiễu nền.
    const longSpectrum = open ? this.longSpectrum.magnitudes(frame) : null
    const peaks = longSpectrum ? findSpectralPeaks(longSpectrum, this.sampleRate, { maxPeaks: MAX_PEAKS }) : []
    const mainPeaks = peaks.slice(0, MAIN_PEAKS)
    const yin = open ? this.yin.detect(frame) : null
    const pitch = estimatePitch(yin, mainPeaks)
    const tonality = () => (longSpectrum ? tonalityOf(longSpectrum, mainPeaks, this.sampleRate) : 0)
    const verdict = this.classifier.update(time, mainPeaks, tonality, onset, offset)
    const note = this.recognizer.update({
      time,
      levelDb,
      signal: open,
      yinHz: yin?.hz ?? null,
      peaks,
      onset,
      verdict,
      finePeaks: (endTime) => this.finePeaks(time, endTime),
    })
    return { time, levelDb, noiseFloorDb: floorDb, signal: open, onset, offset, pitch, peaks, verdict, note }
  }
}
