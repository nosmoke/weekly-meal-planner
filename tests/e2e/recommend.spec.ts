import { expect, test, type Page } from '@playwright/test'
import {
  goTo,
  GUY,
  planToday,
  resetEmulators,
  signInToWeek,
  todayMeal,
  dayMenuItem,
} from './helpers'

// v0.6.0: המלצות לארוחה, ליום ולשבוע, נעילה ותבניות

test.beforeEach(resetEmulators)

function itemNames(page: Page) {
  return page.getByRole('dialog').locator('.meal-items .meal-item-name')
}

test(
  'recommends a meal by its template, and keeps locked items on re-roll',
  {
    tag: '@v0.6.0',
  },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
    // ערב: חלבון, פחמימה, ירק
    await expect(itemNames(page)).toHaveCount(3)
    const first = (await itemNames(page).first().textContent())!.trim()

    await dialog.getByRole('button', { name: `נעילת ${first}` }).click()
    await expect(dialog.getByRole('button', { name: `נעילת ${first}` })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    for (let i = 0; i < 4; i++) {
      await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
      await expect(itemNames(page)).toHaveCount(3)
      await expect(itemNames(page).first()).toHaveText(first)
    }

    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(todayMeal(page, 'ערב')).toContainText(first)
    await expect(todayMeal(page, 'ערב').locator('.meal-content')).toContainText(' · ')
  },
)

test(
  'recommends a day as a draft that fills only empty meals',
  { tag: '@v0.6.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await planToday(page, 'ערב', ['פסטה'])
    const today = page.locator('.day.today')

    // ביטול: שום דבר לא נשמר
    await (await dayMenuItem(today, 'המלצה ליום')).click()
    await page.getByRole('dialog').getByRole('button', { name: 'להמלצה' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.locator('.plan-preview dt')).toHaveText(['בוקר', 'צהריים'])
    await dialog.getByRole('button', { name: 'ביטול' }).click()
    await expect(todayMeal(page, 'בוקר')).toContainText('הוספה')

    await (await dayMenuItem(today, 'המלצה ליום')).click()
    await page.getByRole('dialog').getByRole('button', { name: 'להמלצה' }).click()
    await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
    await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
    await expect(dialog).toBeHidden()
    await expect(todayMeal(page, 'בוקר')).not.toContainText('הוספה')
    await expect(todayMeal(page, 'צהריים')).not.toContainText('הוספה')
    // הארוחה שכבר תוכננה לא השתנתה
    await expect(todayMeal(page, 'ערב').locator('.meal-content')).toHaveText('פסטה')
  },
)

test('recommends a whole week with variety', { tag: '@v0.6.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'להמלצה' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('.plan-preview > li')).toHaveCount(7)
  await expect(dialog.locator('.plan-preview dd')).toHaveCount(21)
  await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('.meal-row', { hasText: 'הוספה' })).toHaveCount(0)

  // גיוון: ארוחות הערב לא כולן עם אותו חלבון
  const dinners = await page
    .locator('.day .meal-row')
    .filter({ hasText: 'ערב' })
    .locator('.meal-content')
    .allTextContents()
  expect(new Set(dinners.map((d) => d.split(' · ')[0])).size).toBeGreaterThan(2)
})

test(
  'edits meal templates, and recommendations follow them',
  { tag: '@v0.6.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const dinner = page.locator('.template-meal[data-meal="dinner"]')
    await expect(dinner.locator('.template-slot')).toHaveCount(3)
    // ערב: רק משבצת אחת של חלבון
    await dinner.getByRole('button', { name: 'הסרת משבצת 3 מערב' }).click()
    await dinner.getByRole('button', { name: 'הסרת משבצת 2 מערב' }).click()
    await dinner.getByRole('button', { name: 'הוספת משבצת' }).click()
    await expect(page.getByText('בחרו לפחות קטגוריה אחת בכל משבצת.')).toBeVisible()
    await dinner.getByRole('group', { name: 'משבצת 2' }).getByText('פרי', { exact: true }).click()
    const templates = page.locator('section.templates')
    await templates.getByRole('button', { name: 'שמירה' }).click()
    await expect(templates.getByText('נשמר')).toBeVisible()

    await page.reload()
    await expect(dinner.locator('.template-slot')).toHaveCount(2)

    await goTo(page, '#/')
    await todayMeal(page, 'ערב').click()
    await page.getByRole('dialog').getByRole('button', { name: 'המלצה', exact: true }).click()
    // אין פרי שמתאים לערב במאגר הבסיסי, ולכן רק החלבון
    await expect(itemNames(page)).toHaveCount(1)
    await page.getByRole('dialog').getByRole('button', { name: 'ביטול' }).click()

    // חזרה לברירת המחדל
    await goTo(page, '#/settings')
    await dinner.getByRole('button', { name: 'חזרה לברירת המחדל' }).click()
    await expect(dinner.locator('.template-slot')).toHaveCount(3)
  },
)
