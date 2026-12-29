import { useCallback, useEffect, useMemo, useState } from 'react'
import AnalysisPanel from '../components/AnalysisPanel'
import AudioStatus from '../components/AudioStatus'
import KeyRangeSelector from '../components/keyboard/KeyRangeSelector'
import MicrophoneControl from '../components/MicrophoneControl'
import { flashFor } from '../components/keyboard/keyFlash'
import PianoKeyboard from '../components/keyboard/PianoKeyboard'
import EmptyState from '../components/layout/EmptyState'
import Panel from '../components/layout/Panel'
import Toolbar from '../components/layout/Toolbar'
import MidiStatus from '../components/MidiStatus'
import NoteInfoPanel from '../components/NoteInfoPanel'
import PianoRoll from '../components/pianoRoll/PianoRoll'
import { DEFAULT_PIXELS_PER_SECOND } from '../components/pianoRoll/pianoRollRenderer'
import PracticeFeedbackView from '../components/PracticeFeedbackView'
import PracticePanel from '../components/PracticePanel'
import ProgressBar from '../components/ProgressBar'
import SongControls from '../components/SongControls'
import TransportControls from '../components/TransportControls'
import { useAudioAnalysis } from '../hooks/useAudioAnalysis'
import { useMicrophone } from '../hooks/useMicrophone'
import { useMidiInput } from '../hooks/useMidiInput'
import { useMidiPlayer } from '../hooks/useMidiPlayer'
import { useNoteGuide } from '../hooks/useNoteGuide'
import { usePractice, type InputSource } from '../hooks/usePractice'
import { usePianoAudio } from '../hooks/usePianoAudio'
import { useSongLoader } from '../hooks/useSongLoader'
import { createFeedbackSamples } from '../services/audio/feedbackSound'
import { pianoSampler } from '../services/audio/pianoSampler'
import { appConfig } from '../services/config'
import type { MidiNoteMessage } from '../services/midi/midiInput'
import { SAMPLE_SONG_URL } from '../services/midi/sampleSongs'
import { KEY_RANGE_PRESETS } from '../services/music/keyboardLayout'
import type { NoteEvent, Song } from '../types'

const NO_NOTES: readonly NoteEvent[] = []
const HAND_SOURCE_LABEL: Record<Song['handSource'], string> = {
  'track-name': 'tay theo tên track',
  'track-pitch': 'tay theo cao độ track',
  none: 'không xác định được tay',
}

function songSubtitle(song: Song | null): string {
  if (!song) return 'Chưa tải bài nhạc'
  return `${song.title} · ${Math.round(song.bpm)} BPM · ${song.timeSignature.join('/')} · ${song.notes.length} nốt · ${HAND_SOURCE_LABEL[song.handSource]}`
}

