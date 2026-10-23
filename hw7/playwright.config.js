import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: { browserName: 'chromium', channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL || undefined, headless: true },
  reporter: 'list'
});
