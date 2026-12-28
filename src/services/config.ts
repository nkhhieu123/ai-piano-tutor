/**
 * Cấu hình ứng dụng đọc từ biến môi trường Vite (VITE_*).
 * Xem .env.example để biết các biến được hỗ trợ.
 */
export const appConfig = {
  appName: import.meta.env.VITE_APP_NAME ?? 'AI Piano Tutor',
  mode: import.meta.env.MODE,
} as const
