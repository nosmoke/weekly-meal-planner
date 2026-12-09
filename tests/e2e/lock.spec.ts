import { expect, test } from '@playwright/test'
import { dayMenuItem, GUY, planToday, resetEmulators, signInToWeek, todayMeal } from './helpers'

// v2.7.0: נעילת יום או שבוע. ביום נעול אי אפשר לשנות ארוחות, ואין תיבות להוספת אוכל

test.beforeEach(resetEmulators)

test(
  'a locked day shows its meals without any way to change them',
  { tag: '@v2.7.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await planToday(page, 'ערב', ['חזה עוף'])
    const today = page.locator('.day.today')
    await (await dayMenuItem(today, 'נעילת היום')).click()
    await expect(today.locator('.lock-badge')).toBeVisible()

    // בתפריט: הנעילה מסומנת, ואין המלצה או ניקוי. העתקה ממנו מותרת
    const lock = await dayMenuItem(today, 'נעילת היום')
    await expect(lock).toHaveAttribute('aria-checked', 'true')
    const menu = today.getByRole('menu')
    await expect(menu.getByRole('menuitem', { name: 'המלצה ליום' })).toHaveCount(0)
    await expect(menu.getByRole('menuitem', { name: 'ניקוי היום' })).toHaveCount(0)
    await expect(menu.getByRole('menuitem', { name: 'העתקת היום' })).toBeVisible()
    await page.keyboard.press('Escape')

    // הארוחה נפתחת לקריאה בלבד: בלי חיפוש, בלי שמירה ובלי הסרה
    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('היום נעול')).toBeVisible()
    await expect(dialog.getByText('חזה עוף')).toBeVisible()
    await expect(dialog.locator('.combobox')).toHaveCount(0)
    await expect(dialog.getByRole('button', { name: 'שמירה' })).toHaveCount(0)
    await expect(dialog.getByRole('button', { name: /הסרת/ })).toHaveCount(0)
    await dialog.getByRole('button', { name: 'סגירה' }).last().click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)

    // ארוחה ריקה ביום נעול לא מציעה "הוספה"
    await expect(todayMeal(page, 'בוקר')).not.toContainText('הוספה')

    // פתיחת הנעילה מחזירה את העריכה
    await (await dayMenuItem(today, 'נעילת היום')).click()
    await expect(today.locator('.lock-badge')).toHaveCount(0)
    await todayMeal(page, 'ערב').click()
    await expect(page.locator('.combobox input')).toBeVisible()
  },
)

test(
  'locking the week locks every day, and copying skips locked days',
  { tag: '@v2.7.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await planToday(page, 'ערב', ['חזה עוף'])
    await page.getByRole('button', { name: 'נעילת השבוע' }).click()
    await expect(page.locator('.day .lock-badge')).toHaveCount(7)
    await expect(page.getByText('השבוע נעול')).toBeVisible()
    await expect(page.getByRole('button', { name: 'המלצה לשבוע' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'ניקוי השבוע' })).toHaveCount(0)

    // מעתיקים את היום ליום אחר בשבוע הנעול: לא מועתק
    const otherId = await page.locator('.day:not(.today)').first().getAttribute('id')
    const other = otherId!.replace('day-', '')
    await (await dayMenuItem(page.locator('.day.today'), 'העתקת היום')).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('לאיזה תאריך?').fill(other)
    await dialog.getByRole('button', { name: 'העתקה' }).click()
    await expect(dialog.getByText('הועתק, חוץ מיום אחד נעול.')).toBeVisible()
    await dialog.getByRole('button', { name: 'סגירה' }).first().click()
    await expect(page.locator(`#day-${other}`)).not.toContainText('חזה עוף')

    // פתיחת השבוע
    await page.getByRole('button', { name: 'פתיחת השבוע' }).click()
    await expect(page.locator('.day .lock-badge')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'נעילת השבוע' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'המלצה לשבוע' })).toBeVisible()
  },
)
