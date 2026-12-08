import { expect, test } from '@playwright/test'
import { goTo, GUY, resetEmulators, signInToWeek } from './helpers'

// v0.3.0: השם שמוצג באפליקציה

test.beforeEach(resetEmulators)

test('changes the display name', { tag: '@v0.3.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  const card = page.locator('.settings-card', {
    has: page.getByRole('heading', { name: 'הפרופיל שלי' }),
  })
  await card.getByLabel('השם שמוצג באפליקציה').fill('גיא')
  await card.getByRole('button', { name: 'שמירה' }).click()
  await expect(card.getByText('נשמר')).toBeVisible()
  await page.reload()
  await expect(card.getByLabel('השם שמוצג באפליקציה')).toHaveValue('גיא')
  // מופיע גם ברשימת החברים של הלוח (v0.5.0)
  await expect(page.locator('.member-list')).toContainText('גיא')
})

test('rejects an empty display name', { tag: '@v0.3.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  const card = page.locator('.settings-card', {
    has: page.getByRole('heading', { name: 'הפרופיל שלי' }),
  })
  await card.getByLabel('השם שמוצג באפליקציה').fill('  ')
  await expect(card.getByText(/השם צריך להכיל/)).toBeVisible()
  await expect(card.getByRole('button', { name: 'שמירה' })).toBeDisabled()
})
