import { useMemo, useState } from 'react'
import AudioStatus from '../components/AudioStatus'
import KeyRangeSelector from '../components/keyboard/KeyRangeSelector'
import PianoKeyboard from '../components/keyboard/PianoKeyboard'
import EmptyState from '../components/layout/EmptyState'
import Panel from '../components/layout/Panel'
import Toolbar from '../components/layout/Toolbar'
import NoteInfoPanel from '../components/NoteInfoPanel'
import PianoRoll from '../components/pianoRoll/PianoRoll'
import { DEFAULT_PIXELS_PER_SECOND } from '../components/pianoRoll/pianoRollRenderer'
import ProgressBar from '../components/ProgressBar'
import SongControls from '../components/SongControls'
import { useNoteGuide } from '../hooks/useNoteGuide'
import { usePianoAudio } from '../hooks/usePianoAudio'
import { useSongLoader } from '../hooks/useSongLoader'
import { appConfig } from '../services/config'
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
  const loader = useSongLoader()
  const { song } = loader
  const [rangeId, setRangeId] = useState(KEY_RANGE_PRESETS[0].id)
  const range = useMemo(
    () => (KEY_RANGE_PRESETS.find((p) => p.id === rangeId) ?? KEY_RANGE_PRESETS[0]).range,
    [rangeId],
  )
  const [viewTime, setViewTime] = useState(0)
  const [pixelsPerSecond, setPixelsPerSecond] = useState(DEFAULT_PIXELS_PER_SECOND)

  const notes = song?.notes ?? NO_NOTES
  const guide = useNoteGuide(notes, viewTime)
  const beatSeconds = song ? (60 / song.bpm) * (4 / song.timeSignature[1]) : undefined
  const { error } = loader
  const duration = song?.duration ?? 0

  return (
    <div className="flex h-full flex-col bg-surface-950">
      <Toolbar
        title={appConfig.appName}
        subtitle={loader.status === 'loading' ? 'Đang tải bài nhạc…' : songSubtitle(song)}
        actions={
          <>
            <KeyRangeSelector value={rangeId} onChange={setRangeId} />
            <AudioStatus status={audio.status} error={audio.error} onRetry={audio.retry} />
          </>
        }
      >
        <SongControls
          loading={loader.status === 'loading'}
          onOpenFile={(f) => {
            setViewTime(0)
            void loader.loadFile(f)
          }}
        />
      </Toolbar>
      {error && (
        <div role="alert" className="border-b border-red-900 bg-red-950/60 px-4 py-1.5 text-xs text-red-300">
          {error}
        </div>
      )}
      <NoteInfoPanel current={guide.current} upcoming={guide.upcoming} />
      <Panel label="Piano Roll" className="min-h-0 flex-1 bg-surface-950">
        {song ? (
          <PianoRoll
            notes={notes}
            range={range}
            currentTime={viewTime}
            duration={duration}
            pixelsPerSecond={pixelsPerSecond}
            beatSeconds={beatSeconds}
            beatsPerBar={song.timeSignature[0]}
            onScrollTime={setViewTime}
            onZoomChange={setPixelsPerSecond}
          />
        ) : (
          <EmptyState
            message={loader.status === 'loading' ? 'Đang tải bài nhạc…' : 'Mở một file MIDI để bắt đầu'}
          />
        )}
      </Panel>
      <Panel label="Bàn phím Piano" className="h-40 shrink-0 border-t-4 border-red-900/80 bg-surface-900">
        <PianoKeyboard
          range={range}
          requestedKeys={guide.requestedKeys}
          onKeyDown={audio.noteOn}
          onKeyUp={audio.noteOff}
        />
      </Panel>
      <ProgressBar currentTime={viewTime} duration={duration} onSeek={setViewTime} />
    </div>
  )
}
