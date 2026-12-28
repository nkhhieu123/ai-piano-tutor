import Toolbar from '../components/layout/Toolbar'
import { appConfig } from '../services/config'

export default function HomePage() {
  return (
    <div className="flex h-full flex-col bg-surface-950">
      <Toolbar title={appConfig.appName} subtitle="Chưa tải bài nhạc" />
    </div>
  )
}
