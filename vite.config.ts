/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  base: '/weekly-meal-planner/',
  plugins: [
    react(),
    // v2.2.0: מספר הגרסה בקובץ נפרד, כדי שהאפליקציה תזהה שיש גרסה חדשה בשרת
    {
      name: 'version-file',
      apply: 'build',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify({ version: pkg.version }),
        })
      },
    },
    // PWA (DESIGN §3): התקנה למסך הבית, ומעטפת האפליקציה זמינה גם בלי רשת.
    // הנתונים עצמם זמינים בלי רשת דרך המטמון של Firestore.
    VitePWA({
      // v2.2.0: גרסה חדשה מחכה עד שהמשתמש לוחץ "לעדכן עכשיו" (DESIGN §3.1)
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'מתכנן ארוחות שבועי',
        short_name: 'ארוחות',
        description: 'בונים תפריט לשבוע ממאגר מאכלים, שומרים היסטוריה ומשתפים עם בני הבית.',
        lang: 'he',
        dir: 'rtl',
        start_url: '/weekly-meal-planner/',
        scope: '/weekly-meal-planner/',
        display: 'standalone',
        background_color: '#f7f5f0',
        theme_color: '#2f7d4f',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // v2.0.0: הצגת התראות בטלפון (DESIGN §5.9)
        importScripts: ['push-sw.js'],
        // הרקעים לא נטענים מראש: רק התמונה שבשימוש נשמרת, כשהיא נטענת
        globPatterns: ['**/*.{js,css,html,svg}', 'icons/*.png'],
        navigateFallback: 'index.html',
        // מדיניות הפרטיות היא דף נפרד, שחייב להיפתח כמו שהוא
        navigateFallbackDenylist: [/privacy\.html$/],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/backgrounds/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'backgrounds',
              expiration: { maxEntries: 16 },
            },
          },
          {
            urlPattern: ({ url }) =>
              url.origin === 'https://fonts.googleapis.com' ||
              url.origin === 'https://fonts.gstatic.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'fonts', expiration: { maxEntries: 16 } },
          },
        ],
      },
    }),
  ],
  build: {
    // Firestore לבדו שוקל כ-250kB (gzip). פיצול חבילות יבוצע בליטוש של v1.0.0.
    chunkSizeWarningLimit: 1000,
  },
  define: {
    // בפיתוח מקומי מוצג "dev", ובבנייה מספר הגרסה מתוך package.json (DESIGN §10)
    __APP_VERSION__: JSON.stringify(command === 'serve' ? 'dev' : pkg.version),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}))
