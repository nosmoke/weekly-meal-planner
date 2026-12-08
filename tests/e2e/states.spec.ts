import { expect, test } from '@playwright/test'
import { GUY, planToday, resetEmulators, signIn, signInToWeek, todayMeal } from './helpers'

// v1.0.0: מצבי טעינה, שגיאות ומסכים ריקים

test.beforeEach(resetEmulators)

test('an empty week explains how to start', { tag: '@v1.0.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  const hint = page.getByText('השבוע עוד ריק')
  await expect(hint).toBeVisible()
  await planToday(page, 'ערב', ['פסטה'])
  await expect(hint).toBeHidden()
})

test(
  'works without a connection and saves when it returns',
  { tag: '@v1.0.0' },
  async ({ page, context, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await context.setOffline(true)
    const banner = page.getByText('אין חיבור לרשת')
    await expect(banner).toBeVisible()

    // השמירה לא נתקעת על "שומר…": החלונית נסגרת והארוחה מוצגת מיד
    await planToday(page, 'ערב', ['פסטה'])
    await expect(todayMeal(page, 'ערב')).toContainText('פסטה')

    await context.setOffline(false)
    await expect(banner).toBeHidden()
    // השינוי הגיע לשרת: מכשיר אחר, בלי המטמון המקומי, רואה אותו
    const other = await browser.newPage()
    await signIn(other, GUY.email, GUY.name)
    await expect(todayMeal(other, 'ערב')).toContainText('פסטה')
    await other.close()
  },
)

test('the short guide opens from the footer', { tag: '@v1.0.0' }, async ({ page }) => {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.goto('')
  await page.locator('.app-footer').getByRole('button', { name: 'מדריך' }).click()
  const dialog = page.getByRole('dialog', { name: 'מדריך קצר' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'המלצות' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})
