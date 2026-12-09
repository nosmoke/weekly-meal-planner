import { expect, test } from '@playwright/test'
import { GUY, goTo, planToday, resetEmulators, signInToWeek, todayMeal } from './helpers'

// v1.6.0: קיצורי מקלדת וביטול (DESIGN §8.2)

test.beforeEach(resetEmulators)

test(
  'arrows, T, R, / and ? work, and are ignored while typing',
  { tag: '@v1.6.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const title = page.locator('.week-title h2')
    const thisWeek = await title.textContent()

    // RTL: חץ שמאלה קדימה בזמן, ימינה אחורה
    await page.keyboard.press('ArrowLeft')
    await expect(title).not.toHaveText(thisWeek!)
    await expect(page.locator('.day.today')).toHaveCount(0)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.week-title')).toContainText('בשבוע שעבר')
    await page.keyboard.press('t')
    await expect(title).toHaveText(thisWeek!)

    // R: המלצה לשבוע
    await page.keyboard.press('r')
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('button', { name: 'להמלצה' })).toBeVisible()
    // בזמן שחלונית פתוחה הקיצורים שותקים
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(title).toHaveText(thisWeek!)

    // /: עוברים למאגר עם פוקוס בחיפוש. הקלדה שם לא מפעילה קיצורים
    await page.keyboard.press('/')
    await expect(page).toHaveURL(/#\/foods$/)
    const search = page.getByRole('searchbox', { name: /חיפוש/ })
    await expect(search).toBeFocused()
    await page.keyboard.type('tr')
    await expect(search).toHaveValue('tr')
    await expect(page).toHaveURL(/#\/foods$/)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // R ממסך המאגר: חוזרים לשבוע וההמלצה נפתחת
    await search.blur()
    await page.keyboard.press('r')
    await expect(page).toHaveURL(/#\/$/)
    await expect(page.getByRole('dialog').getByRole('button', { name: 'להמלצה' })).toBeVisible()
    await page.keyboard.press('Escape')

    // ?: רשימת הקיצורים
    await page.keyboard.press('Shift+Slash')
    const help = page.getByRole('dialog', { name: 'קיצורי מקלדת' })
    await expect(help).toBeVisible()
    await expect(help.getByRole('row')).toHaveCount(8)
  },
)

test('Ctrl+Z undoes the last meal change and a clear', { tag: '@v1.6.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await planToday(page, 'ערב', ['פסטה'])
  await expect(todayMeal(page, 'ערב')).toContainText('פסטה')
  await planToday(page, 'ערב', ['אורז'])
  await expect(todayMeal(page, 'ערב')).toContainText('אורז')

  // הביטול מחזיר את הארוחה שהייתה, ושומר בשרת
  await page.keyboard.press('Control+z')
  await expect(page.getByRole('status').filter({ hasText: 'בוטל: שינוי בארוחה' })).toBeVisible()
  await expect(todayMeal(page, 'ערב')).toContainText('פסטה')
  await expect(todayMeal(page, 'ערב')).not.toContainText('אורז')
  await page.keyboard.press('Control+z')
  await expect(todayMeal(page, 'ערב')).toContainText('הוספה')
  await page.keyboard.press('Control+z')
  await expect(page.getByRole('status').filter({ hasText: 'אין מה לבטל' })).toBeVisible()

  // ניקוי השבוע, ואז Ctrl+Z
  await planToday(page, 'צהריים', ['פסטה'])
  await page.getByRole('button', { name: 'ניקוי השבוע' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'מחיקה' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(todayMeal(page, 'צהריים')).toContainText('הוספה')
  await page.keyboard.press('Control+z')
  await expect(page.getByRole('status').filter({ hasText: 'בוטל: הניקוי' })).toBeVisible()
  await expect(todayMeal(page, 'צהריים')).toContainText('פסטה')
  await page.reload()
  await expect(todayMeal(page, 'צהריים')).toContainText('פסטה')
  // אחרי רענון אין היסטוריה
  await goTo(page, '#/')
  await page.keyboard.press('Control+z')
  await expect(page.getByRole('status').filter({ hasText: 'אין מה לבטל' })).toBeVisible()
})
