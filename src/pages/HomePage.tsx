import { useMemo, useState } from 'react'
import AudioStatus from '../components/AudioStatus'
import KeyRangeSelector from '../components/keyboard/KeyRangeSelector'
import PianoKeyboard from '../components/keyboard/PianoKeyboard'
import Panel from '../components/layout/Panel'
import Toolbar from '../components/layout/Toolbar'
import NoteInfoPanel from '../components/NoteInfoPanel'
import PianoRoll from '../components/pianoRoll/PianoRoll'
import { DEFAULT_PIXELS_PER_SECOND } from '../components/pianoRoll/pianoRollRenderer'
import ProgressBar from '../components/ProgressBar'
import { useNoteGuide } from '../hooks/useNoteGuide'
import { usePianoAudio } from '../hooks/usePianoAudio'
import { appConfig } from '../services/config'
import { KEY_RANGE_PRESETS } from '../services/music/keyboardLayout'
import type { NoteEvent } from '../types'

const NO_NOTES: readonly NoteEvent[] = []

export default function HomePage() {
  const audio = usePianoAudio()
  const [rangeId, setRangeId] = useState(KEY_RANGE_PRESETS[0].id)
  const range = useMemo(
    () => (KEY_RANGE_PRESETS.find((p) => p.id === rangeId) ?? KEY_RANGE_PRESETS[0]).range,
    [rangeId],
  )
  const [pixelsPerSecond, setPixelsPerSecond] = useState(DEFAULT_PIXELS_PER_SECOND)
  const [viewTime, setViewTime] = useState(0)

  // Bài nhạc được nạp từ MIDI (Task 1.5).
  const notes = NO_NOTES
  const duration = 0
  const guide = useNoteGuide(notes, viewTime)

  return (
    <div className="flex h-full flex-col bg-surface-950">
      <Toolbar
        title={appConfig.appName}
        subtitle="Chưa tải bài nhạc"
        actions={
          <>
            <KeyRangeSelector value={rangeId} onChange={setRangeId} />
            <AudioStatus status={audio.status} error={audio.error} onRetry={audio.retry} />
          </>
        }
      />
      <NoteInfoPanel current={guide.current} upcoming={guide.upcoming} />
      <Panel label="Piano Roll" className="min-h-0 flex-1 bg-surface-950">
        <PianoRoll
          notes={notes}
          range={range}
          currentTime={viewTime}
          duration={duration}
          pixelsPerSecond={pixelsPerSecond}
          onScrollTime={setViewTime}
          onZoomChange={setPixelsPerSecond}
        />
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
