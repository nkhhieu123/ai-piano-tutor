import { appConfig } from '../services/config'

export default function HomePage() {
  return (
    <main className="flex h-full items-center justify-center">
      <div className="text-center">
        <h1 className="text-3xl font-semibold text-white">{appConfig.appName}</h1>
        <p className="mt-2 text-slate-400">Môi trường: {appConfig.mode}</p>
      </div>
    </main>
  )
}
