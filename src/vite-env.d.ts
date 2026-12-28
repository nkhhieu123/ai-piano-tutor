/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string
  readonly VITE_PIANO_SAMPLE_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
