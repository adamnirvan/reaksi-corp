import { defineConfig, devices } from '@playwright/test';

const TEST_DB_URL =
  'postgresql://reaksi_app:axFxDrMYfqLiy+kyEfSoEufSyScp9tgZewFYTUNKBF0=@localhost:5433/reaksi_corp_test?schema=public';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3100',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'npm run start:prod --workspace=@reaksi-corp/api',
      cwd: '../..',
      url: 'http://127.0.0.1:3101/api/docs-json',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: '3101',
        CORS_ORIGIN: 'http://127.0.0.1:3100,http://localhost:3100',
        DATABASE_URL: TEST_DB_URL,
        JWT_SECRET:
          'LztBxUPBHStHT7d2G4rxb/zFWME8BScJKg1p0rz6apDKYpxXwhJdImDW8l8n7uKk',
        JWT_EXPIRES_IN: '1d',
        AI_SERVICE_URL: 'http://127.0.0.1:8010',
      },
    },
    {
      command:
        'npx next build && npx next start --port 3100 --hostname 127.0.0.1',
      url: 'http://127.0.0.1:3100/login',
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NEXT_PUBLIC_API_URL: 'http://127.0.0.1:3101/api/v1',
      },
    },
  ],
});
