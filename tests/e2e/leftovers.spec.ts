import { expect, test, type Page } from '@playwright/test'
import { GUY, goTo, resetEmulators, signInToWeek } from './helpers'

// v1.1.0: שאריות. מאכל שיוצאות ממנו יותר מנות מוצע בארוחות של היומיים הבאים

test.beforeEach(resetEmulators)

function dayMeal(page: Page, day: number, meal: string) {
  return page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: meal })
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

test('offers what is left of a dish in the next days', { tag: '@v1.1.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await setYield(page, 'חזה עוף', '6')

  // ערב ביום הראשון: 2 סועדים, נשארות 4 מנות
  await dayMeal(page, 0, 'ערב').click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('.combobox input').fill('חזה עוף')
  await dialog.locator('.suggestions button', { hasText: 'חזה עוף' }).first().click()
  // אותה ארוחה לא מציעה את עצמה
  await expect(dialog.locator('.leftovers')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()

  await dayMeal(page, 1, 'צהריים').click()
  const chip = dialog.locator('.leftovers button', { hasText: 'חזה עוף' })
  await expect(chip).toContainText('4 מנות')
  await chip.click()
  await expect(dialog.locator('.tag', { hasText: 'שאריות' })).toBeVisible()
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
  await expect(dayMeal(page, 1, 'צהריים')).toContainText('חזה עוף (שאריות)')

  // אחרי שאכלו 2 מנות, נשארו 2 לערב
  await dayMeal(page, 1, 'ערב').click()
  await expect(dialog.locator('.leftovers button', { hasText: 'חזה עוף' })).toContainText('2 מנות')
})
