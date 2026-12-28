import { appConfig } from '../services/config'

export default function HomePage() {
  return (
    <div className="flex h-full flex-col bg-surface-950">
      <h1 className="p-4 text-sm font-semibold text-white">{appConfig.appName}</h1>
    </div>
  )
}
