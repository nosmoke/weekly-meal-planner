import { expect, test } from '@playwright/test'
import { GUY, planToday, resetEmulators, signInToWeek, todayMeal } from './helpers'

// v0.7.0: ניקוי יום או שבוע, עם אישור וביטול

test.beforeEach(resetEmulators)

test('clears a whole day after confirmation', { tag: '@v0.7.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await planToday(page, 'צהריים', ['פסטה'])
  await planToday(page, 'ערב', ['חזה עוף'])

  const today = page.locator('.day.today')
  await today.getByRole('button', { name: 'ניקוי היום' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('למחוק את כל 2 הארוחות המתוכננות?')
  await dialog.getByRole('button', { name: 'מחיקה' }).click()
  await expect(dialog).toBeHidden()

  await expect(todayMeal(page, 'צהריים')).toContainText('הוספה')
  await expect(todayMeal(page, 'ערב')).toContainText('הוספה')
  await expect(page.getByRole('status')).toContainText('2 ארוחות נמחקו.')
  // אין יותר מה לנקות
  await expect(today.getByRole('button', { name: 'ניקוי היום' })).toHaveCount(0)

  await page.reload()
  await expect(todayMeal(page, 'ערב')).toContainText('הוספה')
})

test('cancelling the confirmation keeps the meals', { tag: '@v0.7.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await planToday(page, 'ערב', ['פסטה'])
  await page.locator('.day.today').getByRole('button', { name: 'ניקוי היום' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'ביטול' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(todayMeal(page, 'ערב')).toContainText('פסטה')
})

test('clears the whole week and undoes it', { tag: '@v0.7.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await planToday(page, 'ערב', ['פסטה'])
  await page.getByRole('button', { name: 'ניקוי השבוע' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('למחוק את הארוחה המתוכננת?')
  await dialog.getByRole('button', { name: 'מחיקה' }).click()
  await expect(todayMeal(page, 'ערב')).toContainText('הוספה')
  await expect(page.getByRole('button', { name: 'ניקוי השבוע' })).toHaveCount(0)

  const bar = page.getByRole('status')
  await expect(bar).toContainText('ארוחה אחת נמחקה.')
  await bar.getByRole('button', { name: 'ביטול' }).click()
  await expect(bar).toBeHidden()
  await expect(todayMeal(page, 'ערב')).toContainText('פסטה')

  await page.reload()
  await expect(todayMeal(page, 'ערב')).toContainText('פסטה')
})
