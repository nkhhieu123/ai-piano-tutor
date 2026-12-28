import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// Tìm theo role trên 88 phím khá chậm trong jsdom; 1 giây mặc định dễ hết giờ khi máy tải nặng.
configure({ asyncUtilTimeout: 5000 })
