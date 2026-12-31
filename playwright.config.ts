import { defineConfig, devices } from '@playwright/test';

/**
 * With BROWSER_CHANNEL=msedge the browser of the PC is used, without downloading any. The four phones are
 * iPhones, so the CI also plays with WebKit, that is what they have inside.
 */
const channel = process.env['BROWSER_CHANNEL'];
const baseURL = 'http://localhost:4320';
const iPhone = devices['iPhone 15'];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...iPhone, browserName: 'chromium', channel } },
    ...(channel ? [] : [{ name: 'iphone', use: iPhone }]),
  ],
  webServer: {
    // The files that npm run build:demo left, so what is tested is what gets used.
    command: 'npx vite preview --outDir dist/demo/browser --port 4320 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
});
