import { expect, test, type Locator, type Page } from '@playwright/test'
import { GUY, goTo, resetEmulators, signInToWeek, todayMeal, dayMenuItem } from './helpers'

// v1.2.0: מנות בארוחה שמתמלאות אוטומטית, סועדים לכל ארוחה, והגדרת סועדים להמלצה

test.beforeEach(resetEmulators)

function dayMeal(page: Page, day: number, meal: string) {
  return page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: meal })
}

async function addFood(dialog: Locator, food: string) {
  await dialog.locator('.combobox input').fill(food)
  await dialog.locator('.suggestions button', { hasText: food }).first().click()
}

function item(dialog: Locator, food: string) {
  return dialog.locator('.meal-items li').filter({ hasText: food })
}

async function setYield(page: Page, food: string, servings: string) {
  await goTo(page, '#/foods')
  await page.getByLabel('חיפוש מאכל').fill(food)
  await page
    .locator('.food-list li')
    .filter({ has: page.locator('.food-name', { hasText: food }) })
    .first()
    .getByRole('button', { name: 'עריכה' })
    .click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('כמה מנות יוצאות מהכנה אחת').fill(servings)
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
  await goTo(page, '#/')
}

test('servings fill in from the food or the diners', { tag: '@v1.2.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await setYield(page, 'חזה עוף', '6')
  await todayMeal(page, 'ערב').click()
  const dialog = page.getByRole('dialog')

  // בלי כמות במאכל: כמספר הסועדים, ומתעדכן איתו
  await addFood(dialog, 'אורז')
  await expect(item(dialog, 'אורז').getByLabel('מנות')).toHaveValue('2')
  await dialog.getByLabel('סועדים').fill('3')
  await expect(item(dialog, 'אורז').getByLabel('מנות')).toHaveValue('3')

  // מאכל שיוצאות ממנו 6 מנות: 3 נשארות
  await addFood(dialog, 'חזה עוף')
  await expect(item(dialog, 'חזה עוף').getByLabel('מנות')).toHaveValue('6')
  await expect(item(dialog, 'חזה עוף')).toContainText('3 מנות לשאריות')

  // פחות מהסועדים: צריך להשלים
  await item(dialog, 'אורז').getByLabel('מנות').fill('1')
  await expect(item(dialog, 'אורז')).toContainText('חסרות 2 מנות')
})

test(
  'a food added to a type that is partly covered defaults to the missing servings',
  { tag: '@v2.17.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await setYield(page, 'חזה עוף', '6')
    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('סועדים').fill('4')

    // אורז רק ל-1 מתוך 4: פסטה מקבלת את 3 המנות החסרות, ולא 4
    await addFood(dialog, 'אורז')
    await item(dialog, 'אורז').getByLabel('מנות').fill('1')
    await expect(item(dialog, 'אורז')).toContainText('חסרות 3 מנות')
    await addFood(dialog, 'פסטה')
    await expect(item(dialog, 'פסטה').getByLabel('מנות')).toHaveValue('3')
    await expect(dialog.locator('.meal-items')).not.toContainText('חסרות')

    // סוג שאין ממנו עדיין: כמספר הסועדים. מאכל שיוצאות ממנו מנות: כמה שיוצא
    await addFood(dialog, 'שניצל')
    await expect(item(dialog, 'שניצל').getByLabel('מנות')).toHaveValue('4')
    await item(dialog, 'שניצל').getByLabel('מנות').fill('2')
    await addFood(dialog, 'חזה עוף')
    await expect(item(dialog, 'חזה עוף').getByLabel('מנות')).toHaveValue('6')
  },
)

test(
  'extra servings typed by hand become leftovers',
  { tag: ['@bug', '@v1.2.0'] },
  async ({ page }) => {
    // 5 מנות ל-2 סועדים לא הציעו שאריות, כי המנות נחשבו כמה שאוכלים
    await signInToWeek(page, GUY.email, GUY.name)
    await dayMeal(page, 0, 'ערב').click()
    const dialog = page.getByRole('dialog')
    await addFood(dialog, 'אורז')
    await item(dialog, 'אורז').getByLabel('מנות').fill('5')
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()

    await dayMeal(page, 1, 'צהריים').click()
    await expect(dialog.locator('.leftovers button', { hasText: 'אורז' })).toContainText('3 מנות')
  },
)

