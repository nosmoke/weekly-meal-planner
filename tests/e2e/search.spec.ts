import { expect, test } from '@playwright/test'
import { GUY, goTo, planToday, resetEmulators, signInToWeek, todayMeal } from './helpers'

// v1.9.0: חיפוש חכם בהוספת מאכל לארוחה (DESIGN §5.7)

test.beforeEach(resetEmulators)

test(
  'suggests foods before typing, filters by what the meal still needs, and forgives typos',
  { tag: '@v1.9.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    const results = dialog.getByRole('list', { name: 'מאכלים' })

    // לפני שמקלידים: הצעות שמתאימות לארוחה
    await expect(dialog.getByText('מתאים לארוחה')).toBeVisible()
    await expect(results.getByRole('button')).toHaveCount(6)
    // הצ'יפים לפי סוג, ומה שחסר בתבנית מסומן
    const chips = dialog.getByRole('group', { name: 'סוג המאכל' })
    await expect(chips.getByRole('button', { name: /חלבון.*חסר/ })).toBeVisible()
    await expect(chips.getByRole('button', { name: /כשר|בשרי|חלבי/ })).toHaveCount(0)

    // סינון לפי חלבון: כל התוצאות חלבון, עם פרטים
    await chips.getByRole('button', { name: /חלבון/ }).click()
    for (const meta of await results.locator('.suggestion-meta').allTextContents()) {
      expect(meta).toContain('חלבון')
      expect(meta).toMatch(/לא הוגש לאחרונה|הוגש/)
    }
    await results.getByRole('button').first().click()

    // אחרי שיש חלבון, הוא כבר לא חסר
    await expect(chips.getByRole('button', { name: /חלבון.*חסר/ })).toHaveCount(0)
    await chips.getByRole('button', { name: 'הכול' }).click()

    // שגיאת הקלדה וכתיב חסר
    const search = dialog.getByLabel('חיפוש במאגר או שם חופשי')
    await search.fill('שקשקה')
    await expect(results.getByRole('button').first()).toContainText('שקשוקה')
    await search.fill('ספגטי')
    await expect(results.getByRole('button').first()).toContainText('פסטה')
  },
)

test(
  'creates a missing food in place, and offers recent foods in one tap',
  { tag: '@v1.9.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await planToday(page, 'צהריים', ['פסטה'])

    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    // אחרונים: מה שהוגש היום לא נחשב, רק ימים קודמים. כאן אין עדיין
    await expect(dialog.getByText('אחרונים')).toHaveCount(0)
    const search = dialog.getByLabel('חיפוש במאגר או שם חופשי')
    await search.fill('קציצות של סבתא')
    await dialog.getByRole('button', { name: /יצירת "קציצות של סבתא" במאגר/ }).click()
    await expect(dialog.locator('.meal-items')).toContainText('קציצות של סבתא')
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()

    // נשמר במאגר כמאכל אמיתי
    await goTo(page, '#/foods')
    await page.getByLabel('חיפוש מאכל').fill('קציצות של סבתא')
    await expect(page.locator('.food-list .food-name', { hasText: 'קציצות של סבתא' })).toBeVisible()

    // מחר: מה שהוגש היום מוצע ב"אחרונים"
    await goTo(page, '#/')
    await expect(page.locator('.day.today')).toBeVisible()
    const tomorrow = page.locator('.day.today + .day')
    test.skip((await tomorrow.count()) === 0, 'היום הוא היום האחרון בשבוע')
    await tomorrow.locator('.meal-row', { hasText: 'ערב' }).click()
    const recent = dialog.locator('.recent-foods')
    await expect(recent).toContainText('קציצות של סבתא')
    await recent.getByRole('button', { name: /פסטה/ }).click()
    await expect(dialog.locator('.meal-items')).toContainText('פסטה')
  },
)
