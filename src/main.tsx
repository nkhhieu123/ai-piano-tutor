import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

if (import.meta.env.DEV) {
  // Công cụ chẩn đoán chỉ có ở môi trường dev (không có trong bản build).
  void Promise.all([import('./services/audio/pianoSampler'), import('./services/audio/microphone')]).then(
    ([{ pianoSampler }, { microphone }]) => {
      ;(window as unknown as Record<string, unknown>).__pianoTutor = { pianoSampler, microphone }
    },
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
