import { expect, type Locator, type Page } from '@playwright/test'

/** עזרים משותפים לבדיקות מקצה לקצה. ה-Emulators רצים בפרויקט הדמו. */
const PROJECT = 'demo-weekly-meal-planner'
const FIRESTORE = `http://127.0.0.1:8080`
const AUTH = `http://127.0.0.1:9099`
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }

/** מוחק את כל הנתונים והמשתמשים, כדי שכל בדיקה תתחיל נקייה. */
export async function resetEmulators(): Promise<void> {
  const responses = await Promise.all([
    fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, {
      method: 'DELETE',
    }),
    fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' }),
  ])
  for (const r of responses) if (!r.ok) throw new Error(`reset failed: ${r.status}`)
}

/** מוסיף מייל לרשימת המורשים (כמו מהקונסול). */
export async function allowUser(email: string): Promise<void> {
  const r = await fetch(
    `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/allowedUsers/${encodeURIComponent(email.toLowerCase())}`,
    { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: {} }) },
  )
  if (!r.ok) throw new Error(`allowUser failed: ${r.status} ${await r.text()}`)
}

/** הופך משתמש למנהל (כמו מסמך admins/{uid} שנוצר מהקונסול) */
export async function makeAdmin(uid: string): Promise<void> {
  const r = await fetch(
    `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/admins/${uid}`,
    { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: {} }) },
  )
  if (!r.ok) throw new Error(`makeAdmin failed: ${r.status} ${await r.text()}`)
}

/**
 * פותח את האפליקציה בכתובת (ברירת מחדל: המסך הראשי) ומתחבר עם חשבון Google מדומה
 * (window.__emulatorSignIn, קיים רק בפיתוח מול ה-Emulators).
 */
export async function signIn(page: Page, email: string, name: string, path = ''): Promise<void> {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.goto(path)
  await expect(page.getByRole('button', { name: 'התחברות עם Google' })).toBeVisible()
  await page.evaluate(
    ([e, n]) =>
      (
        window as unknown as { __emulatorSignIn: (e: string, n: string) => Promise<void> }
      ).__emulatorSignIn(e, n),
    [email, name],
  )
}

/** מתחבר כמשתמש מורשה ומחכה שהתפריט השבועי ייטען. */
export async function signInToWeek(page: Page, email: string, name: string): Promise<void> {
  await allowUser(email)
  await signIn(page, email, name)
  await expect(page.locator('.days')).toBeVisible()
}

export async function goTo(page: Page, hash: '#/' | '#/foods' | '#/planners' | '#/settings') {
  await page.evaluate((h) => (window.location.hash = h), hash)
}

/** שורת הארוחה של היום, לפי שם הארוחה ("ערב"). */
export function todayMeal(page: Page, meal: string) {
  return page.locator('.day.today .meal-row').filter({ hasText: meal })
}

/** מוסיף לארוחה של היום פריטים מהמאגר (לפי שם מלא) ושומר. */
export async function planToday(page: Page, meal: string, foods: string[]): Promise<void> {
  await todayMeal(page, meal).click()
  const search = page.locator('.combobox input')
  for (const food of foods) {
    await search.fill(food)
    await page.locator('.suggestions button', { hasText: food }).first().click()
  }
  await page.getByRole('button', { name: 'שמירה' }).click()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
}

export const GUY = { email: 'guy@example.com', name: 'Guy' }
export const DANA = { email: 'dana@example.com', name: 'Dana' }

/** יוצר לוח חדש ממסך "הלוחות שלי" ומחכה שייפתח. */
export async function createPlanner(page: Page, name: string, withSeed: boolean): Promise<void> {
  await goTo(page, '#/planners')
  await page.getByPlaceholder('למשל: הבית שלנו').fill(name)
  await page.getByLabel('להתחיל עם המאגר הבסיסי של מאכלים').setChecked(withSeed)
  await page.getByRole('button', { name: 'יצירה' }).click()
  await expect(page.locator('.app-title-planner .planner-name')).toHaveText(name)
  await expect(page.locator('.days')).toBeVisible()
}

/**
 * הבעלים מזמין מייל בתפקיד, מחכה שההזמנה נשמרה (מופיעה ב"הזמנות שממתינות"),
 * ומחזיר את קישור ההצטרפות.
 */
export async function invite(
  page: Page,
  email: string,
  role: 'עורך' | 'מבקש' | 'צופה' = 'עורך',
): Promise<string> {
  await goTo(page, '#/settings')
  const card = page.locator('section.sharing')
  await card.getByLabel('כתובת Gmail').fill(email)
  await card.getByLabel('תפקיד', { exact: true }).selectOption({ label: role })
  await card.getByRole('button', { name: 'יצירת הזמנה' }).click()
  await expect(card.locator('.invites li', { hasText: email.toLowerCase() })).toBeVisible()
  return card.getByRole('textbox', { name: 'קישור הצטרפות' }).first().inputValue()
}

