import { expect, test, type Browser, type Page } from '@playwright/test'
import {
  allowUser,
  DANA,
  goTo,
  GUY,
  planToday,
  resetEmulators,
  signIn,
  signInToWeek,
  todayMeal,
} from './helpers'

// v0.5.0: שיתוף והרשאות

test.beforeEach(resetEmulators)

async function newDevice(browser: Browser): Promise<Page> {
  const context = await browser.newContext()
  return context.newPage()
}

function sharingCard(page: Page) {
  return page.locator('section.sharing')
}

/** הבעלים מזמין מייל בתפקיד, ומחזיר את קישור ההצטרפות. */
async function invite(page: Page, email: string, role: 'עורך' | 'צופה'): Promise<string> {
  await goTo(page, '#/settings')
  const card = sharingCard(page)
  await card.getByLabel('כתובת Gmail').fill(email)
  await card.getByLabel('תפקיד', { exact: true }).selectOption({ label: role })
  await card.getByRole('button', { name: 'יצירת הזמנה' }).click()
  const link = card.getByRole('textbox', { name: 'קישור הצטרפות' })
  await expect(link).toBeVisible()
  return link.inputValue()
}

async function joinViaLink(page: Page, link: string) {
  await page.getByRole('button', { name: 'הצטרפות', exact: true }).click()
  await expect(page.locator('.days')).toBeVisible()
  expect(page.url()).not.toContain(link.split('#')[1])
}

