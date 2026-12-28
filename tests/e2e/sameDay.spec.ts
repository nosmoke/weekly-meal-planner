import { expect, test, type Page } from '@playwright/test'
import { goTo, GUY, resetEmulators, signInToWeek } from './helpers'

// v2.26.0: אותה מנה לא חוזרת בשתי ארוחות באותו יום (DESIGN §5.19)

test.beforeEach(resetEmulators)

const DISH = 'תבשיל בדיקה'

/** צהריים וערב עם משבצת אחת מסוג "אחר", ומאכל אחד שמתאים לשתיהן ויוצאות ממנו הרבה מנות */
async function setUp(page: Page) {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  for (const [meal, name, slots] of [
    ['lunch', 'צהריים', 4],
    ['dinner', 'ערב', 3],
  ] as const) {
    const card = page.locator(`.template-meal[data-meal="${meal}"]`)
    for (let n: number = slots; n > 1; n--) {
      await card.getByRole('button', { name: `הסרת משבצת ${n} מ${name}` }).click()
    }
    const slot = card.getByRole('group', { name: 'משבצת 1' })
    await slot.getByText('חלבון', { exact: true }).click()
    await slot.getByText('אחר', { exact: true }).click()
  }
  const templates = page.locator('section.templates')
  await templates.getByRole('button', { name: 'שמירה' }).click()
  await expect(templates.getByText('נשמר')).toBeVisible()

  await goTo(page, '#/foods')
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('שם').fill(DISH)
  await editor.getByRole('group', { name: 'קטגוריות' }).getByText('אחר', { exact: true }).click()
  const meals = editor.getByRole('group', { name: 'מתאים לארוחות' })
  await meals.getByText('צהריים', { exact: true }).click()
  await meals.getByText('ערב', { exact: true }).click()
  await editor.getByLabel('כמה מנות יוצאות מהכנה אחת').fill('50')
  await editor.getByRole('button', { name: 'שמירה' }).click()
  await expect(editor).toBeHidden()

  // השבוע הבא: כל שבעת הימים ריקים
  await goTo(page, '#/')
  await page.getByRole('button', { name: 'השבוע הבא' }).click()
}

test(
  'a weekly recommendation serves a dish once a day, also as leftovers',
  { tag: '@v2.26.0' },
  async ({ page }) => {
    await setUp(page)
    await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'להמלצה' }).click()
    const days = dialog.locator('.plan-preview > li')
    await expect(days).toHaveCount(7)
    for (let i = 0; i < 7; i++) {
      await expect(days.nth(i).locator('dd', { hasText: DISH })).toHaveCount(1)
    }
    // רוב הימים הם שאריות, ולכן גם הן נבדקו
    await expect(dialog.locator('dd', { hasText: `${DISH} (שאריות)` })).not.toHaveCount(0)
    await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.locator('.day .meal-row', { hasText: DISH })).toHaveCount(7)
  },
)

test(
  'a dish of another meal that day is not suggested, but can be added by hand',
  { tag: '@v2.26.0' },
  async ({ page }) => {
    await setUp(page)
    const dialog = page.getByRole('dialog')
    const meal = (day: number, name: string) =>
      page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: name })
    const search = dialog.getByLabel('חיפוש במאגר או שם חופשי')
    const found = dialog.locator('.suggestions button', { hasText: DISH }).first()

    // שמים אותו בערב, וההמלצה לצהריים של אותו יום לא בוחרת בו
    await meal(2, 'ערב').click()
    await search.fill(DISH)
    await expect(found).not.toContainText('באותו יום')
    await found.click()
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(meal(2, 'ערב')).toContainText(DISH)

    await meal(2, 'צהריים').click()
    await expect(dialog.locator('.suggestions button').first()).toBeVisible()
    await expect(dialog.locator('.suggestions button', { hasText: DISH })).toHaveCount(0)
    await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
    await expect(dialog.getByText('אין במאגר מאכלים שמתאימים לתבנית')).toBeVisible()
    await expect(dialog.locator('.meal-items .meal-item-name')).toHaveCount(0)

    // ידנית אפשר, עם הערה
    await search.fill(DISH)
    await expect(found).toContainText('כבר בארוחה אחרת באותו יום')
    await found.click()
    await expect(dialog.locator('.limit-tag')).toHaveText('כבר בארוחה אחרת באותו יום')
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.locator('.day .meal-row', { hasText: DISH })).toHaveCount(2)
  },
)

test(
  'a dish is not cooked on consecutive days, also across weeks',
  { tag: '@v2.27.0' },
  async ({ page }) => {
    // תבשיל בדיקה ועוד מאכל, בלי שאריות. שניהם רק לערב
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const dinner = page.locator('.template-meal[data-meal="dinner"]')
    await dinner.getByRole('button', { name: 'הסרת משבצת 3 מערב' }).click()
    await dinner.getByRole('button', { name: 'הסרת משבצת 2 מערב' }).click()
    const slot = dinner.getByRole('group', { name: 'משבצת 1' })
    await slot.getByText('חלבון', { exact: true }).click()
    await slot.getByText('אחר', { exact: true }).click()
    const templates = page.locator('section.templates')
    await templates.getByRole('button', { name: 'שמירה' }).click()
    await expect(templates.getByText('נשמר')).toBeVisible()

    const dialog = page.getByRole('dialog')
    await goTo(page, '#/foods')
    for (const name of [DISH, 'מאפה בדיקה']) {
      await page.getByRole('button', { name: 'הוספת מאכל' }).click()
      await dialog.getByLabel('שם').fill(name)
      const categories = dialog.getByRole('group', { name: 'קטגוריות' })
      await categories.getByText('אחר', { exact: true }).click()
      const meals = dialog.getByRole('group', { name: 'מתאים לארוחות' })
      await meals.getByText('ערב', { exact: true }).click()
      await dialog.getByRole('button', { name: 'שמירה' }).click()
      await expect(dialog).toBeHidden()
    }

    // ביום האחרון של השבוע הבא, ואז המלצה לשבוע שאחריו
    await goTo(page, '#/')
    await page.getByRole('button', { name: 'השבוע הבא' }).click()
    const dinnerOf = (day: number) =>
      page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: 'ערב' })
    await dinnerOf(6).click()
    await dialog.getByLabel('חיפוש במאגר או שם חופשי').fill(DISH)
    await dialog.locator('.suggestions button', { hasText: DISH }).first().click()
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(dinnerOf(6)).toContainText(DISH)

    await page.getByRole('button', { name: 'השבוע הבא' }).click()
    await expect(dinnerOf(6)).toContainText('הוספה')
    await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
    await dialog.getByRole('button', { name: 'להמלצה' }).click()
    const days = dialog.locator('.plan-preview > li')
    for (let roll = 0; roll < 3; roll++) {
      for (let i = 0; i < 7; i++) {
        await expect(days.nth(i)).toContainText(i % 2 ? DISH : 'מאפה בדיקה')
      }
      await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
    }
  },
)
