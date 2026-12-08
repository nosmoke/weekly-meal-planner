import { expect, test, type Page } from '@playwright/test'
import { GUY, goTo, resetEmulators, signInToWeek, todayMeal } from './helpers'

// v1.1.0: הגדרות הלוח מול הגדרות אישיות, קוביות מתקפלות, ביניים והפרדת בשרי וחלבי

test.beforeEach(resetEmulators)

function card(page: Page, title: string) {
  return page.locator('.settings-card', { has: page.getByRole('heading', { name: title }) })
}

async function saveBoardSettings(page: Page, check: string) {
  const board = card(page, 'הגדרות הלוח')
  await board.getByLabel(check).check()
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
  await saveBoardSettings(page, 'ארוחות ביניים')
  await goTo(page, '#/')
  await expect(page.locator('.day.today .meal-row')).toHaveCount(5)
  await expect(todayMeal(page, 'ביניים של בוקר')).toBeVisible()
})

test('warns when a meal mixes meat and dairy', { tag: '@v1.1.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  await saveBoardSettings(page, 'הפרדת בשרי וחלבי')
  await goTo(page, '#/')
  await todayMeal(page, 'ערב').click()
  const dialog = page.getByRole('dialog')
  const search = dialog.locator('.combobox input')
  for (const food of ['חזה עוף', "קוטג'"]) {
    await search.fill(food)
    await dialog.locator('.suggestions button', { hasText: food }).first().click()
  }
  await expect(dialog.locator('.warning')).toHaveText('יש בארוחה גם בשרי וגם חלבי.')
  await dialog.getByRole('button', { name: `הסרת קוטג'` }).click()
  await expect(dialog.locator('.warning')).toHaveCount(0)
})
