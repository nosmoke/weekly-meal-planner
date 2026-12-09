import { expect, test, type Page } from '@playwright/test'
import { createPlanner, goTo, GUY, resetEmulators, signInToWeek } from './helpers'

// v0.3.0: מאגר מאכלים

test.beforeEach(resetEmulators)

function foodRow(page: Page, name: string) {
  return page
    .locator('.food-list li')
    .filter({ has: page.locator('.food-name', { hasText: name }) })
}

async function addFood(page: Page, name: string, category: string, meal: string) {
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('שם').fill(name)
  await dialog.getByRole('group', { name: 'קטגוריות' }).getByText(category, { exact: true }).click()
  await dialog
    .getByRole('group', { name: 'מתאים לארוחות' })
    .getByText(meal, { exact: true })
    .click()
  await dialog.getByRole('button', { name: 'שמירה' }).click()
}

test('adds, edits, favorites and archives foods', { tag: '@v0.3.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/foods')
  await expect(page.getByText('62 מאכלים')).toBeVisible()

  await addFood(page, 'שקשוקה של אבא', 'חלבון', 'בוקר')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByText('63 מאכלים')).toBeVisible()

  // שם כפול נחסם
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  await page.getByRole('dialog').getByLabel('שם').fill('שקשוקה של אבא')
  await page.getByRole('dialog').getByRole('button', { name: 'שמירה' }).click()
  await expect(page.getByText('כבר יש מאכל בשם הזה.')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'ביטול' }).click()

  // חיפוש ועריכה
  await page.getByLabel('חיפוש מאכל').fill('שקשוקה של')
  await expect(page.locator('.food-list li')).toHaveCount(1)
  await foodRow(page, 'שקשוקה של אבא').getByRole('button', { name: 'עריכה' }).click()
  await page.getByRole('dialog').getByLabel('שם').fill('שקשוקה חריפה')
  await page.getByRole('dialog').getByRole('button', { name: 'שמירה' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByLabel('חיפוש מאכל').fill('')
  await expect(page.getByLabel('חיפוש מאכל')).toHaveValue('')
  await expect(foodRow(page, 'שקשוקה חריפה')).toBeVisible()

  // מועדפים
  await foodRow(page, 'שקשוקה חריפה').getByRole('button', { name: 'הוספה למועדפים' }).click()
  await page
    .getByRole('button', { name: /מועדפים/ })
    .first()
    .click()
  await expect(page.locator('.food-list li')).toHaveCount(1)
  await page
    .getByRole('button', { name: /מועדפים/ })
    .first()
    .click()

  // ארכיון: נעלם מהרשימה ומההצעות בתכנון
  await foodRow(page, 'שקשוקה חריפה').getByRole('button', { name: 'עריכה' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'העברה לארכיון' }).click()
  await expect(foodRow(page, 'שקשוקה חריפה')).toHaveCount(0)
  await page.getByRole('button', { name: 'מאורכבים' }).click()
  await expect(foodRow(page, 'שקשוקה חריפה')).toBeVisible()

  await goTo(page, '#/')
  await page.locator('.day.today .meal-row').filter({ hasText: 'בוקר' }).click()
  await page.locator('.combobox input').fill('שקשוקה חריפה')
  await expect(
    page.locator('.suggestions .suggestion-name', { hasText: 'שקשוקה חריפה' }),
  ).toHaveCount(0)
  await expect(page.locator('.suggestions .free')).toBeVisible()
  await expect(page.locator('.suggestions button:not(.free):not(.create)')).toHaveCount(0)
})

test('filters by category', { tag: '@v0.3.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/foods')
  await page.getByRole('group', { name: 'קטגוריות' }).getByRole('button', { name: 'פרי' }).click()
  const count = await page.locator('.food-list li').count()
  expect(count).toBeGreaterThan(0)
  expect(count).toBeLessThan(62)
})

test(
  'exports the catalog and imports it into another planner',
  { tag: '@v0.3.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/foods')
    await page.getByText('ייבוא וייצוא').click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'ייצוא לקובץ' }).click(),
    ])
    const file = await download.path()
    expect(file).toBeTruthy()

    // לוח חדש וריק
    await createPlanner(page, 'ריק', false)
    await goTo(page, '#/foods')
    await expect(page.getByText('המאגר של הלוח הזה ריק.')).toBeVisible()
    await page.getByText('ייבוא וייצוא').click()
    await page.getByRole('button', { name: 'ייבוא מקובץ' }).click()
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles(file!)
    await expect(page.getByText('62 מאכלים חדשים')).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'ייבוא', exact: true }).click()
    await expect(page.getByText('נוספו 62, הוחלפו 0, דולגו 0.')).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'סגירה' }).first().click()
    await expect(page.getByText('62 מאכלים')).toBeVisible()

    // ייבוא חוזר: הכול כפילויות
    await page.getByText('ייבוא וייצוא').click()
    await page.getByRole('button', { name: 'ייבוא מקובץ' }).click()
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles(file!)
    await expect(page.getByText('62 מאכלים שכבר קיימים בשם הזה')).toBeVisible()
  },
)

test('copies foods from another planner', { tag: '@v0.3.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await createPlanner(page, 'ריק', false)
  await goTo(page, '#/foods')
  await page.getByText('ייבוא וייצוא').click()
  await page.getByRole('button', { name: 'העתקה מלוח אחר' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'בחירה' }).first().click()
  await expect(page.getByText('62 מאכלים חדשים')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'ייבוא', exact: true }).click()
  await expect(page.getByText('נוספו 62, הוחלפו 0, דולגו 0.')).toBeVisible()
})
