import { expect, test, type Page } from '@playwright/test'
import { GUY, resetEmulators, signInToWeek } from './helpers'

// v2.2.0: הודעה על גרסה חדשה, ולחיצה שמעדכנת בוודאות (DESIGN §3.1)

test.beforeEach(resetEmulators)

/** מה שהשרת מחזיר בקובץ הגרסה */
async function serveVersion(page: Page, version: string) {
  await page.unroute('**/version.json*')
  await page.route('**/version.json*', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ version }) }),
  )
}

const prompt = (page: Page) => page.locator('.update-prompt')

test('no prompt when the server has the same version', { tag: '@v2.2.0' }, async ({ page }) => {
  // בשרת הפיתוח הגרסה היא "dev", שאינה מספר גרסה
  await serveVersion(page, 'dev')
  await signInToWeek(page, GUY.email, GUY.name)
  await page.waitForTimeout(500)
  await expect(prompt(page)).toHaveCount(0)
})

test('shows a prompt when a new version is out', { tag: '@v2.2.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await expect(prompt(page)).toHaveCount(0)

  // גרסה חדשה עלתה. האפליקציה חוזרת מהרקע ובודקת
  await serveVersion(page, '9.9.9')
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(prompt(page)).toContainText('יש גרסה חדשה של האפליקציה')

  // "אחר כך" סוגר, וההודעה חוזרת בפעם הבאה שהאפליקציה חוזרת מהרקע
  await prompt(page).getByRole('button', { name: 'אחר כך' }).click()
  await expect(prompt(page)).toHaveCount(0)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(prompt(page)).toBeVisible()
})

test('tapping update reloads without caches', { tag: '@v2.2.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await page.evaluate(async () => {
    window.location.hash = '#/foods'
    ;(window as unknown as { __old: boolean }).__old = true
    const cache = await caches.open('workbox-precache-test')
    await cache.put('/weekly-meal-planner/old.js', new Response('old'))
  })
  await serveVersion(page, '9.9.9')
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

  await prompt(page).getByRole('button', { name: 'לעדכן עכשיו' }).click()
  // הדף נטען מחדש, באותו מסך, והפרמטר שעקף את המטמון הוסר מהכתובת
  // בזמן הניווט אין דף להריץ בו קוד: נחשב עדיין כדף הישן
  await expect
    .poll(() =>
      page
        .evaluate(() => (window as unknown as { __old?: boolean }).__old)
        .catch(() => true as const),
    )
    .toBeUndefined()
  await expect(page.getByText('62 מאכלים')).toBeVisible()
  await expect.poll(() => page.url()).not.toContain('updated=')
  expect(page.url()).toContain('#/foods')
  expect(await page.evaluate(() => caches.keys())).not.toContain('workbox-precache-test')

  // אחרי העדכון השרת והאפליקציה באותה גרסה: אין הודעה
  await serveVersion(page, 'dev')
  await page.reload()
  await expect(page.getByText('62 מאכלים')).toBeVisible()
  await expect(prompt(page)).toHaveCount(0)
})
