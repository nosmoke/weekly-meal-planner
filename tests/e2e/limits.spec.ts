import { expect, test, type Page } from '@playwright/test'
import {
  GUY,
  createPlanner,
  goTo,
  planToday,
  resetEmulators,
  seedSettings,
  signInToWeek,
  todayMeal,
} from './helpers'

// v2.20.0: פחמימה קטנה או גדולה, ארוחות בלי תנור, ומאכלים שמכינים רק בחלק מהימים

test.beforeEach(resetEmulators)

const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']

type Limits = { size?: 'קטנה' | 'גדולה'; days?: string[]; oven?: boolean }

/** מוסיף מאכל לערב בלבד */
async function addFood(page: Page, name: string, category: string, limits: Limits = {}) {
  await goTo(page, '#/foods')
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('שם').fill(name)
  // הגודל מוצג רק בפחמימה
  await expect(editor.getByLabel('גודל הפחמימה')).toHaveCount(0)
  await editor.getByRole('group', { name: 'קטגוריות' }).getByText(category, { exact: true }).click()
  await editor
    .getByRole('group', { name: 'מתאים לארוחות' })
    .getByText('ערב', { exact: true })
    .click()
  if (limits.size) await editor.getByLabel('גודל הפחמימה').selectOption({ label: limits.size })
  for (const day of limits.days ?? []) {
    await editor
      .getByRole('group', { name: 'באילו ימים מכינים' })
      .getByText(day, { exact: true })
      .click()
  }
  if (limits.oven) {
    await editor.getByLabel('נכנס לתנור').check()
    await editor.getByLabel('בתנור (דקות)').fill('40')
  }
  await editor.getByRole('button', { name: 'שמירה' }).click()
  await expect(editor).toBeHidden()
}

function foodRow(page: Page, name: string) {
  return page.locator('.food-list li', { has: page.locator('.food-name', { hasText: name }) })
}

function itemNames(page: Page) {
  return page.getByRole('dialog').locator('.meal-items .meal-item-name')
}

/** היום בשבוע של הדפדפן (אזור הזמן של הבדיקות) */
const todayName = async (page: Page) => DAYS[await page.evaluate(() => new Date().getDay())]

async function saveTemplates(page: Page) {
  const templates = page.locator('section.templates')
  await templates.getByRole('button', { name: 'שמירה' }).click()
  await expect(templates.getByText('נשמר')).toBeVisible()
}

/** ממליץ כמה פעמים לערב של היום, ומחזיר את כל מה שהוצע */
async function rollDinner(page: Page, times: number): Promise<Set<string>> {
  const dialog = page.getByRole('dialog')
  const seen = new Set<string>()
  await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
  for (let i = 0; i < times; i++) {
    await expect(itemNames(page).first()).toBeVisible()
    for (const name of await itemNames(page).allTextContents()) seen.add(name.trim())
    await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
  }
  return seen
}

test(
  'a dinner that asks for a small carb gets only small carbs',
  { tag: '@v2.20.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const dinner = page.locator('.template-meal[data-meal="dinner"]')
    // רק במשבצת שיש בה פחמימה
    await expect(dinner.getByLabel('איזו פחמימה במשבצת 1')).toHaveCount(0)
    await dinner.getByLabel('איזו פחמימה במשבצת 2').selectOption({ label: 'פחמימה קטנה' })
    await expect(dinner.getByText('אף פחמימה במאגר לא מסומנת בגודל הזה')).toBeVisible()
    await saveTemplates(page)

    await addFood(page, 'טוסט דק', 'פחמימה', { size: 'קטנה' })
    await addFood(page, 'תבשיל אורז', 'פחמימה', { size: 'גדולה' })
    await expect(foodRow(page, 'טוסט דק').locator('.tag-carb')).toHaveText('פחמימה · קטנה')
    await expect(foodRow(page, 'תבשיל אורז').locator('.tag-carb')).toHaveText('פחמימה · גדולה')

    await page.reload()
    await goTo(page, '#/settings')
    await expect(dinner.getByLabel('איזו פחמימה במשבצת 2')).toHaveValue('small')
    await expect(dinner.getByText('אף פחמימה במאגר לא מסומנת בגודל הזה')).toHaveCount(0)

    await goTo(page, '#/')
    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
    for (let i = 0; i < 4; i++) {
      await expect(itemNames(page)).toHaveCount(3)
      await expect(itemNames(page).nth(1)).toHaveText('טוסט דק')
      await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
    }
  },
)

/** ערב של משבצת אחת, מסוג שאין במאגר הבסיסי: מאכל אחד בתנור ואחד בלי */
async function ovenOrColdDinner(page: Page) {
  await goTo(page, '#/settings')
  const dinner = page.locator('.template-meal[data-meal="dinner"]')
  await dinner.getByRole('button', { name: 'הסרת משבצת 3 מערב' }).click()
  await dinner.getByRole('button', { name: 'הסרת משבצת 2 מערב' }).click()
  const slot = dinner.getByRole('group', { name: 'משבצת 1' })
  await slot.getByText('חלבון', { exact: true }).click()
  await slot.getByText('אחר', { exact: true }).click()
  await saveTemplates(page)
  await addFood(page, 'מאפה', 'אחר', { oven: true })
  await addFood(page, 'מנה קרה', 'אחר')
}