export default function HomePage() {
  const audio = usePianoAudio()
  const mic = useMicrophone()
  const loader = useSongLoader()
  const { song } = loader
  const player = useMidiPlayer(song)
  const notes = song?.notes ?? NO_NOTES
  const practice = usePractice(notes, player.duration)
  const [feedbackSound, setFeedbackSound] = useState(true)
  const [keySound, setKeySound] = useState(true)
  const { submitKey, ignoreAppSound } = practice
  const { noteOn, noteOff } = audio
  const onMidiNote = useCallback(
    (message: MidiNoteMessage) => {
      if (message.type === 'off') noteOff(message.midi)
      else if (keySound) noteOn(message.midi, message.velocity)
      submitKey(message)
    },
    [keySound, noteOn, noteOff, submitKey],
  )
  const midi = useMidiInput(onMidiNote)
  const onScreenKeyDown = useCallback(
    (key: number) => {
      ignoreAppSound()
      noteOn(key)
    },
    [ignoreAppSound, noteOn],
  )
  const onScreenKeyUp = useCallback(
    (key: number) => {
      ignoreAppSound()
      noteOff(key)
    },
    [ignoreAppSound, noteOff],
  )
  const analysis = useAudioAnalysis(mic.status === 'on', practice.submitDetection)
  const [rangeId, setRangeId] = useState(KEY_RANGE_PRESETS[0].id)
  const range = useMemo(
    () => (KEY_RANGE_PRESETS.find((p) => p.id === rangeId) ?? KEY_RANGE_PRESETS[0]).range,
    [rangeId],
  )
  const [pixelsPerSecond, setPixelsPerSecond] = useState(DEFAULT_PIXELS_PER_SECOND)

  const { loadUrl } = loader
  useEffect(() => {
    void loadUrl(SAMPLE_SONG_URL)
  }, [loadUrl])

  // Phím Space: phát / tạm dừng / tiếp tục (trừ khi đang thao tác trên control khác).
  const { toggle } = player
  // Khi luyện tập, bài chỉ tiến theo nốt người dùng đánh nên không phát tự động.
  const canPlay = Boolean(song) && audio.status === 'ready' && !practice.active
  useEffect(() => {
    if (!canPlay) return
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      const target = e.target as HTMLElement | null
      if (target?.closest('button, input, select, textarea, [role=slider]')) return
      e.preventDefault()
      toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canPlay, toggle])

  const playbackGuide = useNoteGuide(notes, player.currentTime)
  const guide = practice.active ? practice.guide : playbackGuide
  const { feedback } = practice.snapshot
  const verdict = practice.active ? feedback?.verdict : undefined
  const feedbackId = feedback?.id
  useEffect(() => {
    if (!feedbackSound || (verdict !== 'correct' && verdict !== 'wrong')) return
    pianoSampler.playSamples((sampleRate) => createFeedbackSamples(verdict, sampleRate))
    // Chỉ phát khi có lần đánh mới, không phát lại khi đổi cài đặt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedbackId])
  const flash = useMemo(() => (practice.active ? flashFor(feedback) : null), [practice.active, feedback])
  const currentTime = practice.active ? practice.time : player.currentTime
  /** Bật thiết bị đang chọn và tắt thiết bị kia để hai nguồn không lẫn nhau. */
  const activateSource = (source: InputSource) => {
    if (source === 'midi') {
      mic.stop()
      midi.start()
    } else {
      midi.stop()
      mic.start()
    }
  }
  const changeSource = (source: InputSource) => {
    practice.setSource(source)
    if (practice.active || source === 'midi') activateSource(source)
    else midi.stop()
  }
  const startPractice = () => {
    // Bật âm thanh ngay trong thao tác bấm nút; sự kiện MIDI không được trình duyệt coi là thao tác người dùng.
    pianoSampler.ensureAudioStarted().catch((err: unknown) => console.error('Không thể bật âm thanh', err))
    player.pause()
    activateSource(practice.source)
    practice.start()
  }
  const seek = practice.active ? practice.seek : player.seek
  const stopPractice = () => {
    player.seek(practice.time)
    practice.stop()
  }
  const beatSeconds = song ? (60 / song.bpm) * (4 / song.timeSignature[1]) : undefined
  const error = loader.error ?? player.error

  return (
    <div className="flex h-full flex-col bg-surface-950">
      <Toolbar
        title={appConfig.appName}
        subtitle={loader.status === 'loading' ? 'Đang tải bài nhạc…' : songSubtitle(song)}
        actions={
          <>
            <MicrophoneControl
              status={mic.status}
              deviceLabel={mic.deviceLabel}
              rms={mic.level.rms}
              peak={mic.level.peak}
              onToggle={mic.toggle}
            />
            <KeyRangeSelector value={rangeId} onChange={setRangeId} />
            <AudioStatus status={audio.status} error={audio.error} onRetry={audio.retry} />
          </>
        }
      >
        <SongControls
          loading={loader.status === 'loading'}
          onOpenFile={(f) => void loader.loadFile(f)}
          onLoadSample={() => void loadUrl(SAMPLE_SONG_URL)}
        />
        <TransportControls
          state={player.state}
          disabled={!canPlay}
          rate={player.rate}
          volume={player.volume}
          onToggle={player.toggle}
          onRestart={() => void player.restart()}
          onRateChange={player.setRate}
          onVolumeChange={player.setVolume}
        />
      </Toolbar>
      {error && (
        <div role="alert" className="border-b border-red-900 bg-red-950/60 px-4 py-1.5 text-xs text-red-300">
          {error}
        </div>
      )}
      {mic.error && (
        <div
          role="alert"
          data-testid="mic-error"
          className="flex items-center gap-3 border-b border-amber-900 bg-amber-950/50 px-4 py-1.5 text-xs text-amber-200"
        >
          <span>{mic.error}</span>
          {mic.status !== 'unavailable' && (
            <button
              type="button"
              onClick={mic.toggle}
              className="rounded border border-amber-400/50 px-2 py-0.5 hover:bg-amber-400/10"
            >
              Thử lại
            </button>
          )}
        </div>
      )}
      {practice.source === 'midi' && midi.error && (
        <div role="alert" className="border-b border-amber-900 bg-amber-950/50 px-4 py-1.5 text-xs text-amber-200">
          {midi.error}
        </div>
      )}
      <PracticePanel
        active={practice.active}
        available={practice.available}
        source={practice.source}
        hand={practice.hand}
        snapshot={practice.snapshot}
        inputStatus={
          practice.source === 'midi' && (
            <MidiStatus status={midi.status} devices={midi.devices} error={midi.error} onConnect={midi.start} />
          )
        }
        onStart={startPractice}
        onStop={stopPractice}
        onSourceChange={changeSource}
        onHandChange={practice.setHand}
        feedbackSound={feedbackSound}
        onFeedbackSoundChange={setFeedbackSound}
        keySound={keySound}
        onKeySoundChange={setKeySound}
        onPrevious={practice.previous}
        onSkip={practice.skip}
        onRestart={practice.restart}
      />
      <NoteInfoPanel current={guide.current} upcoming={guide.upcoming} emphasized={practice.active}>
        {practice.active && <PracticeFeedbackView snapshot={practice.snapshot} />}
      </NoteInfoPanel>
      {mic.status === 'on' && <AnalysisPanel analysis={analysis} />}
      <Panel label="Piano Roll" className="min-h-0 flex-1 bg-surface-950">
        {song ? (
          <PianoRoll
            notes={notes}
            range={range}
            currentTime={currentTime}
            duration={player.duration}
            pixelsPerSecond={pixelsPerSecond}
            beatSeconds={beatSeconds}
            beatsPerBar={song.timeSignature[0]}
            onScrollTime={seek}
            onZoomChange={setPixelsPerSecond}
          />
        ) : (
          <EmptyState
            message={loader.status === 'loading' ? 'Đang tải bài nhạc…' : 'Mở một file MIDI hoặc chọn “Bài mẫu”'}
          />
        )}
      </Panel>
      <Panel label="Bàn phím Piano" className="h-40 shrink-0 border-t-4 border-red-900/80 bg-surface-900">
        <PianoKeyboard
          range={range}
          requestedKeys={guide.requestedKeys}
          activeKeys={midi.pressedKeys}
          flash={flash}
          onKeyDown={onScreenKeyDown}
          onKeyUp={onScreenKeyUp}
        />
      </Panel>
      <ProgressBar currentTime={currentTime} duration={player.duration} onSeek={seek} />
    </div>
  )
}
