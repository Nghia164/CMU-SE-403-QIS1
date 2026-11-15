import { defineConfig, devices } from '@playwright/test';

/**
 * E2E cần backend đang chạy (SEED_DEMO=true, kho RAM) và web đã build:
 *   cd backend && MEDIA_BASE_URL=http://localhost:9000/fake-r2 SEED_DEMO=true AI_STEP_DELAY=300ms go run ./cmd/api
 *   cd frontend/landing && npm run build && npm start -- -p 3001
 *   npm run e2e
 * Cổng 3001 nằm trong ALLOWED_ORIGINS mặc định của backend (cổng 3000 có thể bị Windows giữ chỗ).
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3001',
    locale: 'vi-VN',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
    // H8: Firefox cho kiểm thử trợ năng và giao diện (WebKit/Safari chưa tải được trên máy này)
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testMatch: /(a11y|design)\.spec\.ts/ },
  ],
});