const dinnerOf = (page: Page, day: number) =>
  page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: 'ערב' })

test(
  'one dinner of the week is no-oven by default, and one meal can differ',
  { tag: '@v2.25.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const today = await todayName(page)
    const tomorrow = DAYS[(DAYS.indexOf(today) + 1) % 7]
    await ovenOrColdDinner(page)
    await goTo(page, '#/settings')
    // לא לפי סוג ארוחה: בתבניות כבר אין סימון, ובטבלה מסמנים יום אחד
    await expect(page.locator('.template-meal').getByText('בלי תנור')).toHaveCount(0)
    await page.getByLabel(`בלי תנור בערב של יום ${today}`).check()
    await page.getByRole('button', { name: 'שמירה' }).first().click()
    await expect(page.getByText('נשמר')).toBeVisible()
    await page.reload()
    await expect(page.getByLabel(`בלי תנור בערב של יום ${today}`)).toBeChecked()
    await expect(page.getByLabel(`בלי תנור בערב של יום ${tomorrow}`)).not.toBeChecked()
    await expect(page.getByLabel(`בלי תנור בצהריים של יום ${today}`)).not.toBeChecked()

    await goTo(page, '#/')
    await expect(page.locator('.no-oven-badge')).toHaveCount(1)
    await expect(todayMeal(page, 'ערב').locator('.no-oven-badge')).toBeVisible()
    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    const noOven = dialog.getByLabel('בלי תנור')
    await expect(noOven).toBeChecked()
    expect(await rollDinner(page, 6)).toEqual(new Set(['מנה קרה']))

    // בלי הקלדה המאפה לא מוצע, ובחיפוש הוא נמצא ומסומן
    const suggestions = dialog.locator('.suggestions')
    await expect(suggestions.getByText('מאפה', { exact: true })).toHaveCount(0)
    await dialog.getByLabel('חיפוש במאגר או שם חופשי').fill('מאפה')
    await expect(suggestions.locator('button', { hasText: 'נכנס לתנור' })).toBeVisible()
    await dialog.getByLabel('חיפוש במאגר או שם חופשי').fill('')

    // רק הארוחה הזו עם תנור: נשמר גם בלי מאכלים
    await dialog.getByRole('button', { name: 'הסרת מנה קרה' }).click()
    await noOven.uncheck()
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.locator('.no-oven-badge')).toHaveCount(0)
    await todayMeal(page, 'ערב').click()
    await expect(noOven).not.toBeChecked()
  },
)

test(
  'the weekly recommendation table marks specific meals as no-oven',
  { tag: '@v2.25.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await createPlanner(page, 'תנור', false)
    await ovenOrColdDinner(page)
    // רק המאפה נשאר, ולכן ערב בלי תנור נשאר ריק
    await foodRow(page, 'מנה קרה').getByRole('button', { name: /עריכ/ }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'העברה לארכיון' }).click()
    await expect(dialog).toBeHidden()

    await goTo(page, '#/')
    await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
    const row = (day: number) => dialog.locator('.diners-plan tbody tr').nth(day)
    const noOven = (day: number) => row(day).locator('td').nth(2).getByRole('checkbox')
    await expect(noOven(1)).not.toBeChecked()
    await noOven(1).check()
    await noOven(3).check()
    // ארוחה לא רלוונטית: אין מה לסמן בה
    await row(4).locator('td').nth(2).getByRole('button').click()
    await expect(noOven(4)).toBeDisabled()
    await dialog.getByRole('button', { name: 'להמלצה' }).click()
    const days = dialog.locator('.plan-preview > li')
    await expect(days.nth(0)).toContainText('מאפה')
    await expect(days.nth(1)).not.toContainText('מאפה')
    await expect(days.nth(3)).not.toContainText('מאפה')
    await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
    await expect(dialog).toBeHidden()

    // הסימון נשמר גם בארוחה שלא נמצא לה מאכל, ורק בארוחות שסומנו
    await expect(page.locator('.no-oven-badge')).toHaveCount(2)
    await expect(dinnerOf(page, 1).locator('.no-oven-badge')).toBeVisible()
    await expect(dinnerOf(page, 3).locator('.no-oven-badge')).toBeVisible()
    await expect(dinnerOf(page, 0)).toContainText('מאפה')
    await dinnerOf(page, 1).click()
    await expect(dialog.getByLabel('בלי תנור')).toBeChecked()
  },
)

