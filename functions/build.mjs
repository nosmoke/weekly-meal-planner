// בונה את הפונקציות לקובץ אחד, כולל הקוד המשותף מ-src של האפליקציה (DESIGN §5.9)
import { build } from 'esbuild'

await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  outfile: 'lib/index.js',
  // מותקנים בענן לפי package.json
  external: ['firebase-admin', 'firebase-functions', 'nodemailer'],
  logLevel: 'info',
  // המייל מופעל רק כשסודות ה-SMTP קיימים (functions.yml בודק ומגדיר EMAIL_ENABLED).
  // בלי הסודות הפריסה הייתה נכשלת, ולכן הם לא נקשרים לפונקציה בכלל
  define: { __EMAIL_ENABLED__: JSON.stringify(process.env.EMAIL_ENABLED === 'true') },
})
