import { expect, test, type Page } from '@playwright/test'
import {
  ALL_MEALS,
  GUY,
  chooseShownMeals,
  goTo,
  resetEmulators,
  signInToWeek,
  todayMeal,
} from './helpers'

// v1.1.0: הגדרות הלוח מול הגדרות אישיות, קוביות מתקפלות וביניים
// v2.4.0: אין יותר שום דבר שקשור לכשרות

test.beforeEach(resetEmulators)

function card(page: Page, title: string) {
  return page.locator('.settings-card', { has: page.getByRole('heading', { name: title }) })
}

async function saveBoardSettings(page: Page, meals = ALL_MEALS) {
  const board = card(page, 'הגדרות הלוח')
  await chooseShownMeals(board, meals)
  await board.getByRole('button', { name: 'שמירה' }).click()
  await expect(board.getByText('נשמר')).toBeVisible()
}

test(
  'settings are split into the board and personal groups',
  { tag: '@v1.1.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const board = page.getByRole('region', { name: 'הלוח "הלוח שלי"' })
    const personal = page.getByRole('region', { name: 'אישי' })
    await expect(board.getByRole('heading', { name: 'הגדרות הלוח' })).toBeVisible()
    await expect(board.getByRole('heading', { name: 'שיתוף' })).toBeVisible()
    await expect(personal.getByRole('heading', { name: 'הפרופיל שלי' })).toBeVisible()
    await expect(personal.getByRole('heading', { name: 'רקע' })).toBeVisible()
  },
)

test('every settings card folds, and stays folded', { tag: '@v1.1.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  const background = card(page, 'רקע')
  const toggle = background.getByRole('button', { name: 'רקע' })
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(background.getByRole('radio').first()).toBeVisible()
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(background.getByRole('radio')).toHaveCount(0)

  await page.reload()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await toggle.click()
  await expect(background.getByRole('radio').first()).toBeVisible()
  // כל הקוביות מתקפלות
  await expect(page.locator('.settings-card')).toHaveCount(
    await page.locator('.settings-card-toggle').count(),
  )
})

test('snacks add two meals to every day', { tag: '@v1.1.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await expect(page.locator('.day.today .meal-row')).toHaveCount(3)
  await goTo(page, '#/settings')
  await saveBoardSettings(page)
  await goTo(page, '#/')
  await expect(page.locator('.day.today .meal-row')).toHaveCount(5)
  await expect(todayMeal(page, 'ביניים של בוקר')).toBeVisible()
})

test('nothing about kashrut is left in the app', { tag: '@v2.4.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  await expect(card(page, 'הגדרות הלוח').getByText(/בשרי|חלבי|כשרות/)).toHaveCount(0)

  // שמירת הגדרות הלוח עדיין עובדת בלי השדה הישן
  await saveBoardSettings(page)

  await goTo(page, '#/foods')
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const editor = page.getByRole('dialog')
  await expect(editor.getByLabel('שם')).toBeVisible()
  await expect(editor.getByText(/כשרות|בשרי|חלבי|פרווה/)).toHaveCount(0)
  await editor.getByRole('button', { name: 'ביטול' }).click()

  // בשר וגבינה באותה ארוחה בלי אזהרה
  await goTo(page, '#/')
  await todayMeal(page, 'ערב').click()
  const dialog = page.getByRole('dialog')
  const search = dialog.locator('.combobox input')
  for (const food of ['חזה עוף', "קוטג'"]) {
    await search.fill(food)
    await dialog.locator('.suggestions button', { hasText: food }).first().click()
  }
  await expect(dialog.getByRole('button', { name: "הסרת קוטג'" })).toBeVisible()
  await expect(dialog.locator('.warning')).toHaveCount(0)
  await expect(dialog.getByText(/בשרי|חלבי/)).toHaveCount(0)
})

test('the guide does not mention kashrut', { tag: '@v2.4.0' }, async ({ page }) => {
  await page.goto('')
  await page.locator('.app-footer').getByRole('button', { name: 'מדריך' }).click()
  const dialog = page.getByRole('dialog', { name: 'מדריך קצר' })
  await expect(dialog.getByRole('heading', { name: 'המלצות' })).toBeVisible()
  await expect(dialog).not.toContainText(/בשרי|חלבי|פרווה|כשרות/)
})