test(
  'invites a new user who joins on first sign-in as an editor',
  { tag: '@v0.5.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await allowUser(DANA.email)
    const link = await invite(page, 'Dana@Example.com', 'עורך')
    expect(link).toMatch(/#\/join\/[A-Za-z0-9]+$/)
    await expect(sharingCard(page).locator('.member-list').last()).toContainText('dana@example.com')

    const dana = await newDevice(browser)
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await expect(dana.getByText('הוזמנת ללוח "הלוח שלי" על ידי Guy.')).toBeVisible()
    await expect(dana.getByText('התפקיד שלך יהיה: עורך.')).toBeVisible()
    await joinViaLink(dana, link)

    // לא נוצר לדנה לוח ריק משלה: רק הלוח המשותף
    await expect(dana.locator('.planner-select option')).toHaveText(['הלוח שלי'])

    // עורכת: שינוי שלה מופיע אצל הבעלים
    await goTo(page, '#/')
    await planToday(dana, 'ערב', ['פסטה'])
    await expect(todayMeal(page, 'ערב')).toContainText('פסטה')

    // הבעלים רואה אותה ברשימת החברים, וההזמנה כבר לא ממתינה
    await goTo(page, '#/settings')
    await expect(sharingCard(page).locator('.member-list').first()).toContainText('Dana')
    await expect(sharingCard(page).getByText('הזמנות שממתינות')).toHaveCount(0)
  },
)

test(
  'an existing user who declines keeps using their own planner',
  { tag: '@v0.5.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await allowUser(DANA.email)
    const link = await invite(page, DANA.email, 'צופה')
    const dana = await newDevice(browser)
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await dana.getByRole('button', { name: 'לא עכשיו' }).click()
    // ויתור בכניסה ראשונה: נוצר לה לוח משלה
    await expect(dana.locator('.days')).toBeVisible()
    await expect(dana.locator('.planner-select option')).toHaveCount(1)
    await goTo(dana, '#/foods')
    await expect(dana.getByText('62 מאכלים')).toBeVisible()
  },
)

test('a viewer sees everything but cannot edit', { tag: '@v0.5.0' }, async ({ page, browser }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await planToday(page, 'ערב', ['פסטה'])
  await allowUser(DANA.email)
  const link = await invite(page, DANA.email, 'צופה')
  const dana = await newDevice(browser)
  await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
  await joinViaLink(dana, link)

  await expect(dana.getByText('יש לך הרשאת צפייה בלבד בלוח הזה.')).toBeVisible()
  await expect(todayMeal(dana, 'ערב')).toContainText('פסטה')
  await expect(dana.locator('button.meal-row')).toHaveCount(0)
  await expect(dana.getByRole('button', { name: 'העתקת השבוע' })).toHaveCount(0)
  await goTo(dana, '#/foods')
  await expect(dana.getByText('יש לך הרשאת צפייה בלבד, ולכן אי אפשר לערוך את המאגר.')).toBeVisible()
  await expect(dana.getByRole('button', { name: 'הוספת מאכל' })).toHaveCount(0)
  await goTo(dana, '#/settings')
  await expect(dana.getByLabel('שם הלוח')).toBeDisabled()
  await expect(sharingCard(dana).getByRole('button', { name: 'יצירת הזמנה' })).toHaveCount(0)
})

test(
  'the owner changes roles, removes members and cancels invites',
  { tag: '@v0.5.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await allowUser(DANA.email)
    const link = await invite(page, DANA.email, 'עורך')
    const dana = await newDevice(browser)
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await joinViaLink(dana, link)
    await expect(dana.locator('button.meal-row').first()).toBeVisible()

    // שינוי לצופה: אצל דנה הארוחות כבר לא ניתנות לעריכה
    await goTo(page, '#/settings')
    await sharingCard(page).getByLabel('התפקיד של Dana').selectOption('viewer')
    await expect(dana.locator('button.meal-row')).toHaveCount(0)

    // ביטול הזמנה שממתינה
    await invite(page, 'someone@example.com', 'צופה')
    const pending = sharingCard(page).locator('li', { hasText: 'someone@example.com' })
    await pending.getByRole('button', { name: 'ביטול הזמנה' }).click()
    await expect(pending).toHaveCount(0)

    // הסרה: הלוח נעלם אצל דנה
    const row = sharingCard(page).locator('li', { hasText: 'Dana' })
    await row.getByRole('button', { name: 'הסרה' }).click()
    await row.getByRole('button', { name: 'כן, להסיר' }).click()
    await expect(sharingCard(page).locator('li', { hasText: 'Dana' })).toHaveCount(0)
    await expect(dana.locator('.days')).toHaveCount(0)
  },
)

test(
  'a member leaves, and an old link does not let them back in',
  { tag: '@v0.5.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await allowUser(DANA.email)
    const link = await invite(page, DANA.email, 'עורך')
    const dana = await newDevice(browser)
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await joinViaLink(dana, link)

    await goTo(dana, '#/settings')
    const me = sharingCard(dana).locator('li', { hasText: '(אני)' })
    await me.getByRole('button', { name: 'עזיבת הלוח' }).click()
    await me.getByRole('button', { name: 'כן, לעזוב' }).click()
    await expect(sharingCard(page).locator('li', { hasText: 'Dana' })).toHaveCount(0)

    await dana.goto(link)
    await expect(dana.getByText(/לא מצאנו הזמנה פעילה לכתובת dana@example.com/)).toBeVisible()

    // הזמנה מחדש עובדת
    await invite(page, DANA.email, 'צופה')
    await dana.reload()
    await joinViaLink(dana, link)
    await expect(dana.getByText('יש לך הרשאת צפייה בלבד בלוח הזה.')).toBeVisible()
  },
)

test(
  'a link without an invite for my email does not grant access',
  { tag: '@v0.5.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await allowUser(DANA.email)
    const link = await invite(page, 'someone-else@example.com', 'עורך')
    const dana = await newDevice(browser)
    await allowUser(DANA.email)
    await signInToWeek(dana, DANA.email, DANA.name)
    await dana.goto(link)
    await expect(dana.getByText(/לא מצאנו הזמנה פעילה לכתובת dana@example.com/)).toBeVisible()
    await dana.getByRole('button', { name: 'המשך לאפליקציה' }).click()
    await expect(dana.locator('.planner-select option')).toHaveCount(1)
  },
)

test('validates the invite email', { tag: '@v0.5.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  const card = sharingCard(page)
  await card.getByLabel('כתובת Gmail').fill('not-an-email')
  await expect(card.getByText('כתובת המייל לא תקינה.')).toBeVisible()
  await card.getByLabel('כתובת Gmail').fill(GUY.email)
  await expect(card.getByText('הכתובת הזו כבר חברה בלוח.')).toBeVisible()
  await expect(card.getByRole('button', { name: 'יצירת הזמנה' })).toBeDisabled()
})

test(
  'an invited email that is not on the allowlist gets access by joining',
  {
    tag: '@v0.5.1',
  },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    // דנה לא ברשימת המורשים
    const link = await invite(page, DANA.email, 'עורך')
    const dana = await newDevice(browser)
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await expect(dana.getByText('הוזמנת ללוח "הלוח שלי" על ידי Guy.')).toBeVisible()
    await joinViaLink(dana, link)
    await expect(dana.locator('.planner-select option')).toHaveText(['הלוח שלי'])

    // מעכשיו היא מורשית: כניסה רגילה בלי קישור עובדת
    await dana.reload()
    await expect(dana.locator('.days')).toBeVisible()
  },
)

test(
  'an email that is not on the allowlist and declines the invite stays blocked',
  {
    tag: '@v0.5.1',
  },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const link = await invite(page, DANA.email, 'צופה')
    const dana = await newDevice(browser)
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await dana.getByRole('button', { name: 'לא עכשיו' }).click()
    await expect(dana.getByRole('heading', { name: 'אין לך הרשאה' })).toBeVisible()
  },
)

test(
  'a link without an invite does not let someone off the allowlist in',
  {
    tag: '@v0.5.1',
  },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const link = await invite(page, 'someone-else@example.com', 'עורך')
    const dana = await newDevice(browser)
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await expect(dana.getByText(/לא מצאנו הזמנה פעילה לכתובת dana@example.com/)).toBeVisible()
    await dana.getByRole('button', { name: 'המשך לאפליקציה' }).click()
    await expect(dana.getByRole('heading', { name: 'אין לך הרשאה' })).toBeVisible()
  },
)
