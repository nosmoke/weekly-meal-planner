import { defineConfig, devices } from '@playwright/test'

/**
 * בדיקות מקצה לקצה (DESIGN §12): האפליקציה האמיתית מול ה-Emulators של Firebase.
 * מריצים עם `npm run test:e2e`, שמרים את ה-Emulators ואת שרת הפיתוח.
 */
const PORT = 5174

// CI מחלק את הבדיקות לכמה מכונות במקביל (PW_SHARD=1/4), לכל אחת Emulators משלה
const shard = /^(\d+)\/(\d+)$/.exec(process.env.PW_SHARD ?? '')

export default defineConfig({
  testDir: 'tests/e2e',
  // כל הבדיקות חולקות Emulator אחד ומנקות אותו לפני כל בדיקה, לכן ברצף (worker אחד).
  // fullyParallel רק כדי שהחלוקה למכונות תהיה לפי בדיקה ולא לפי קובץ, וכך שווה יותר
  workers: 1,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  shard: shard ? { current: Number(shard[1]), total: Number(shard[2]) } : null,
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
