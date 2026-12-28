import AudioStatus from '../components/AudioStatus'
import PianoKeyboard from '../components/keyboard/PianoKeyboard'
import EmptyState from '../components/layout/EmptyState'
import Panel from '../components/layout/Panel'
import Toolbar from '../components/layout/Toolbar'
import NoteInfoPanel from '../components/NoteInfoPanel'
import ProgressBar from '../components/ProgressBar'
import { usePianoAudio } from '../hooks/usePianoAudio'
import { appConfig } from '../services/config'
import { FULL_PIANO_RANGE } from '../services/music/keyboardLayout'

export default function HomePage() {
  const audio = usePianoAudio()

  return (
    <div className="flex h-full flex-col bg-surface-950">
      <Toolbar
        title={appConfig.appName}
        subtitle="Chưa tải bài nhạc"
        actions={
          <AudioStatus status={audio.status} error={audio.error} onRetry={audio.retry} />
        }
      />
      <NoteInfoPanel current={[]} upcoming={[]} />
      <Panel label="Piano Roll" className="min-h-0 flex-1 bg-surface-950">
        <EmptyState message="Chưa có bài nhạc để hiển thị" />
      </Panel>
      <Panel label="Bàn phím Piano" className="h-40 shrink-0 border-t-4 border-red-900/80 bg-surface-900">
        <PianoKeyboard range={FULL_PIANO_RANGE} onKeyDown={audio.noteOn} onKeyUp={audio.noteOff} />
      </Panel>
      <ProgressBar currentTime={0} duration={0} />
    </div>
  )
}
