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
})
