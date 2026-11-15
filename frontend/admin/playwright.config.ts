import { defineConfig, devices } from '@playwright/test';

/**
 * E2E Admin cần backend mới khởi động (SEED_DEMO=true, kho RAM) và Admin đã build:
 *   cd backend && SEED_DEMO=true go run ./cmd/api
 *   cd frontend/admin && npm run build && npm start        (cổng 3001, nằm trong ALLOWED_ORIGINS mặc định)
 *   npm run e2e
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3001', locale: 'vi-VN', trace: 'retain-on-failure' },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }],
});
