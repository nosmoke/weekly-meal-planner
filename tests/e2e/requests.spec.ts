import { expect, test, type Browser, type Page } from '@playwright/test'
import {
  allowUser,
  DANA,
  goTo,
  GUY,
  invite,
  planToday,
  resetEmulators,
  signIn,
  signInToWeek,
  todayMeal,
} from './helpers'

// v2.13.0: בקשות למאכלים לשבוע, ותפקיד "מבקש" (DESIGN §5.12)

test.beforeEach(resetEmulators)

async function newDevice(browser: Browser): Promise<Page> {
  const context = await browser.newContext()
  return context.newPage()
}

function requests(page: Page) {
  return page.locator('section.week-requests')
}

/** היום של היום, כמו בערך של בחירת היום בבקשה */
async function todayDate(page: Page): Promise<string> {
  const id = await page.locator('.day.today').getAttribute('id')
  return id!.replace('day-', '')
}

/** מבקש מאכל מהמאגר, ואם צריך גם ליום (היום) ולארוחה */
async function requestFood(page: Page, food: string, meal?: string) {
  await requests(page).getByRole('button', { name: 'בקשת מאכל' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('איזה מאכל?').fill(food)
  await dialog.locator('.suggestions button', { hasText: food }).first().click()
  await expect(dialog.getByText(`נבחר: ${food}`)).toBeVisible()
  if (meal) {
    await dialog.getByLabel('באיזה יום?').selectOption(await todayDate(page))
    await dialog.getByLabel('לאיזו ארוחה?').selectOption({ label: meal })
  }
  await dialog.getByRole('button', { name: 'בקשה', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(requests(page).locator('.request', { hasText: food })).toBeVisible()
}

/** הבעלים מזמין את דנה כמבקשת, והיא מצטרפת */
async function joinAsRequester(page: Page, browser: Browser): Promise<Page> {
  await signInToWeek(page, GUY.email, GUY.name)
  await allowUser(DANA.email)
  const link = await invite(page, DANA.email, 'מבקש')
  const dana = await newDevice(browser)
  await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
  await expect(dana.getByText('התפקיד שלך יהיה: מבקש.')).toBeVisible()
  await dana.getByRole('button', { name: 'הצטרפות', exact: true }).click()
  await expect(dana.locator('.days')).toBeVisible()
  await goTo(page, '#/')
  return dana
}

test(
  'a requester asks for a dish, and the owner sees it and the recommendation puts it in',
  { tag: '@v2.13.0' },
  async ({ page, browser }) => {
    const dana = await joinAsRequester(page, browser)

    // מבקשת רואה את הלוח, לא עורכת ארוחות, ולא רואה המלצה
    await expect(dana.getByText('בתפקיד מבקש אפשר לבקש מאכלים לשבוע')).toBeVisible()
    await expect(dana.locator('button.meal-row')).toHaveCount(0)
    await expect(dana.getByRole('button', { name: 'המלצה לשבוע' })).toHaveCount(0)

    await requestFood(dana, 'פסטה', 'ערב')
    const request = requests(dana).locator('.request', { hasText: 'פסטה' })
    await expect(request).toContainText('ערב')
    await expect(request).toContainText('ביקש: Dana')

    // אצל הבעלים, בזמן אמת
    const atOwner = requests(page).locator('.request', { hasText: 'פסטה' })
    await expect(atOwner).toContainText('ביקש: Dana')

    // ההמלצה לשבוע מציגה את הבקשה ומכניסה את הפסטה לערב של היום
    await page.getByRole('button', { name: 'המלצה לשבוע' }).first().click()
    const dialog = page.getByRole('dialog')
    const use = dialog.getByRole('checkbox', { name: /פסטה \(Dana\)/ })
    await expect(use).toBeChecked()
    await dialog.getByRole('button', { name: 'להמלצה' }).click()
    const todayName = await page.locator('.day.today .day-name').innerText()
    const preview = dialog.locator('.plan-preview > li', { has: page.locator('.request-tag') })
    await expect(dialog.locator('.request-tag')).toHaveCount(1)
    await expect(preview.locator('h3')).toContainText(todayName)
    await expect(dialog.locator('.request-tag')).toContainText('בקשה של Dana')
    await expect(preview).toContainText('פסטה')
    await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
    await expect(dialog).toBeHidden()

    await expect(todayMeal(page, 'ערב')).toContainText('פסטה')
    await expect(atOwner).toContainText('בתפריט:')
    await expect(request).toContainText('בתפריט:')
  },
)

test(
  'a requester removes only their own requests, and an editor removes any',
  { tag: '@v2.13.0' },
  async ({ page, browser }) => {
    const dana = await joinAsRequester(page, browser)
    await requestFood(page, 'אורז')
    await requestFood(dana, 'פסטה')

    const danas = requests(dana).locator('.request', { hasText: 'פסטה' })
    const guys = requests(dana).locator('.request', { hasText: 'אורז' })
    await expect(guys.getByRole('button', { name: /מחיקת הבקשה/ })).toHaveCount(0)
    await danas.getByRole('button', { name: 'מחיקת הבקשה: פסטה' }).click()
    await expect(danas).toHaveCount(0)
    await expect(requests(page).locator('.request', { hasText: 'פסטה' })).toHaveCount(0)

    await requestFood(dana, 'פסטה')
    await requests(page)
      .locator('.request', { hasText: 'פסטה' })
      .getByRole('button', { name: 'מחיקת הבקשה: פסטה' })
      .click()
    await expect(requests(dana).locator('.request', { hasText: 'פסטה' })).toHaveCount(0)
  },
)

test(
  'the recommendation says why a request did not go in, and a skipped request stays',
  { tag: '@v2.13.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    // ערב של היום כבר מתוכנן, ולכן בקשה לערב של היום לא נכנסת
    await planToday(page, 'ערב', ['אורז'])
    await requestFood(page, 'פסטה', 'ערב')
    await requestFood(page, 'סלט ירקות')

    await page.getByRole('button', { name: 'המלצה לשבוע' }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('checkbox', { name: /סלט ירקות/ }).uncheck()
    await dialog.getByRole('button', { name: 'להמלצה' }).click()
    const unplaced = dialog.locator('.recommend-unplaced')
    await expect(unplaced).toContainText('פסטה')
    await expect(unplaced).toContainText('אין ארוחה ריקה שמתאימה לו')
    await expect(dialog.locator('.request-tag')).toHaveCount(0)
    await dialog.getByRole('button', { name: 'ביטול' }).click()

    // דילוג בהמלצה לא מוחק את הבקשה
    await expect(requests(page).locator('.request', { hasText: 'סלט ירקות' })).toBeVisible()
  },
)

test(
  'the owner changes a member to requester, and a viewer cannot request',
  { tag: '@v2.13.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await allowUser(DANA.email)
    const link = await invite(page, DANA.email, 'צופה')
    const dana = await newDevice(browser)
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await dana.getByRole('button', { name: 'הצטרפות', exact: true }).click()
    await expect(dana.locator('.days')).toBeVisible()
    await expect(requests(dana)).toHaveCount(0)

    await goTo(page, '#/settings')
    await page.locator('section.sharing').getByLabel('התפקיד של Dana').selectOption('requester')
    await expect(requests(dana).getByRole('button', { name: 'בקשת מאכל' })).toBeVisible()
  },
)
