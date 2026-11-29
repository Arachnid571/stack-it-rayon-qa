import { defineConfig } from '@playwright/test';

try { process.loadEnvFile(); } catch (error) { if (error.code !== 'ENOENT') throw error; }

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 240_000,
  expect: { timeout: 20_000 },
  reporter: [
    ['./redact-reporter.js'],
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['json', { outputFile: 'reports/results.json' }]
  ],
  use: {
    baseURL: process.env.BASE_URL || 'https://demo.app.stack-it.ru',
    browserName: 'chromium',
    channel: process.env.BROWSER_CHANNEL || undefined,
    viewport: { width: 1440, height: 1000 },
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
    trace: 'off',
    screenshot: 'only-on-failure',
    video: 'off'
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.js/, use: { screenshot: 'off' } },
    {
      name: 'district', testMatch: /district\.spec\.js/,
      dependencies: ['setup'], use: { storageState: '.auth/user.json' }
    }
  ]
});
