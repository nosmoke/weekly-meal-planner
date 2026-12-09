import { expect, test } from '@playwright/test'
import {
  allowUser,
  DANA,
  goTo,
  GUY,
  invite,
  planToday,
  resetEmulators,
  signIn,
  signInToWeek,
  todayMeal,
} from './helpers'

/**
 * בדיקות לבאגים שתוקנו. כל באג שמתוקן מקבל כאן בדיקה שנכשלת בלי התיקון,
 * עם הגרסה שבה תוקן. כך הוא לא יחזור (DESIGN §12).
 */

test.beforeEach(resetEmulators)

test(
  'bug: renaming a food updates meals that already include it',
  {
    tag: ['@bug', '@v0.4.1'],
  },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await planToday(page, 'ערב', ['חזה עוף'])
    await expect(todayMeal(page, 'ערב')).toContainText('חזה עוף')

    await goTo(page, '#/foods')
    await page.getByLabel('חיפוש מאכל').fill('חזה עוף')
    await page.locator('.food-list li').first().getByRole('button', { name: 'עריכה' }).click()
    await page.getByRole('dialog').getByLabel('שם').fill('חזה עוף בגריל')
    await page.getByRole('dialog').getByRole('button', { name: 'שמירה' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()

    await goTo(page, '#/')
    await expect(todayMeal(page, 'ערב')).toContainText('חזה עוף בגריל')
    await todayMeal(page, 'ערב').click()
    await expect(page.getByRole('dialog').locator('.meal-items')).toContainText('חזה עוף בגריל')
  },
)

test(
  'bug: a join link opens after leaving my only planner',
  {
    tag: ['@bug', '@v0.5.0'],
  },
  async ({ page, browser }) => {
    // נמצא בפיתוח של 0.5.0: משתמש בלי אף לוח קיבל מסך ריק בקישור הצטרפות
    await signInToWeek(page, GUY.email, GUY.name)
    await allowUser(DANA.email)
    const link = await invite(page, DANA.email)
    const card = page.locator('section.sharing')

    const dana = await (await browser.newContext()).newPage()
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await dana.getByRole('button', { name: 'הצטרפות', exact: true }).click()
    await expect(dana.locator('.days')).toBeVisible()
    await goTo(dana, '#/settings')
    const me = dana.locator('section.sharing li', { hasText: '(אני)' })
    await me.getByRole('button', { name: 'עזיבת הלוח' }).click()
    await me.getByRole('button', { name: 'כן, לעזוב' }).click()
    await expect(card.locator('li', { hasText: 'Dana' })).toHaveCount(0)

    await invite(page, DANA.email)
    await dana.goto(link)
    await expect(dana.getByRole('button', { name: 'הצטרפות', exact: true })).toBeVisible()
  },
)

test(
  'bug: the invite form fits on a phone screen',
  { tag: ['@bug', '@v0.5.0'] },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const card = await page.locator('section.sharing').boundingBox()
    const role = await page
      .locator('section.sharing')
      .getByLabel('תפקיד', { exact: true })
      .boundingBox()
    expect(role!.x).toBeGreaterThanOrEqual(card!.x)
    expect(role!.x + role!.width).toBeLessThanOrEqual(card!.x + card!.width)
  },
)

test(
  'bug: saving a day recommendation does not blank the app',
  {
    tag: ['@bug', '@v0.6.0'],
  },
  async ({ page }) => {
    // נמצא בפיתוח של 0.6.0: אחרי השמירה הימים התעדכנו, רשימת היעדים התרוקנה והמסך קרס
    await signInToWeek(page, GUY.email, GUY.name)
    await page.locator('.day.today').getByRole('button', { name: 'המלצה ליום' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'להמלצה' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'שמירת ההמלצה' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page.locator('.days')).toBeVisible()
    await expect(todayMeal(page, 'ערב')).not.toContainText('הוספה')
  },
)

test(
  'bug: a long dialog has a single scrollbar, in its body only',
  { tag: ['@bug', '@v0.7.1'] },
  async ({ page }) => {
    // המסגרת של החלונית הוסיפה 2px מעבר לגובה המרבי, ולכן גם החלונית עצמה נגללה
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
    await page.goto('')
    const footer = page.locator('.app-footer')
    for (const open of [
      () => footer.getByRole('link', { name: 'מדיניות פרטיות' }).click(),
      () => footer.getByRole('button', { name: /גרסה/ }).click(),
    ]) {
      await open()
      const dialog = page.locator('dialog[open]')
      await expect(dialog).toBeVisible()
      const sizes = await dialog.evaluate((d) => {
        const body = d.querySelector('.modal-body')!
        return {
          dialog: d.scrollHeight - d.clientHeight,
          body: body.scrollHeight - body.clientHeight,
        }
      })
      expect(sizes.dialog).toBe(0)
      expect(sizes.body).toBeGreaterThan(0)
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
    }
  },
)

test(
  'opening a dialog focuses its main field, and closing it returns focus',
  { tag: ['@bug', '@v1.0.0'] },
  async ({ page }) => {
    // showModal העביר את הפוקוס לכפתור הסגירה ולא לשדה החיפוש, ובסגירה הפוקוס אבד
    await signInToWeek(page, GUY.email, GUY.name)
    const row = todayMeal(page, 'צהריים')
    await row.click()
    await expect(page.getByRole('dialog').getByLabel('חיפוש במאגר או שם חופשי')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(row).toBeFocused()
  },
)

test(
  'leftovers are offered only for meals the food fits',
  { tag: ['@bug', '@v1.1.1'] },
  async ({ page }) => {
    // שאריות של מאכל לצהריים ולערב הוצעו גם לארוחת בוקר
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/foods')
    await page.getByLabel('חיפוש מאכל').fill('חזה עוף')
    await page
      .locator('.food-list li')
      .filter({ has: page.locator('.food-name', { hasText: 'חזה עוף' }) })
      .first()
      .getByRole('button', { name: 'עריכה' })
      .click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('כמה מנות יוצאות מהכנה אחת').fill('6')
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await goTo(page, '#/')

    const meal = (day: number, name: string) =>
      page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: name })
    await meal(0, 'ערב').click()
    await dialog.locator('.combobox input').fill('חזה עוף')
    await dialog.locator('.suggestions button', { hasText: 'חזה עוף' }).first().click()
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()

    await meal(1, 'בוקר').click()
    await expect(dialog.getByRole('heading')).toBeVisible()
    await expect(dialog.locator('.leftovers')).toHaveCount(0)
    await dialog.getByRole('button', { name: 'ביטול' }).click()
    await expect(dialog).toBeHidden()
    await meal(1, 'צהריים').click()
    await expect(dialog.locator('.leftovers button', { hasText: 'חזה עוף' })).toBeVisible()
  },
)

