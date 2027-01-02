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
  dayMenuItem,
  chooseTheme,
  ALL_MEALS,
  chooseShownMeals,
} from './helpers'
import { manifest } from '../../src/config/manifest'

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
    await (await dayMenuItem(page.locator('.day.today'), 'המלצה ליום')).click()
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

test(
  'snack labels fit inside their pill on the Night today card',
  { tag: '@v2.6.0' },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    await page.getByRole('radio', { name: 'לילה' }).check()
    const board = page.locator('.settings-card', {
      has: page.getByRole('heading', { name: 'הגדרות הלוח' }),
    })
    await chooseShownMeals(board, ALL_MEALS)
    await board.getByRole('button', { name: 'שמירה' }).click()
    await expect(board.getByText('נשמר')).toBeVisible()
    await goTo(page, '#/')
    for (const meal of ['morningSnack', 'afternoonSnack']) {
      const pill = page.locator(`.day.today li[data-meal="${meal}"] .meal-type`)
      await expect(pill).toBeVisible()
      // השם המלא נשאר לקוראי מסך ולחיפוש
      await expect(pill).toContainText('ביניים של')
      const fits = await pill.evaluate(
        (el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1,
      )
      expect(fits).toBe(true)
    }
    await page
      .locator('.day.today')
      .screenshot({ path: 'test-results/night-snacks.png', animations: 'disabled' })
  },
)

test(
  'a dialog stays open when the mouse is pressed inside and released outside',
  { tag: '@v2.6.0' },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('')
    await page.locator('.app-footer').getByRole('button', { name: 'מדריך' }).click()
    const dialog = page.getByRole('dialog', { name: 'מדריך קצר' })
    await expect(dialog).toBeVisible()
    const heading = (await dialog.getByRole('heading', { name: 'מדריך קצר' }).boundingBox())!
    // לחיצה בפנים ושחרור בחוץ, כמו בבחירת טקסט
    await page.mouse.move(heading.x + heading.width / 2, heading.y + heading.height / 2)
    await page.mouse.down()
    await page.mouse.move(8, 8, { steps: 5 })
    await page.mouse.up()
    await expect(dialog).toBeVisible()
    // לחיצה ושחרור על הרקע סוגרים
    await page.mouse.click(8, 8)
    await expect(dialog).toBeHidden()
  },
)

test(
  '"little time" keeps the meals already planned for that day',
  { tag: '@v2.6.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await planToday(page, 'ערב', ['חזה עוף'])
    const today = page.locator('.day.today')
    await (await dayMenuItem(today, 'מעט זמן')).click()
    await expect(today.locator('.quick-badge')).toBeVisible()
    await page.reload()
    await expect(todayMeal(page, 'ערב')).toContainText('חזה עוף')
    // וגם ביטול הסימון לא נוגע בארוחות
    await (await dayMenuItem(page.locator('.day.today'), 'מעט זמן')).click()
    await expect(page.locator('.day.today .quick-badge')).toHaveCount(0)
    await page.reload()
    await expect(todayMeal(page, 'ערב')).toContainText('חזה עוף')
  },
)

test('servings of the same kind add up toward the diners', { tag: '@v2.6.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await todayMeal(page, 'ערב').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('סועדים').fill('3')
  for (const food of ['שניצל', 'טונה']) {
    await dialog.locator('.combobox input').fill(food)
    await dialog.locator('.suggestions button', { hasText: food }).first().click()
  }
  const item = (food: string) => dialog.locator('.meal-items li').filter({ hasText: food })
  await item('שניצל').getByLabel('מנות').fill('1')
  await item('טונה').getByLabel('מנות').fill('2')
  // מנה אחת ועוד שתיים הן שלוש מנות חלבון לשלושה סועדים
  await expect(dialog.locator('.servings-note', { hasText: /חסר/ })).toHaveCount(0)
  // מנה אחת בלבד: המחסור מוצג פעם אחת, בפריט האחרון מהסוג
  await item('טונה').getByLabel('מנות').fill('1')
  await expect(dialog.locator('.servings-note', { hasText: /חסר/ })).toHaveCount(1)
  await expect(item('טונה')).toContainText('חסרה מנה אחת')
})

test(
  'the servings box stays in place when its hint appears or changes',
  { tag: '@v2.6.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('.combobox input').fill('פסטה')
    await dialog.locator('.suggestions button', { hasText: 'פסטה' }).first().click()
    const input = dialog.locator('.meal-items li').first().getByLabel('מנות')
    const at = async () => (await input.boundingBox())!.x
    const start = await at()
    for (const n of ['3', '4', '12', '1']) {
      await input.fill(n)
      await expect(dialog.locator('.servings-note').first()).toBeVisible()
      expect(Math.abs((await at()) - start)).toBeLessThan(1)
    }
  },
)

