import { expect, test, type Page } from '@playwright/test'
import { GUY, goTo, openMenu, planToday, resetEmulators, signInToWeek, todayMeal } from './helpers'

// v2.1.0: עדכוני עיצוב לפי עיצובי הייחוס, "לפי הסגנון" ואישור התנתקות (DESIGN §7, §7.3)

test.beforeEach(resetEmulators)

const html = (page: Page) => page.locator('html')

async function chooseStyle(page: Page, name: string) {
  await goTo(page, '#/settings')
  await page.getByRole('radio', { name }).check()
  await goTo(page, '#/')
  await expect(page.locator('.days')).toBeAttached()
}

/** ארוחת ערב של היום עם שאריות מהצהריים */
async function planLeftovers(page: Page) {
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
  await planToday(page, 'צהריים', ['חזה עוף'])
  await todayMeal(page, 'ערב').click()
  await dialog.locator('.leftovers button', { hasText: 'חזה עוף' }).click()
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
}

test('"by style" picks light or dark for each style', { tag: '@v2.1.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await openMenu(page)
  await expect(page.getByRole('radio', { name: 'לפי הסגנון' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(page.getByRole('radio', { name: 'לפי המכשיר' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.locator('.side-menu.open')).toHaveCount(0)
  // קלאסי ולילה כהים, פופ ופסטל בהירים
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await chooseStyle(page, 'פופ')
  await expect(html(page)).toHaveAttribute('data-theme', 'light')
  await chooseStyle(page, 'לילה')
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await chooseStyle(page, 'פסטל')
  await expect(html(page)).toHaveAttribute('data-theme', 'light')
  // גם לפני שהפרופיל נטען
  await page.reload()
  await expect(html(page)).toHaveAttribute('data-theme', 'light')

  // בחירה ידנית גוברת על הסגנון
  await openMenu(page)
  await page.getByRole('radio', { name: 'כהה' }).click()
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await page.keyboard.press('Escape')
  await expect(page.locator('.side-menu.open')).toHaveCount(0)
  await chooseStyle(page, 'פופ')
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
})

test('signing out asks first', { tag: '@v2.1.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await openMenu(page)
  await page.getByRole('button', { name: 'התנתקות' }).click()
  const dialog = page.getByRole('dialog', { name: 'התנתקות' })
  await expect(dialog).toContainText('להתנתק מהחשבון?')
  await dialog.getByRole('button', { name: 'ביטול' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('.days')).toBeVisible()

  await openMenu(page)
  await page.getByRole('button', { name: 'התנתקות' }).click()
  await dialog.getByRole('button', { name: 'כן, להתנתק' }).click()
  await expect(page.getByRole('button', { name: 'התחברות עם Google' })).toBeVisible()
})

test('day headers show only the day number in the styles', { tag: '@v2.1.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  const today = page.locator('.day.today')
  // קלאסי: עם החודש
  await expect(today.locator('.day-month')).toBeVisible()

  await chooseStyle(page, 'פופ')
  // החודש רק לקורא מסך
  await expect(today.locator('.day-month')).toHaveCSS('clip-path', 'inset(50%)')
  await expect(today.locator('.day-date')).toBeVisible()
  // הכותרת של היום: רקע שחור וכתב צהוב
  const header = today.locator('.day-header')
  await expect(header).toHaveCSS('background-color', 'rgb(17, 17, 17)')
  await expect(header).toHaveCSS('color', 'rgb(255, 212, 59)')
  // וגם היום שנבחר בפס הימים
  const chip = page.locator('.day-chip[aria-pressed="true"]')
  await expect(chip).toHaveCSS('background-color', 'rgb(17, 17, 17)')

  // לילה: מספר גדול, והיום הכי גדול
  await chooseStyle(page, 'לילה')
  await expect(today.locator('.day-month')).toHaveCSS('clip-path', 'inset(50%)')
  const day = await today.getAttribute('id')
  await expect(today.locator('.day-date')).toContainText(day!.slice(-2))
  const size = await today
    .locator('.day-date')
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  expect(size).toBeGreaterThanOrEqual(40)
})

test('night shows the week label between the arrows', { tag: '@v2.1.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await chooseStyle(page, 'לילה')
  const label = page.locator('.week-relative')
  await expect(label).toHaveText('השבוע')
  const prev = (await page.getByRole('button', { name: 'השבוע הקודם' }).boundingBox())!
  const next = (await page.getByRole('button', { name: 'השבוע הבא' }).boundingBox())!
  const box = (await label.boundingBox())!
  // מימין לשמאל: הקודם מימין, הבא משמאל
  expect(box.x).toBeGreaterThan(next.x)
  expect(box.x + box.width).toBeLessThan(prev.x + prev.width)
  expect(Math.abs(box.y + box.height / 2 - (prev.y + prev.height / 2))).toBeLessThan(4)
  await expect(label).toHaveCSS('border-radius', '999px')
})

test('leftovers get a sticker in each style', { tag: '@v2.1.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await planLeftovers(page)
  const dinner = todayMeal(page, 'ערב')
  // קורא מסך שומע עדיין "(שאריות)"
  await expect(dinner).toContainText('חזה עוף (שאריות)')
  for (const style of ['פופ', 'לילה', 'פסטל']) {
    await chooseStyle(page, style)
    const sticker = dinner.locator('.leftover-sticker')
    await expect(sticker).toBeVisible()
    await expect(sticker).toHaveText(/^\s*\(?שאריות\)?\s*$/)
  }
  // פסטל: רקע ירקרק
  const bg = await dinner
    .locator('.leftover-sticker')
    .evaluate((el) => getComputedStyle(el).backgroundColor)
  const [r, g, b] = bg.match(/\d+/g)!.map(Number)
  expect(g).toBeGreaterThan(r)
  expect(g).toBeGreaterThan(b)
})

test('pastel shows an icon for every meal', { tag: '@v2.1.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await chooseStyle(page, 'קלאסי')
  await expect(page.locator('.day.today .meal-icon').first()).toBeHidden()
  await chooseStyle(page, 'פסטל')
  const rows = page.locator('.day.today .meal-row')
  const count = await rows.count()
  expect(count).toBeGreaterThan(0)
  await expect(page.locator('.day.today .meal-icon svg:visible')).toHaveCount(count)
})