/** קורא שדה מקונן ממסמך בשרת (עוקף כללים), כדי לחכות שכתיבה תגיע לשרת. */
export async function serverField(path: string, field: string[]): Promise<unknown> {
  const r = await fetch(
    `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`,
    {
      headers: ADMIN,
    },
  )
  if (!r.ok) return undefined
  let value: unknown = (await r.json()) as unknown
  for (const key of [
    'fields',
    ...field.flatMap((f, i) => (i === 0 ? [f] : ['mapValue', 'fields', f])),
  ]) {
    value = (value as Record<string, unknown> | undefined)?.[key]
  }
  return value
}

/** ה-uid של משתמש באמולטור לפי מייל */
export async function uidOf(email: string): Promise<string | undefined> {
  const r = await fetch(
    `${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`,
    {
      method: 'POST',
      headers: ADMIN,
      body: JSON.stringify({}),
    },
  )
  const data = (await r.json()) as { userInfo?: { email: string; localId: string }[] }
  return data.userInfo?.find((u) => u.email === email)?.localId
}

/** פותח את תפריט הצד, אם הוא סגור (בטלפון הוא מגירה). */
export async function openMenu(page: Page): Promise<void> {
  const toggle = page.getByRole('button', { name: 'תפריט', exact: true })
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
  await expect(page.locator('.side-menu.open')).toBeVisible()
}

/** v2.6.0: פעולה מהתפריט של יום. פותח את התפריט מכותרת היום אם הוא סגור. */
export async function dayMenuItem(day: Locator, name: string): Promise<Locator> {
  const menu = day.getByRole('menu')
  if (!(await menu.isVisible())) await day.locator('.day-menu-trigger').click()
  await expect(menu).toBeVisible()
  return menu.locator('[role^="menuitem"]', { hasText: name })
}

/** v2.6.0: בהיר, כהה או לפי הסגנון, בכרטיס "מראה" שבהגדרות (ירד מתפריט הצד). */
export async function chooseTheme(page: Page, name: 'בהיר' | 'כהה' | 'לפי הסגנון') {
  await goTo(page, '#/settings')
  await page.locator('.settings-card.appearance').getByRole('radio', { name }).click()
}

/** v2.7.1: שמות הלוחות בתפריט שנפתח משם הלוח בכותרת. סוגר את התפריט אחרי הבדיקה. */
export async function expectPlanners(page: Page, names: string[]): Promise<void> {
  const trigger = page.locator('.planner-menu .day-menu-trigger')
  await trigger.click()
  const items = page.locator('.planner-menu [role="menuitemcheckbox"] .day-menu-label')
  await expect(items).toHaveText(names)
  await page.keyboard.press('Escape')
  await expect(page.locator('.planner-menu [role="menu"]')).toHaveCount(0)
}

/** v2.10.0: כל חמש הארוחות, לפי הסדר ביום */
export const ALL_MEALS = ['בוקר', 'ביניים של בוקר', 'צהריים', 'ביניים של אחה״צ', 'ערב']

/** v2.10.0: בוחר בדיוק את הארוחות האלה ב"הארוחות בלוח" (בקובייה של הגדרות הלוח) */
export async function chooseShownMeals(board: Locator, meals: string[]): Promise<void> {
  const group = board.getByRole('group', { name: 'הארוחות בלוח' })
  // התיבות מוסתרות בתוך הבבים, ולכן לוחצים על הבב עצמו
  for (const meal of ALL_MEALS) {
    const box = group.getByRole('checkbox', { name: meal, exact: true })
    if ((await box.isChecked()) !== meals.includes(meal)) {
      await group.getByText(meal, { exact: true }).click()
    }
    await expect(box).toBeChecked({ checked: meals.includes(meal) })
  }
}

/** v2.22.0: כותב הגדרות ללוח של המשתמש ישר בשרת (ערכי REST), כמו לוח מגרסה ישנה */
export async function seedSettings(email: string, fields: Record<string, object>): Promise<void> {
  const uid = await uidOf(email)
  const plannerId = (
    (await serverField(`users/${uid}`, ['defaultPlannerId'])) as { stringValue: string }
  ).stringValue
  const mask = Object.keys(fields)
    .map((f) => `updateMask.fieldPaths=settings.${f}`)
    .join('&')
  const r = await fetch(
    `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/planners/${plannerId}?${mask}`,
    {
      method: 'PATCH',
      headers: ADMIN,
      body: JSON.stringify({ fields: { settings: { mapValue: { fields } } } }),
    },
  )
  if (!r.ok) throw new Error(`seedSettings failed: ${r.status} ${await r.text()}`)
}
