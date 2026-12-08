import { expect, test } from '@playwright/test'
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

/**
 * בדיקות לבאגים שתוקנו. כל באג שמתוקן מקבל כאן בדיקה שנכשלת בלי התיקון,
 * עם הגרסה שבה תוקן. כך הוא לא יחזור (DESIGN §12).
 */

test.beforeEach(resetEmulators)

test(
  'bug: renaming a food updates meals that already include it',
  {
    tag: ['@bug', '@v0.4.1'],
  },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await planToday(page, 'ערב', ['חזה עוף'])
    await expect(todayMeal(page, 'ערב')).toContainText('חזה עוף')

    await goTo(page, '#/foods')
    await page.getByLabel('חיפוש מאכל').fill('חזה עוף')
    await page.locator('.food-list li').first().getByRole('button', { name: 'עריכה' }).click()
    await page.getByRole('dialog').getByLabel('שם').fill('חזה עוף בגריל')
    await page.getByRole('dialog').getByRole('button', { name: 'שמירה' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()

    await goTo(page, '#/')
    await expect(todayMeal(page, 'ערב')).toContainText('חזה עוף בגריל')
    await todayMeal(page, 'ערב').click()
    await expect(page.getByRole('dialog').locator('.meal-items')).toContainText('חזה עוף בגריל')
  },
)

test(
  'bug: a join link opens after leaving my only planner',
  {
    tag: ['@bug', '@v0.5.0'],
  },
  async ({ page, browser }) => {
    // נמצא בפיתוח של 0.5.0: משתמש בלי אף לוח קיבל מסך ריק בקישור הצטרפות
    await signInToWeek(page, GUY.email, GUY.name)
    await allowUser(DANA.email)
    await goTo(page, '#/settings')
    const card = page.locator('section.sharing')
    await card.getByLabel('כתובת Gmail').fill(DANA.email)
    await card.getByRole('button', { name: 'יצירת הזמנה' }).click()
    const link = await card.getByRole('textbox', { name: 'קישור הצטרפות' }).inputValue()

    const dana = await (await browser.newContext()).newPage()
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await dana.getByRole('button', { name: 'הצטרפות', exact: true }).click()
    await expect(dana.locator('.days')).toBeVisible()
    await goTo(dana, '#/settings')
    const me = dana.locator('section.sharing li', { hasText: '(אני)' })
    await me.getByRole('button', { name: 'עזיבת הלוח' }).click()
    await me.getByRole('button', { name: 'כן, לעזוב' }).click()
    await expect(card.locator('li', { hasText: 'Dana' })).toHaveCount(0)

    await card.getByLabel('כתובת Gmail').fill(DANA.email)
    await card.getByRole('button', { name: 'יצירת הזמנה' }).click()
    await dana.goto(link)
    await expect(dana.getByRole('button', { name: 'הצטרפות', exact: true })).toBeVisible()
  },
)

test(
  'bug: the invite form fits on a phone screen',
  { tag: ['@bug', '@v0.5.0'] },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const card = await page.locator('section.sharing').boundingBox()
    const role = await page
      .locator('section.sharing')
      .getByLabel('תפקיד', { exact: true })
      .boundingBox()
    expect(role!.x).toBeGreaterThanOrEqual(card!.x)
    expect(role!.x + role!.width).toBeLessThanOrEqual(card!.x + card!.width)
  },
)