test(
  'a meal type marked no-oven before v2.25.0 becomes that meal on every day',
  { tag: '@v2.25.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await seedSettings(GUY.email, {
      noOvenMeals: { arrayValue: { values: [{ stringValue: 'dinner' }] } },
    })
    await expect(page.locator('.no-oven-badge')).toHaveCount(7)
    await goTo(page, '#/settings')
    for (const day of DAYS) {
      await expect(page.getByLabel(`בלי תנור בערב של יום ${day}`)).toBeChecked()
      await expect(page.getByLabel(`בלי תנור בצהריים של יום ${day}`)).not.toBeChecked()
    }
    // מורידים הכול: הסימון הישן לא חוזר אחרי השמירה
    for (const day of DAYS) await page.getByLabel(`בלי תנור בערב של יום ${day}`).uncheck()
    await page.getByRole('button', { name: 'שמירה' }).first().click()
    await expect(page.getByText('נשמר')).toBeVisible()
    await goTo(page, '#/')
    await expect(page.locator('.day').first()).toBeVisible()
    await expect(page.locator('.no-oven-badge')).toHaveCount(0)
  },
)

test(
  'a dish limited to some days is recommended only on them',
  { tag: '@v2.20.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const today = await todayName(page)
    const tomorrow = DAYS[(DAYS.indexOf(today) + 1) % 7]
    await goTo(page, '#/settings')
    const dinner = page.locator('.template-meal[data-meal="dinner"]')
    await dinner.getByRole('button', { name: 'הסרת משבצת 3 מערב' }).click()
    await dinner.getByRole('button', { name: 'הסרת משבצת 2 מערב' }).click()
    const slot = dinner.getByRole('group', { name: 'משבצת 1' })
    await slot.getByText('חלבון', { exact: true }).click()
    await slot.getByText('אחר', { exact: true }).click()
    await saveTemplates(page)

    await addFood(page, 'של היום', 'אחר', { days: [today] })
    await addFood(page, 'של מחר', 'אחר', { days: [tomorrow] })
    await expect(foodRow(page, 'של היום')).toContainText(`רק בימים: ${today}`)

    await goTo(page, '#/')
    await todayMeal(page, 'ערב').click()
    expect(await rollDinner(page, 5)).toEqual(new Set(['של היום']))
    await page.getByRole('dialog').getByRole('button', { name: 'ביטול' }).click()

    // ידנית אפשר תמיד, עם הערה
    await planToday(page, 'ערב', ['של מחר'])
    await expect(todayMeal(page, 'ערב')).toContainText('של מחר')
    await todayMeal(page, 'ערב').click()
    await expect(page.getByRole('dialog').locator('.limit-tag')).toHaveText(`רק בימים: ${tomorrow}`)
    await page.getByRole('dialog').getByRole('button', { name: 'ביטול' }).click()

    // בבקשה לשבוע אפשר לבחור רק את היום המותר
    await page.getByRole('button', { name: 'בקשת מאכל' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('איזה מאכל?').fill('של היום')
    await dialog.locator('.suggestions button', { hasText: 'של היום' }).click()
    await expect(dialog.getByLabel('באיזה יום?').locator('option')).toHaveCount(2)
  },
)

test(
  'a salad prepared for dinner only comes back at lunch as leftovers',
  { tag: '@v2.20.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/foods')
    await page.getByRole('button', { name: 'הוספת מאכל' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('שם').fill('סלט הבית')
    await dialog.getByRole('group', { name: 'קטגוריות' }).getByText('ירק', { exact: true }).click()
    const meals = dialog.getByRole('group', { name: 'מתאים לארוחות' })
    const prepared = dialog.getByRole('group', { name: 'לאילו ארוחות מכינים' })
    await meals.getByText('ערב', { exact: true }).click()
    // עם ארוחה אחת אין מה לבחור
    await expect(prepared).toHaveCount(0)
    await meals.getByText('צהריים', { exact: true }).click()
    await prepared.getByText('ערב', { exact: true }).click()
    await dialog.getByLabel('כמה מנות יוצאות מהכנה אחת').fill('6')
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(foodRow(page, 'סלט הבית')).toContainText('מכינים רק ל: ערב')

    // השבוע הבא, כדי שיהיו בו יומיים רצופים בכל יום שבו הבדיקה רצה
    await goTo(page, '#/')
    await page.getByRole('button', { name: 'השבוע הבא' }).click()
    const meal = (day: number, name: string) =>
      page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: name })

    // בצהריים מוצאים אותו רק בחיפוש, עם הערה
    await meal(0, 'צהריים').click()
    await dialog.getByLabel('חיפוש במאגר או שם חופשי').fill('סלט הבית')
    await expect(
      dialog.locator('.suggestions button', { hasText: 'סלט הבית' }).first(),
    ).toContainText('מכינים רק ל: ערב')
    await dialog.getByRole('button', { name: 'ביטול' }).click()

    await meal(0, 'ערב').click()
    await dialog.getByLabel('חיפוש במאגר או שם חופשי').fill('סלט הבית')
    await dialog.locator('.suggestions button', { hasText: 'סלט הבית' }).first().click()
    await expect(dialog.locator('.limit-tag')).toHaveCount(0)
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()

    // למחרת בצהריים ההמלצה בוחרת בשאריות
    await meal(1, 'צהריים').click()
    await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
    const salad = dialog.locator('.meal-items li', { hasText: 'סלט הבית' })
    await expect(salad).toContainText('שאריות')
    await expect(salad.locator('.limit-tag')).toHaveCount(0)
  },
)
