import type { ManifestOptions } from 'vite-plugin-pwa'

/**
 * פרטי ההתקנה למסך הבית (DESIGN §3).
 * ה-id הוא שם בלי לוכסן (v2.27.2): בלעדיו, לחיצה על נגן המוזיקה במסך הנעילה של האייפון
 * עלולה לפתוח את האפליקציה הזו במקום את זו שמנגנת (WebKit bug 267810). לא לשנות אותו:
 * מכשירים מזהים לפיו את האפליקציה המותקנת.
 */
export const manifest = {
  id: 'weekly-meal-planner',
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
} satisfies Partial<ManifestOptions>
