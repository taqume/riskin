import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: process.env.WEB_URL ?? 'http://localhost:5173',
    screenshot: 'only-on-failure',
    trace: 'off',
  },
})
