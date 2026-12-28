import { defineConfig, devices } from '@playwright/test'

// End-to-end tests for Tallyward.
// They drive the Vite dev server in Chromium only (desktop at 1365 × 860; the phone checks
// at 390 × 844 override the viewport inside the spec).
//
// These tests were NOT run in the Freecode workspace where the app was built, because
// Playwright browsers are not installed there. To run them on your own machine:
//
//   npx playwright install chromium
//   npm run test:e2e
//
// The config starts `npm run dev` automatically and reuses a server already on port 5173.

const PORT = 5173
const baseURL = `http://127.0.0.1:${PORT}`

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /.*\.spec\.ts/,
  fullyParallel: true,
  forbidOnly: false,
  retries: 0,
  reporter: [['list']],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1365, height: 860 } },
    },
  ],
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: baseURL,
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
