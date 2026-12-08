import { defineConfig, devices } from '@playwright/test'

/**
 * בדיקות מקצה לקצה (DESIGN §12): האפליקציה האמיתית מול ה-Emulators של Firebase.
 * מריצים עם `npm run test:e2e`, שמרים את ה-Emulators ואת שרת הפיתוח.
 */
const PORT = 5174

export default defineConfig({
  testDir: 'tests/e2e',
  // כל הבדיקות חולקות Emulator אחד ומנקות אותו לפני כל בדיקה, לכן ברצף
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/weekly-meal-planner/`,
    locale: 'he-IL',
    timezoneId: 'Asia/Jerusalem',
    trace: process.env.CI ? 'retain-on-failure' : 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'mobile',
      use: {
        ...devices['Pixel 7'],
        // מקומית אפשר להפנות לדפדפן שכבר מותקן
        launchOptions: process.env.PW_CHROMIUM_PATH
          ? { executablePath: process.env.PW_CHROMIUM_PATH }
          : {},
      },
    },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/weekly-meal-planner/`,
    env: { VITE_USE_EMULATORS: 'true' },
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
