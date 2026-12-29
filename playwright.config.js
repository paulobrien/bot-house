import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 45_000 },
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL: 'http://localhost:4174',
    // The room then starts paused, so a computer without a graphics card can keep up.
    contextOptions: { reducedMotion: 'reduce' },
    // Set to "chrome" to use the Chrome on this computer in place of Playwright's own browser.
    channel: process.env.PLAYWRIGHT_CHANNEL,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    permissions: ['clipboard-read', 'clipboard-write'],
  },
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4174' },
})
