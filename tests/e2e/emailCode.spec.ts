import { expect, test, type Page } from '@playwright/test'
import { allowUser, GUY, resetEmulators, signInToWeek, uidOf } from './helpers'

// v2.17.0: כניסה עם קוד במייל (DESIGN §3.4). באמולטור הקוד נשמר גם ב-debugCode,
// והבדיקות קוראות אותו משם במקום מהמייל

const PROJECT = 'demo-weekly-meal-planner'
const FIRESTORE = 'http://127.0.0.1:8080'
const ADMIN = { Authorization: 'Bearer owner' }

test.beforeEach(resetEmulators)

async function codeFor(email: string): Promise<string> {
  const r = await fetch(
    `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/signinCodes/${encodeURIComponent(email)}`,
    { headers: ADMIN },
  )
  const doc = (await r.json()) as { fields?: { debugCode?: { stringValue: string } } }
  const code = doc.fields?.debugCode?.stringValue
  if (!code) throw new Error(`no code for ${email}`)
  return code
}

/** משנה את הזמן ששמור לקוד, כאילו עבר זמן */
async function shiftCode(email: string, fields: Record<string, number>) {
  const mask = Object.keys(fields)
    .map((f) => `updateMask.fieldPaths=${f}`)
    .join('&')
  const body = {
    fields: Object.fromEntries(
      Object.entries(fields).map(([k, v]) => [k, { integerValue: String(v) }]),
    ),
  }
  const r = await fetch(
    `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/signinCodes/${encodeURIComponent(email)}?${mask}`,
    {
      method: 'PATCH',
      headers: { ...ADMIN, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  )
  if (!r.ok) throw new Error(`shift failed: ${r.status}`)
}

async function requestCode(page: Page, email: string) {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.goto('')
  await page.getByRole('button', { name: 'כניסה עם קוד במייל' }).click()
  await page.getByLabel('כתובת המייל שלך').fill(email)
  await page.getByRole('button', { name: 'שליחת קוד' }).click()
  await expect(page.getByRole('status')).toContainText(`שלחנו קוד בן 6 ספרות ל-${email}`)
}

const wrongCode = (code: string) => (code === '000000' ? '111111' : '000000')

test('signs in with a code sent by email', { tag: '@v2.17.0' }, async ({ page }) => {
  const email = 'noa@outlook.com'
  await allowUser(email)
  await requestCode(page, email)
  await page.getByLabel('הקוד מהמייל').fill(await codeFor(email))
  await page.getByRole('button', { name: 'כניסה', exact: true }).click()
  await expect(page.locator('.days')).toBeVisible()
  // בלי מסך אימות מייל: הקוד הוכיח שהמייל שלה
  await page.reload()
  await expect(page.locator('.days')).toBeVisible()
})

test(
  'the code signs in to the same account as Google with that email',
  { tag: '@v2.17.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const uid = await uidOf(GUY.email)
    const phone = await browser.newPage()
    await requestCode(phone, GUY.email)
    await phone.getByLabel('הקוד מהמייל').fill(await codeFor(GUY.email))
    await phone.getByRole('button', { name: 'כניסה', exact: true }).click()
    await expect(phone.locator('.days')).toBeVisible()
    expect(await uidOf(GUY.email)).toBe(uid)
  },
)

test('only emails that are allowed get a code', { tag: '@v2.17.0' }, async ({ page }) => {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.goto('')
  await page.getByRole('button', { name: 'כניסה עם קוד במייל' }).click()
  await page.getByLabel('כתובת המייל שלך').fill('stranger@example.com')
  await page.getByRole('button', { name: 'שליחת קוד' }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'המייל הזה עדיין לא מורשה להשתמש באפליקציה. בקשו מהמנהל להוסיף אותו.',
  )
})

test(
  'six wrong codes delete the code, and a new one can be asked after 30 seconds',
  { tag: '@v2.17.0' },
  async ({ page }) => {
    const email = 'noa@outlook.com'
    await allowUser(email)
    await requestCode(page, email)
    const code = await codeFor(email)
    // קוד חדש עוד לא: הכפתור מושבת עם ספירה לאחור
    await expect(page.getByRole('button', { name: 'שליחת קוד חדש' })).toBeDisabled()
    await expect(page.getByText(/קוד חדש אפשר לבקש בעוד \d+ שניות/)).toBeVisible()

    const input = page.getByLabel('הקוד מהמייל')
    const submit = page.getByRole('button', { name: 'כניסה', exact: true })
    for (let left = 5; left >= 1; left--) {
      await input.fill(wrongCode(code))
      await submit.click()
      await expect(page.getByRole('alert')).toHaveText(
        left === 1 ? 'הקוד שגוי. נשאר ניסיון אחד.' : `הקוד שגוי. נשארו ${left} ניסיונות.`,
      )
    }
    await input.fill(wrongCode(code))
    await submit.click()
    await expect(page.getByRole('alert')).toHaveText(
      'יותר מדי ניסיונות שגויים. הקוד נמחק, בקשו קוד חדש.',
    )
    // גם הקוד הנכון כבר לא עובד
    await input.fill(code)
    await submit.click()
    await expect(page.getByRole('alert')).toHaveText('אין קוד פעיל למייל הזה. בקשו קוד חדש.')

    // אחרי חצי דקה (מדומה) אפשר לבקש קוד חדש, והוא עובד
    await shiftCode(email, { lastSentAt: Date.now() - 31_000 })
    await page.reload()
    await page.getByRole('button', { name: 'כניסה עם קוד במייל' }).click()
    await page.getByLabel('כתובת המייל שלך').fill(email)
    await page.getByRole('button', { name: 'שליחת קוד' }).click()
    await expect(page.getByRole('status')).toBeVisible()
    await page.getByLabel('הקוד מהמייל').fill(await codeFor(email))
    await page.getByRole('button', { name: 'כניסה', exact: true }).click()
    await expect(page.locator('.days')).toBeVisible()
  },
)

test('a code expires after 5 minutes', { tag: '@v2.17.0' }, async ({ page }) => {
  const email = 'noa@outlook.com'
  await allowUser(email)
  await requestCode(page, email)
  const code = await codeFor(email)
  await shiftCode(email, { expiresAt: Date.now() - 1 })
  await page.getByLabel('הקוד מהמייל').fill(code)
  await page.getByRole('button', { name: 'כניסה', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('הקוד פג. בקשו קוד חדש.')
})

test('asking again within 30 seconds is refused', { tag: '@v2.17.0' }, async ({ page }) => {
  const email = 'noa@outlook.com'
  await allowUser(email)
  await requestCode(page, email)
  await page.getByRole('button', { name: 'מייל אחר' }).click()
  await page.getByLabel('כתובת המייל שלך').fill(email)
  await page.getByRole('button', { name: 'שליחת קוד' }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'נשלח קוד ממש עכשיו. אפשר לבקש קוד חדש בעוד חצי דקה.',
  )
})
