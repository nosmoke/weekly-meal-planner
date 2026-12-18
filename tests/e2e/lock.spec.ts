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

// v2.18.0: שבוע שעבר ננעל אוטומטית, ואפשר לפתוח אותו או יום אחד ממנו
test(
  'past weeks are locked automatically and can be opened',
  { tag: '@v2.18.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    // השבוע הנוכחי לא נעול
    await expect(page.locator('.day .lock-badge')).toHaveCount(0)

    await page.getByRole('button', { name: 'השבוע הקודם' }).click()
    await expect(page.locator('.week-title')).toContainText('בשבוע שעבר')
    await expect(page.locator('.day .lock-badge')).toHaveCount(7)
    await expect(page.getByText('שבוע שעבר ננעל אוטומטית')).toBeVisible()
    await expect(page.getByRole('button', { name: 'המלצה לשבוע' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'פתיחת השבוע' })).toBeVisible()

    // פתיחת יום אחד בלבד
    const first = page.locator('.day').first()
    const lock = await dayMenuItem(first, 'נעילת היום')
    await expect(lock).toHaveAttribute('aria-checked', 'true')
    await lock.click()
    await expect(first.locator('.lock-badge')).toHaveCount(0)
    await expect(page.locator('.day .lock-badge')).toHaveCount(6)

    // כשיום אחד פתוח, השבוע לא נעול. נועלים את כולו ואז פותחים את כולו, ומוסיפים ארוחה
    await page.getByRole('button', { name: 'נעילת השבוע' }).click()
    await expect(page.locator('.day .lock-badge')).toHaveCount(7)
    await page.getByRole('button', { name: 'פתיחת השבוע' }).click()
    await expect(page.locator('.day .lock-badge')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'המלצה לשבוע' })).toBeVisible()
    await first.locator('.meal-row').filter({ hasText: 'ערב' }).click()
    await page.locator('.combobox input').fill('פסטה')
    await page.locator('.suggestions button', { hasText: 'פסטה' }).first().click()
    await page.getByRole('button', { name: 'שמירה' }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await expect(first).toContainText('פסטה')

    // הפתיחה נשמרת גם אחרי טעינה מחדש
    await page.reload()
    await page.getByRole('button', { name: 'השבוע הקודם' }).click()
    await expect(page.locator('.day').first()).toContainText('פסטה')
    await expect(page.locator('.day .lock-badge')).toHaveCount(0)
  },
)

test('copying into a past week skips its locked days', { tag: '@v2.18.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await planToday(page, 'ערב', ['חזה עוף'])
  await page.getByRole('button', { name: 'העתקת השבוע' }).click()
  const dialog = page.getByRole('dialog')
  const todayId = await page.locator('.day.today').getAttribute('id')
  const lastWeek = new Date(`${todayId!.replace('day-', '')}T12:00:00Z`)
  lastWeek.setUTCDate(lastWeek.getUTCDate() - 7)
  await dialog.getByLabel(/לאיזה שבוע/).fill(lastWeek.toISOString().slice(0, 10))
  await dialog.getByRole('button', { name: 'העתקה' }).click()
  await expect(dialog.getByText(/נעול/)).toBeVisible()
  await dialog.getByRole('button', { name: 'סגירה' }).first().click()
  await page.getByRole('button', { name: 'השבוע הקודם' }).click()
  await expect(page.locator('.days')).not.toContainText('חזה עוף')
})