test(
  'on a tablet, pop days are wide enough and meals line up across days',
  { tag: ['@bug', '@v1.5.2'] },
  async ({ page }) => {
    // באייפד לאורך שבעה טורים היו צרים מדי, התאריך גלש מהכותרת, פס ההתקדמות הוצג
    // כשורת עיגולים, והקישורים הנוספים של היום הזיזו את הארוחות שלו מהקו
    await page.setViewportSize({ width: 820, height: 1180 })
    await signInToWeek(page, GUY.email, GUY.name)
    await page.locator('.day').nth(0).locator('.meal-row').filter({ hasText: 'ערב' }).click()
    await page.locator('.combobox input').fill('פסטה')
    await page.locator('.suggestions button', { hasText: 'פסטה' }).first().click()
    await page.getByRole('button', { name: 'שמירה' }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await goTo(page, '#/settings')
    await page.getByRole('radio', { name: 'פופ' }).check()
    await goTo(page, '#/')
    const days = page.locator('.days > .day')
    await expect(days).toHaveCount(7)

    for (const day of await days.all()) {
      const box = (await day.boundingBox())!
      expect(box.width).toBeGreaterThan(150)
      // התאריך לא גולש מהכותרת
      const header = (await day.locator('.day-header').boundingBox())!
      const date = (await day.locator('.day-header h3 .muted').boundingBox())!
      expect(date.x).toBeGreaterThanOrEqual(header.x - 1)
      expect(date.x + date.width).toBeLessThanOrEqual(header.x + header.width + 1)
    }

    // ליום הראשון יש "העתקת היום" ו"ניקוי היום", ולשני לא. הארוחות שלהם באותו גובה
    const first = (n: number) => days.nth(n).locator('.meals > li').first().boundingBox()
    expect(
      Math.abs((await days.nth(0).boundingBox())!.y - (await days.nth(1).boundingBox())!.y),
    ).toBeLessThan(2)
    expect(Math.abs((await first(0))!.y - (await first(1))!.y)).toBeLessThan(2)

    // פס ההתקדמות: משבצות, לא עיגולים צרים
    const segment = (await page.locator('.week-segments > span').first().boundingBox())!
    expect(segment.width).toBeGreaterThan(10)
  },
)

test(
  'the active tab in the Night bottom bar stays inside the bar',
  { tag: '@v2.2.0' },
  async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    await page.getByRole('radio', { name: 'לילה' }).check()
    const bar = page.getByRole('navigation', { name: 'ניווט' })
    const box = (await bar.boundingBox())!
    for (const name of ['תפריט', 'מאגר', 'הלוחות שלי', 'הגדרות']) {
      await bar.getByRole('link', { name }).click()
      const link = bar.getByRole('link', { name })
      await expect(link).toHaveAttribute('aria-current', 'page')
      const tab = (await link.boundingBox())!
      expect(tab.x).toBeGreaterThanOrEqual(box.x)
      expect(tab.x + tab.width).toBeLessThanOrEqual(box.x + box.width)
    }
    // ולא מתחת לכפתור ההמלצה שבמרכז
    await bar.getByRole('link', { name: 'תפריט' }).click()
    const fab = (await page.locator('.week-fab').boundingBox())!
    for (const name of ['מאגר', 'הלוחות שלי']) {
      const tab = (await bar.getByRole('link', { name }).boundingBox())!
      expect(tab.x + tab.width <= fab.x || tab.x >= fab.x + fab.width).toBe(true)
    }
  },
)
