import { expect, test, type Page } from '@playwright/test'
import { GUY, goTo, planToday, resetEmulators, serverField, signInToWeek, uidOf } from './helpers'

// v1.5.0: פריסה משלו לכל סגנון (DESIGN §7.3)

test.beforeEach(resetEmulators)

const html = (page: Page) => page.locator('html')

async function chooseStyle(page: Page, name: string) {
  await goTo(page, '#/settings')
  await page.getByRole('radio', { name }).check()
  await goTo(page, '#/')
  await expect(page.locator('.week-header')).toBeVisible()
  await expect(page.locator('.days')).toBeAttached()
}

test(
  'pop on a phone shows one day at a time, with a strip of days',
  { tag: '@v1.5.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    // קלאסי: כל הימים, בלי פס ימים
    await expect(page.locator('.day')).toHaveCount(7)
    await expect(page.locator('.day').nth(3)).toBeVisible()
    await expect(page.getByRole('group', { name: 'ימי השבוע' })).toBeHidden()

    await planToday(page, 'ערב', ['שקשוקה'])
    await chooseStyle(page, 'פופ')
    await expect(html(page)).toHaveAttribute('data-layout', 'pop')
    const strip = page.getByRole('group', { name: 'ימי השבוע' })
    await expect(strip).toBeVisible()
    await expect(strip.getByRole('button')).toHaveCount(7)

    // מתחיל מהיום, ורק הוא מוצג
    await expect(page.locator('.day:visible')).toHaveCount(1)
    await expect(page.locator('.day.today')).toBeVisible()
    await expect(strip.locator('[aria-pressed="true"]')).toHaveClass(/today/)
    await expect(strip.locator('.day-chip.today')).toHaveClass(/has-meals/)

    // מעבר ליום אחר
    const other = strip.locator('.day-chip:not(.today)').first()
    const label = (await other.locator('.visually-hidden').textContent())!
    await other.click()
    await expect(other).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.day.today')).toBeHidden()
    await expect(page.locator('.day:visible h3')).toContainText(
      label.split(',')[0].replace('יום ', ''),
    )

    // סיכום השבוע וצבע לכל ארוחה
    await expect(page.locator('.week-progress')).toContainText('1 מתוך 21 ארוחות מתוכננות')

    // כפתור המלצה רחב בתחתית, במקום הכפתור שבסרגל
    await expect(page.locator('.toolbar').getByRole('button', { name: 'המלצה לשבוע' })).toBeHidden()
    await page.locator('.week-fab').click()
    await expect(page.getByRole('dialog')).toBeVisible()
  },
)

test(
  'night and pastel on a phone have a bottom bar and a round recommend button',
  { tag: '@v1.5.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await expect(page.getByRole('navigation', { name: 'ניווט' })).toHaveCount(0)

    await chooseStyle(page, 'לילה')
    const bar = page.getByRole('navigation', { name: 'ניווט' })
    await expect(bar).toBeVisible()
    await expect(bar.getByRole('link', { name: 'תפריט' })).toHaveAttribute('aria-current', 'page')
    await bar.getByRole('link', { name: 'מאגר' }).click()
    await expect(page.getByText('62 מאכלים')).toBeVisible()
    await expect(bar.getByRole('link', { name: 'מאגר' })).toHaveAttribute('aria-current', 'page')
    await bar.getByRole('link', { name: 'תפריט' }).click()

    const fab = page.getByRole('button', { name: 'המלצה לשבוע' })
    await expect(fab).toBeVisible()
    const box = (await fab.boundingBox())!
    expect(Math.abs(box.width - box.height)).toBeLessThan(2)
    await fab.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')

    // פסטל: גם סרגל תחתון, עם תוויות
    await chooseStyle(page, 'פסטל')
    await expect(bar.getByText('הגדרות')).toBeVisible()
    await expect(page.locator('.week-progress')).toBeVisible()
  },
)

test(
  'on a computer, pop shows seven columns, night a bento with today big, and pastel a table of meals',
  { tag: ['@v1.5.0', '@v1.5.1'] },
  async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await signInToWeek(page, GUY.email, GUY.name)
    await planToday(page, 'ערב', ['שקשוקה'])

    // פופ: שבעה טורים באותה שורה, ופס מחולק לפי ארוחות
    await chooseStyle(page, 'פופ')
    const tops = await page
      .locator('.day')
      .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)))
    expect(new Set(tops).size).toBe(1)
    await expect(page.locator('.week-segments > span')).toHaveCount(21)
    await expect(page.locator('.week-segments > span.filled')).toHaveCount(1)
    await expect(page.locator('.day.today li[data-meal="dinner"]')).toHaveAttribute(
      'data-filled',
      'true',
    )

    // לילה: פס השבוע, והיום גדול בבנטו
    await chooseStyle(page, 'לילה')
    await expect(page.getByRole('group', { name: 'ימי השבוע' })).toBeVisible()
    await expect(page.locator('.day:visible')).toHaveCount(7)
    const today = (await page.locator('.day.today').boundingBox())!
    const other = (await page.locator('.day:not(.today)').first().boundingBox())!
    expect(today.width).toBeGreaterThan(other.width * 1.5)
    expect(today.height).toBeGreaterThan(other.height * 1.5)

    // פסטל: טבלה, פס לכל ארוחה וטור לכל יום, בלי סרגל תחתון
    await chooseStyle(page, 'פסטל')
    await expect(page.locator('.days')).toBeHidden()
    const lanes = page.getByRole('group', { name: 'התפריט השבועי' })
    await expect(lanes.getByRole('region')).toHaveCount(3)
    const dinner = lanes.getByRole('region', { name: 'ערב' })
    await expect(dinner.locator('.lane-cell')).toHaveCount(7)
    await expect(dinner.locator('.lane-cell.today')).toContainText('שקשוקה')
    await expect(page.getByRole('navigation', { name: 'ניווט' })).toHaveCount(0)
    // לחיצה על משבצת ריקה פותחת את עורך הארוחה
    await lanes.getByRole('region', { name: 'בוקר' }).locator('.lane-cell.today').click()
    await expect(page.getByRole('dialog')).toBeVisible()
  },
)

test(
  'the layout of the style can be turned off, and it is saved in the profile',
  { tag: '@v1.5.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await chooseStyle(page, 'פופ')
    await goTo(page, '#/settings')
    const layout = page.getByRole('checkbox', { name: 'פריסה של הסגנון' })
    await expect(layout).toBeChecked()
    await layout.uncheck()
    await expect(html(page)).toHaveAttribute('data-layout', 'classic')
    // הצבעים של פופ נשארים
    await expect(html(page)).toHaveAttribute('data-style', 'pop')
    const uid = await uidOf(GUY.email)
    await expect
      .poll(() => serverField(`users/${uid}`, ['preferences', 'layout']))
      .toEqual({ stringValue: 'standard' })

    await goTo(page, '#/')
    await expect(page.locator('.day:visible')).toHaveCount(7)
    await expect(page.getByRole('group', { name: 'ימי השבוע' })).toBeHidden()
    // נשאר אחרי רענון, עוד לפני שהפרופיל נטען
    await page.reload()
    await expect(html(page)).toHaveAttribute('data-layout', 'classic')
  },
)
