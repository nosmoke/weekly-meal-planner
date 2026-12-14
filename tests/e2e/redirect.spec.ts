import { expect, test, type Page } from '@playwright/test'
import { allowUser, GUY, resetEmulators, signInToWeek, uidOf } from './helpers'

// v2.14.0: כניסה בהעברת עמוד, כשאין חלון קופץ: מאייקון במסך הבית, או כשהחלון נחסם (DESIGN §3.3)

const PROJECT = 'demo-weekly-meal-planner'
const AUTH = 'http://127.0.0.1:9099'

test.beforeEach(resetEmulators)

type Provider = 'google' | 'microsoft'
type EmulatorWindow = {
  __emulatorPopupAccount: (p: string, e: string, n: string, v: boolean) => void
  __emulatorBlockPopups: () => void
}

async function popupAccount(page: Page, provider: Provider, email: string, verified: boolean) {
  await page.evaluate(
    ([p, e, v]) =>
      (window as unknown as EmulatorWindow).__emulatorPopupAccount(
        p as string,
        e as string,
        e as string,
        v as boolean,
      ),
    [provider, email, verified] as const,
  )
}

/** פותח את מסך הכניסה. homeScreen: כמו אפליקציה שנפתחה מאייקון במסך הבית של אייפון */
async function openSignIn(page: Page, homeScreen: boolean) {
  if (homeScreen) {
    await page.addInitScript(() =>
      Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }),
    )
  }
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.goto('')
  await expect(page.getByRole('button', { name: 'התחברות עם Google' })).toBeVisible()
}

/** לוחץ על כפתור כניסה ומחכה שהדף ייטען מחדש, כמו בחזרה מהספק */
async function clickAndReturn(page: Page, name: string) {
  const reloaded = page.waitForEvent('load')
  await page.getByRole('button', { name }).click()
  await reloaded
}

async function providersOf(email: string): Promise<string[]> {
  const r = await fetch(
    `${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:lookup`,
    {
      method: 'POST',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: [email] }),
    },
  )
  const { users } = (await r.json()) as {
    users?: { providerUserInfo?: { providerId: string }[] }[]
  }
  return (users?.[0]?.providerUserInfo ?? []).map((p) => p.providerId).sort()
}

test(
  'from a home screen icon, signing in goes to the provider and back instead of a popup',
  { tag: '@v2.14.0' },
  async ({ page }) => {
    await allowUser(GUY.email)
    await openSignIn(page, true)
    await popupAccount(page, 'google', GUY.email, true)
    await clickAndReturn(page, 'התחברות עם Google')
    await expect(page.locator('.days')).toBeVisible()
  },
)

test(
  'when the browser blocks the popup, signing in falls back to going to the provider and back',
  { tag: '@v2.14.0' },
  async ({ page }) => {
    await allowUser(GUY.email)
    await openSignIn(page, false)
    await popupAccount(page, 'google', GUY.email, true)
    await page.evaluate(() => (window as unknown as EmulatorWindow).__emulatorBlockPopups())
    await clickAndReturn(page, 'התחברות עם Google')
    await expect(page.locator('.days')).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  },
)

test(
  'from a home screen icon, Microsoft with the email of a Google account still connects both',
  { tag: '@v2.14.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const uid = await uidOf(GUY.email)

    const phone = await browser.newPage()
    await openSignIn(phone, true)
    await popupAccount(phone, 'microsoft', GUY.email, false)
    await clickAndReturn(phone, 'התחברות עם Microsoft')

    // אחרי החזרה: הבקשה להתחבר עם Google, ורק הכפתור שלו
    await expect(phone.getByRole('status')).toContainText('כבר נכנסת עם המייל הזה דרך Google')
    await expect(phone.getByRole('button', { name: 'התחברות עם Microsoft' })).toHaveCount(0)

    await popupAccount(phone, 'google', GUY.email, true)
    await clickAndReturn(phone, 'התחברות עם Google')
    await expect(phone.locator('.days')).toBeVisible()
    await expect.poll(() => providersOf(GUY.email)).toEqual(['google.com', 'microsoft.com'])
    expect(await uidOf(GUY.email)).toBe(uid)
  },
)