test('each meal has its own default diners', { tag: '@v1.2.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  const board = page.locator('.settings-card', {
    has: page.getByRole('heading', { name: 'הגדרות הלוח' }),
  })
  const perMeal = board.getByRole('group', { name: 'סועדים בכל ארוחה' })
  await perMeal.getByLabel('צהריים').fill('2')
  await perMeal.getByLabel('ערב').fill('3')
  await board.getByRole('button', { name: 'שמירה' }).click()
  await expect(board.getByText('נשמר')).toBeVisible()
  await goTo(page, '#/')

  await todayMeal(page, 'ערב').click()
  await expect(page.getByRole('dialog').getByLabel('סועדים')).toHaveValue('3')
})

test(
  'board settings have only diners per meal, starting from the old general number',
  { tag: '@v1.4.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const board = page.locator('.settings-card', {
      has: page.getByRole('heading', { name: 'הגדרות הלוח' }),
    })
    await expect(board.getByText('מספר סועדים ברירת מחדל')).toHaveCount(0)
    const perMeal = board.getByRole('group', { name: 'סועדים בכל ארוחה' })
    // לוח קיים בלי מספר לכל ארוחה מתחיל מהמספר הכללי (2)
    for (const meal of ['בוקר', 'צהריים', 'ערב']) {
      await expect(perMeal.getByLabel(meal, { exact: true })).toHaveValue('2')
    }
  },
)

test(
  'the week recommendation asks how many eat at each meal',
  { tag: '@v1.2.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
    const dialog = page.getByRole('dialog')
    const rows = dialog.locator('.diners-plan tbody tr')
    await expect(rows).toHaveCount(7)
    // עמודות: בוקר, צהריים, ערב. כל תא ממולא בברירת המחדל
    const first = rows.nth(0).locator('td')
    await expect(first.nth(0).locator('input[type="number"]')).toHaveValue('2')

    // בוקר ביום הראשון לא רלוונטי (✕), וצהריים עם 4 סועדים
    await first.nth(0).getByRole('button').click()
    await expect(first.nth(0).locator('input[type="number"]')).toHaveValue('0')
    await first.nth(1).locator('input[type="number"]').fill('4')
    // 0 מוקלד ביד גם מסמן כלא רלוונטית
    await rows.nth(1).locator('td').nth(2).locator('input[type="number"]').fill('0')

    await dialog.getByRole('button', { name: 'להמלצה' }).click()
    await expect(dialog.locator('.plan-preview > li').first()).toContainText('לא רלוונטית')
    await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
    await expect(dialog).toBeHidden()

    await expect(dayMeal(page, 0, 'בוקר')).toContainText('לא רלוונטית')
    await expect(dayMeal(page, 0, 'צהריים')).toContainText('4 סועדים')
    await expect(dayMeal(page, 1, 'ערב')).toContainText('לא רלוונטית')
    await expect(dayMeal(page, 1, 'בוקר')).not.toContainText('הוספה')

    // ארוחה לא רלוונטית לא מקבלת המלצה בפעם הבאה
    await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
    await expect(dialog.getByText('כל הארוחות כבר מתוכננות.')).toBeVisible()
  },
)

test('a meal can be marked as not relevant', { tag: '@v1.2.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await todayMeal(page, 'צהריים').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('הארוחה לא רלוונטית').check()
  await expect(dialog.locator('.combobox')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
  await expect(todayMeal(page, 'צהריים')).toContainText('לא רלוונטית')

  await (await dayMenuItem(page.locator('.day.today'), 'המלצה ליום')).click()
  // רק הארוחות שעוד לא תוכננו
  await expect(dialog.locator('.diners-plan thead th[scope=col]')).toHaveText([
    'יום',
    'בוקר',
    'ערב',
  ])

  // ביטול הסימון מחזיר ארוחה רגילה
  await dialog.getByRole('button', { name: 'ביטול' }).click()
  await todayMeal(page, 'צהריים').click()
  await dialog.getByLabel('הארוחה לא רלוונטית').uncheck()
  await expect(dialog.locator('.combobox')).toBeVisible()
})
