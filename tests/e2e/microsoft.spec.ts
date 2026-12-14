import { expect, test, type Page } from '@playwright/test'
import { allowUser, GUY, resetEmulators, signInToWeek, uidOf } from './helpers'

// v2.12.0: התחברות עם Microsoft, אימות מייל, וחיבור לחשבון Google עם אותו מייל (DESIGN §3, §6)

const PROJECT = 'demo-weekly-meal-planner'
const AUTH = 'http://127.0.0.1:9099'

test.beforeEach(resetEmulators)

type Provider = 'google' | 'microsoft'

/** קובע איזה חשבון "החלון" של הספק יחזיר (window.__emulatorPopupAccount, רק מול האמולטור) */
async function popupAccount(page: Page, provider: Provider, email: string, verified: boolean) {
  await page.evaluate(
    ([p, e, v]) =>
      (
        window as unknown as {
          __emulatorPopupAccount: (p: string, e: string, n: string, v: boolean) => void
        }
      ).__emulatorPopupAccount(p as string, e as string, e as string, v as boolean),
    [provider, email, verified] as const,
  )
}

async function openSignIn(page: Page) {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.goto('')
  await expect(page.getByRole('button', { name: 'התחברות עם Microsoft' })).toBeVisible()
}

/** מאשר את מייל האימות האחרון שנשלח לכתובת, כמו לחיצה על הקישור שבמייל */
async function clickVerificationLink(email: string) {
  const r = await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)
  const { oobCodes } = (await r.json()) as {
    oobCodes: { email: string; requestType: string; oobLink: string }[]
  }
  const code = oobCodes.findLast((c) => c.email === email && c.requestType === 'VERIFY_EMAIL')
  if (!code) throw new Error('no verification email')
  const applied = await fetch(code.oobLink)
  if (!applied.ok) throw new Error(`verify failed: ${applied.status}`)
}

/** הספקים שמחוברים לחשבון של המייל */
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
  'Microsoft sign-in with an unverified email asks to verify it first, then opens the app',
  { tag: '@v2.12.0' },
  async ({ page }) => {
    const email = 'guy@outlook.com'
    await allowUser(email)
    await openSignIn(page)
    await popupAccount(page, 'microsoft', email, false)
    await page.getByRole('button', { name: 'התחברות עם Microsoft' }).click()

    await expect(page.getByRole('heading', { name: 'אימות כתובת המייל' })).toBeVisible()
    await expect(page.getByText(email).first()).toBeVisible()

    // לפני האימות אי אפשר להמשיך
    await page.getByRole('button', { name: 'אימתתי, להמשיך' }).click()
    await expect(page.getByRole('alert')).toHaveText(
      'המייל עדיין לא אומת. לחצו על הקישור שבמייל ונסו שוב.',
    )

    await page.getByRole('button', { name: 'שליחת מייל אימות' }).click()
    await expect(page.getByRole('status')).toContainText(`נשלח מייל אימות ל-${email}`)
    await clickVerificationLink(email)

    await page.getByRole('button', { name: 'אימתתי, להמשיך' }).click()
    await expect(page.locator('.days')).toBeVisible()
    expect(await providersOf(email)).toEqual(['microsoft.com'])

    // בכניסה הבאה המייל כבר מאומת
    await page.reload()
    await expect(page.locator('.days')).toBeVisible()
  },
)

test(
  'Microsoft with the email of a Google account connects both to the same account',
  { tag: '@v2.12.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const uid = await uidOf(GUY.email)

    const other = await browser.newPage()
    await openSignIn(other)
    await popupAccount(other, 'microsoft', GUY.email, false)
    await popupAccount(other, 'google', GUY.email, true)
    await other.getByRole('button', { name: 'התחברות עם Microsoft' }).click()

    await expect(other.getByRole('status')).toContainText('כבר נכנסת עם המייל הזה דרך Google')
    // רק הכפתור של Google נשאר
    await expect(other.getByRole('button', { name: 'התחברות עם Microsoft' })).toHaveCount(0)
    await other.getByRole('button', { name: 'התחברות עם Google' }).click()
    await expect(other.locator('.days')).toBeVisible()
    await expect.poll(() => providersOf(GUY.email)).toEqual(['google.com', 'microsoft.com'])
    expect(await uidOf(GUY.email)).toBe(uid)
    await other.close()

    // מעכשיו Microsoft לבד נכנס לאותו חשבון, בלי אימות
    const third = await browser.newPage()
    await openSignIn(third)
    await popupAccount(third, 'microsoft', GUY.email, false)
    await third.getByRole('button', { name: 'התחברות עם Microsoft' }).click()
    await expect(third.locator('.days')).toBeVisible()
    expect(await uidOf(GUY.email)).toBe(uid)
  },
)

test(
  'the link message can be dismissed, and both buttons come back',
  { tag: '@v2.12.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const other = await browser.newPage()
    await openSignIn(other)
    await popupAccount(other, 'microsoft', GUY.email, false)
    await other.getByRole('button', { name: 'התחברות עם Microsoft' }).click()
    await expect(other.getByRole('status')).toBeVisible()
    await other.getByRole('button', { name: 'ביטול' }).click()
    await expect(other.getByRole('status')).toHaveCount(0)
    await expect(other.getByRole('button', { name: 'התחברות עם Microsoft' })).toBeVisible()
    await expect(other.getByRole('button', { name: 'התחברות עם Google' })).toBeVisible()
  },
)
