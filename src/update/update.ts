/**
 * עדכון גרסה (DESIGN §3.1, v2.2.0). באייפון ובאייפד, באפליקציה שבמסך הבית, אין כפתור
 * רענון, והאפליקציה חוזרת מהרקע בלי טעינה מחדש. לכן האפליקציה בודקת בעצמה אם יש גרסה
 * חדשה, מציגה הודעה, ולחיצה עליה מחליפה את הגרסה בוודאות.
 */

/** הקובץ שנוצר בכל build עם מספר הגרסה. לא נשמר במטמון של ה-service worker */
export const VERSION_FILE = 'version.json'

/** כל כמה זמן בודקים, כשהאפליקציה פתוחה ומוצגת */
export const CHECK_EVERY_MS = 15 * 60 * 1000

/** הפרמטר שמונע טעינה מהמטמון בעדכון בכוח. מוסר מהכתובת אחרי הטעינה */
export const BUST_PARAM = 'updated'

/** יש גרסה חדשה כשהגרסה שבשרת שונה מזו שרצה. גרסה לא תקינה או ריקה: לא */
export function isUpdateAvailable(remote: unknown, current: string): boolean {
  if (!remote || typeof remote !== 'object') return false
  const version = (remote as { version?: unknown }).version
  return typeof version === 'string' && /^\d+\.\d+\.\d+/.test(version) && version !== current
}

/** הכתובת לטעינה מחדש בעדכון בכוח: אותו דף ואותו מסך, עם פרמטר שעוקף מטמון */
export function bustedUrl(href: string, now: number): string {
  const url = new URL(href)
  url.searchParams.set(BUST_PARAM, String(now))
  return url.toString()
}

/** הכתובת בלי פרמטר העדכון, אם הוא שם */
export function cleanUrl(href: string): string | undefined {
  const url = new URL(href)
  if (!url.searchParams.has(BUST_PARAM)) return undefined
  url.searchParams.delete(BUST_PARAM)
  return url.toString()
}

/** מה שרואים בשרת עכשיו. שגיאה או תשובה לא תקינה: undefined */
export async function fetchRemoteVersion(base: string): Promise<unknown> {
  try {
    // הפרמטר עוקף גם את המטמון של ה-CDN של GitHub Pages
    const response = await fetch(`${base}${VERSION_FILE}?t=${Date.now()}`, { cache: 'no-store' })
    if (!response.ok) return undefined
    return await response.json()
  } catch {
    return undefined
  }
}

function wait<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  return Promise.race([promise, new Promise<undefined>((r) => setTimeout(() => r(undefined), ms))])
}

/** מחכה ל-service worker חדש שסיים להתקין */
function installedWorker(reg: ServiceWorkerRegistration): Promise<ServiceWorker> {
  return new Promise((resolve) => {
    const watch = (worker: ServiceWorker | null) => {
      if (!worker) return
      if (worker.state === 'installed') resolve(worker)
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed') resolve(worker)
      })
    }
    if (reg.waiting) resolve(reg.waiting)
    watch(reg.installing)
    reg.addEventListener('updatefound', () => watch(reg.installing))
  })
}

/**
 * מחליף לגרסה החדשה. קודם בדרך הרגילה: ה-service worker החדש נכנס לפעולה והדף נטען
 * מחדש. אם זה לא קורה תוך כמה שניות, בכוח: מסירים את ה-service worker ואת המטמונים
 * שלו (לא את הנתונים של Firestore), וטוענים מחדש בלי מטמון. כך הלחיצה תמיד מעדכנת.
 */
export async function applyUpdate(): Promise<void> {
  const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : undefined
  try {
    const reg = await sw?.getRegistration()
    if (sw && reg) {
      await wait(
        reg.update().catch(() => undefined),
        5000,
      )
      const worker = await wait(installedWorker(reg), 8000)
      if (worker) {
        const changed = wait(
          new Promise<true>((resolve) =>
            sw.addEventListener('controllerchange', () => resolve(true), { once: true }),
          ),
          4000,
        )
        worker.postMessage({ type: 'SKIP_WAITING' })
        if (await changed) {
          window.location.reload()
          return
        }
      }
    }
  } catch (error) {
    console.error(error)
  }
  await forceReload()
}

async function forceReload(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(regs.map((r) => r.unregister()))
    }
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.map((k) => caches.delete(k)))
    }
  } catch (error) {
    console.error(error)
  }
  window.location.replace(bustedUrl(window.location.href, Date.now()))
}