test(
  'the cook sticker does not cover dish names in a narrow day',
  { tag: '@v2.6.0' },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const guests = page.locator('.settings-card.guest-cooks')
    await guests.getByLabel('שם המבשל').fill('גיא הראל-עילם הגדול')
    await guests.getByRole('button', { name: 'הוספה' }).click()
    await page.getByRole('radio', { name: 'לילה' }).check()
    await goTo(page, '#/')
    // יום שאינו היום: עמודה צרה
    const day = page.locator('.days > .day:not(.today)').first()
    await day.locator('li[data-meal="dinner"] .meal-row').click()
    const dialog = page.getByRole('dialog')
    for (const food of ['פסטה', 'חזה עוף', 'אורז']) {
      await dialog.locator('.combobox input').fill(food)
      await dialog.locator('.suggestions button', { hasText: food }).first().click()
    }
    await dialog
      .getByRole('combobox', { name: 'מי מבשל' })
      .selectOption({ label: 'גיא הראל-עילם הגדול' })
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    const row = day.locator('li[data-meal="dinner"] .meal-row')
    const tag = (await row.locator('.cook-tag').boundingBox())!
    const content = (await row.locator('.meal-content').boundingBox())!
    const overlap =
      tag.x < content.x + content.width &&
      content.x < tag.x + tag.width &&
      tag.y < content.y + content.height &&
      content.y < tag.y + tag.height
    expect(overlap).toBe(false)
    // השמות לא נדחסים למילה בשורה
    expect(content.width).toBeGreaterThan(60)
  },
)

test(
  'the light and dark choice is split into equal parts',
  { tag: '@v2.7.1' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const toggle = page.locator('.settings-card.appearance .theme-toggle')
    const box = (await toggle.boundingBox())!
    const widths = await toggle
      .getByRole('radio')
      .evaluateAll((buttons) => buttons.map((b) => b.getBoundingClientRect().width))
    expect(widths).toHaveLength(3)
    // בלי רווח ריק בסוף, וכל החלקים באותו רוחב
    expect(Math.abs(widths.reduce((a, b) => a + b, 0) - box.width)).toBeLessThan(4)
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(3)
  },
)

for (const style of ['פופ', 'לילה', 'פסטל'] as const) {
  test(
    `the week arrows stay in place when the actions wrap (${style})`,
    { tag: '@v2.7.1' },
    async ({ page }) => {
      await page.setViewportSize({ width: 1400, height: 900 })
      await signInToWeek(page, GUY.email, GUY.name)
      // השבוע הזה עם ארוחה: יש גם "ליומן" ו"ניקוי השבוע"
      await planToday(page, 'ערב', ['פסטה'])
      await goTo(page, '#/settings')
      await page.getByRole('radio', { name: style }).check()
      await goTo(page, '#/')
      await expect(page.getByRole('button', { name: 'ניקוי השבוע' })).toBeVisible()
      const arrows = async () => ({
        previous: await page.getByRole('button', { name: 'השבוע הקודם' }).boundingBox(),
        next: await page.getByRole('button', { name: 'השבוע הבא' }).boundingBox(),
      })
      const busy = await arrows()
      // השבוע הבא ריק: פחות כפתורים
      await page.getByRole('button', { name: 'השבוע הבא' }).click()
      await expect(page.getByRole('button', { name: 'ניקוי השבוע' })).toHaveCount(0)
      const quiet = await arrows()
      for (const key of ['previous', 'next'] as const) {
        expect(Math.abs(quiet[key]!.x - busy[key]!.x)).toBeLessThan(2)
        expect(Math.abs(quiet[key]!.y - busy[key]!.y)).toBeLessThan(2)
      }
    },
  )
}

test(
  'a full week of cooks in every meal can be saved',
  { tag: ['@bug', '@v2.8.2'] },
  async ({ page, browser }) => {
    // אחרי שהכללים נפרסו ב-2.8.1, טבלה מלאה של מבשלים עברה את מגבלת 1,000 הביטויים
    // של כללי האבטחה, והשמירה נכשלה
    await signInToWeek(page, GUY.email, GUY.name)
    await allowUser(DANA.email)
    const link = await invite(page, DANA.email, 'צופה')
    const dana = await (await browser.newContext()).newPage()
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await dana.getByRole('button', { name: 'הצטרפות', exact: true }).click()
    await expect(dana.locator('.days')).toBeVisible()
    await dana.context().close()

    await goTo(page, '#/settings')
    const grid = page.getByRole('group', { name: 'מי מבשל בכל ארוחה' })
    const cells = grid.getByRole('combobox')
    await expect(cells).toHaveCount(21)
    for (let i = 0; i < 21; i++) {
      await cells.nth(i).selectOption({ label: i % 2 ? 'Dana' : 'Guy' })
    }
    await page.getByRole('button', { name: 'שמירה' }).first().click()
    await expect(page.getByText('נשמר')).toBeVisible()
    await expect(page.getByText('השמירה נכשלה. נסו שוב.')).toHaveCount(0)
  },
)

