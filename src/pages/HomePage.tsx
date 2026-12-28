import EmptyState from '../components/layout/EmptyState'
import Panel from '../components/layout/Panel'
import Toolbar from '../components/layout/Toolbar'
import { appConfig } from '../services/config'

export default function HomePage() {
  return (
    <div className="flex h-full flex-col bg-surface-950">
      <Toolbar title={appConfig.appName} subtitle="Chưa tải bài nhạc" />
      <Panel label="Piano Roll" className="min-h-0 flex-1 bg-surface-950">
        <EmptyState message="Chưa có bài nhạc để hiển thị" />
      </Panel>
    </div>
  )
}