test(
  'bug: printing in the dark theme leaves black margins around the page',
  { tag: ['@bug', '@v2.9.1'] },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await chooseTheme(page, 'כהה')
    await goTo(page, '#/')
    await expect(page.locator('.days')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // השוליים של הדף בהדפסה מקבלים את צבע הבסיס של color-scheme, גם כשהרקע לבן
    await page.emulateMedia({ media: 'print' })
    await expect(page.getByTestId('print-sheet')).toBeVisible()
    const root = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement)
      return { scheme: style.colorScheme, background: style.backgroundColor }
    })
    expect(root.scheme).toBe('light')
    expect(root.background).toBe('rgb(255, 255, 255)')
  },
)

test(
  'bug: a recommendation puts leftovers on the day the dish is cooked',
  { tag: ['@bug', '@v2.12.1'] },
  async ({ page }) => {
    // עד 2.12.0 ההמלצה לערב לקחה את השאריות של מה שבושל בצהריים של אותו יום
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

    const meal = (name: string) =>
      page.locator('.day').first().locator('.meal-row').filter({ hasText: name })
    await meal('צהריים').click()
    await dialog.locator('.combobox input').fill('חזה עוף')
    await dialog.locator('.suggestions button', { hasText: 'חזה עוף' }).first().click()
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()

    await meal('ערב').click()
    // ידנית עדיין אפשר לבחור בשאריות של הצהריים
    await expect(dialog.locator('.leftovers button', { hasText: 'חזה עוף' })).toBeVisible()
    await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
    for (let i = 0; i < 4; i++) {
      await expect(dialog.locator('.meal-items li')).not.toHaveCount(0)
      await expect(dialog.locator('.meal-items .tag', { hasText: 'שאריות' })).toHaveCount(0)
      await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
    }
  },
)

test(
  'bug: a server failure after a correct email code does not use up the code',
  {
    tag: ['@bug', '@v2.17.1'],
  },
  async ({ page }) => {
    // השרת מחק את הקוד לפני שיצר את הכניסה. כשהיצירה נכשלה הקוד אבד,
    // והאפליקציה הציגה "אין חיבור לרשת" ואחר כך "אין קוד פעיל"
    const email = 'noa@outlook.com'
    const doc = `http://127.0.0.1:8080/v1/projects/demo-weekly-meal-planner/databases/(default)/documents/signinCodes/${encodeURIComponent(email)}`
    const admin = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }
    const failToken = async (on: boolean) => {
      const r = await fetch(`${doc}?updateMask.fieldPaths=debugFailToken`, {
        method: 'PATCH',
        headers: admin,
        body: JSON.stringify({ fields: on ? { debugFailToken: { booleanValue: true } } : {} }),
      })
      expect(r.ok).toBe(true)
    }
    await allowUser(email)
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
    await page.goto('')
    await page.getByRole('button', { name: 'כניסה עם קוד במייל' }).click()
    await page.getByLabel('כתובת המייל שלך').fill(email)
    await page.getByRole('button', { name: 'שליחת קוד' }).click()
    await expect(page.getByRole('status')).toBeVisible()
    const fields = (
      (await (await fetch(doc, { headers: admin })).json()) as {
        fields: { debugCode: { stringValue: string } }
      }
    ).fields
    const code = fields.debugCode.stringValue

    await failToken(true)
    await page.getByLabel('הקוד מהמייל').fill(code)
    await page.getByRole('button', { name: 'כניסה', exact: true }).click()
    await expect(page.getByRole('alert')).toHaveText(
      'משהו השתבש בשרת. הקוד עדיין בתוקף, נסו שוב בעוד רגע.',
    )

    await failToken(false)
    await page.getByRole('button', { name: 'כניסה', exact: true }).click()
    await expect(page.locator('.days')).toBeVisible()
  },
)

test(
  'bug: a food of several types fills the meal slot of each of its types',
  { tag: ['@bug', '@v2.17.2'] },
  async ({ page }) => {
    // פשטידה של חלבון ופחמימה תפסה רק את משבצת החלבון: "פחמימה" נשארה מסומנת כחסרה,
    // וההמלצה הוסיפה לה גם פחמימה
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/foods')
    await page.getByRole('button', { name: 'הוספת מאכל' }).click()
    const editor = page.getByRole('dialog')
    await editor.getByLabel('שם').fill('פשטידת תרד')
    const categories = editor.getByRole('group', { name: 'קטגוריות' })
    await categories.getByText('חלבון', { exact: true }).click()
    await categories.getByText('פחמימה', { exact: true }).click()
    await editor
      .getByRole('group', { name: 'מתאים לארוחות' })
      .getByText('ערב', { exact: true })
      .click()
    await editor.getByRole('button', { name: 'שמירה' }).click()
    await expect(editor).toBeHidden()
    await goTo(page, '#/')

    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('חיפוש במאגר או שם חופשי').fill('פשטידת תרד')
    await dialog.locator('.suggestions button', { hasText: 'פשטידת תרד' }).first().click()
    const chips = dialog.getByRole('group', { name: 'סוג המאכל' })
    await expect(chips.getByRole('button', { name: /ירק.*חסר/ })).toBeVisible()
    await expect(chips.getByRole('button', { name: /חלבון.*חסר/ })).toHaveCount(0)
    await expect(chips.getByRole('button', { name: /פחמימה.*חסר/ })).toHaveCount(0)

    // נעולה, ההמלצה משלימה רק ירק
    await dialog.getByRole('button', { name: 'נעילת פשטידת תרד' }).click()
    for (let i = 0; i < 3; i++) {
      await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
      await expect(dialog.locator('.meal-items .meal-item-name')).toHaveCount(2)
    }
  },
)

// באג: מאכל שנוצר הרגע עדיין בלי createdAt מהשרת, והשמירה של עריכה שלו נדחתה בכללים
test(
  'a dish edited before the server confirmed it can be saved',
  { tag: '@v2.23.0' },
  async ({ page, context }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/foods')
    const row = (name: string) =>
      page.locator('.food-list li', { has: page.locator('.food-name', { hasText: name }) })
    const editor = page.getByRole('dialog')
    await row('אורז').first().getByRole('button', { name: /עריכ/ }).click()

    // בלי רשת, כדי שהשרת בוודאות עוד לא אישר את המאכל כשפותחים אותו לעריכה
    await context.setOffline(true)
    await editor.getByLabel('הוספת שדרוג למנה').fill('בצל מטוגן')
    await editor.getByRole('button', { name: '+ ירק' }).click()
    await editor.getByRole('button', { name: 'ביטול' }).click()
    await row('בצל מטוגן').getByRole('button', { name: /עריכ/ }).click()
    await editor.getByLabel('עד כמה פעמים בשבוע').fill('2')
    await context.setOffline(false)
    await editor.getByRole('button', { name: 'שמירה' }).click()
    await expect(editor).toBeHidden({ timeout: 30_000 })
    await expect(row('בצל מטוגן')).toContainText('עד 2 פעמים בשבוע')
  },
)

// באג: בלי id בשם פשוט, מסך הנעילה באייפון פתח את האפליקציה הזו במקום את זו שמנגנת
// (WebKit bug 267810). id עם לוכסן לא עוזר
test('the home screen app has its own plain id', { tag: ['@v2.27.2', '@bug'] }, () => {
  expect(manifest.id).toMatch(/^[a-z-]+$/)
})

// באג: שאריות למנה אחת נכנסו בהגרלה כחלבון של כל הארוחה, והמנות שחסרו לא הושלמו
test(
  'a redraw completes leftovers that are not enough for everyone',
  { tag: ['@v2.27.3', '@bug'] },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const dinner = (day: number) =>
      page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: 'ערב' })
    const dialog = page.getByRole('dialog')

    // 2 סועדים ו-3 מנות: נשארת מנה אחת למחר
    await dinner(0).click()
    await dialog.locator('.combobox input').fill('חזה עוף')
    await dialog.locator('.suggestions button', { hasText: 'חזה עוף' }).first().click()
    await dialog.locator('.meal-items input[type="number"]').first().fill('3')
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()

    await dinner(1).click()
    await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
    const servings = dialog.locator('.meal-items input[type="number"]')
    // שאריות, השלמה, פחמימה וירק
    for (let i = 0; i < 5; i++) {
      await expect(servings).toHaveCount(4)
      await expect(dialog.locator('.meal-items li').first()).toContainText('חזה עוף')
      await expect(servings.nth(0)).toHaveValue('1')
      await expect(servings.nth(1)).toHaveValue('1')
      await expect(dialog.locator('.meal-items')).not.toContainText('חסרה מנה')
      // בשני הסיבובים האחרונים השאריות נעולות
      if (i === 2) await dialog.getByRole('button', { name: 'נעילת חזה עוף' }).click()
      await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
    }
  },
)
