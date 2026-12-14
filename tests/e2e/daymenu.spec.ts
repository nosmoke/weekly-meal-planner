import { expect, test } from '@playwright/test'
import {
  dayMenuItem,
  GUY,
  goTo,
  planToday,
  resetEmulators,
  signInToWeek,
  ALL_MEALS,
  chooseShownMeals,
} from './helpers'

// v2.6.0: תפריט ליום, מראה בהגדרות, התנתקות בסרגל ושם קצר לביניים של אחה״צ

test.beforeEach(resetEmulators)

test('tapping a day opens a menu with its actions', { tag: '@v2.6.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  const today = page.locator('.day.today')
  // אין יותר כפתורים בכותרת היום
  await expect(today.locator('.day-header').getByRole('button', { name: 'מעט זמן' })).toHaveCount(0)
  const trigger = today.locator('.day-menu-trigger')
  await trigger.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  const menu = today.getByRole('menu')
  await expect(menu.getByRole('menuitemcheckbox', { name: 'מעט זמן' })).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: 'המלצה ליום' })).toBeVisible()
  // ביום ריק אין מה להעתיק או לנקות
  await expect(menu.getByRole('menuitem', { name: 'העתקת היום' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()

  await planToday(page, 'ערב', ['חזה עוף'])
  await expect(await dayMenuItem(today, 'העתקת היום')).toBeVisible()
  await expect(await dayMenuItem(today, 'ניקוי היום')).toBeVisible()
  // לחיצה מחוץ לתפריט סוגרת אותו
  await page.locator('.week-title').click()
  await expect(today.getByRole('menu')).toHaveCount(0)
})

test(
  'the Pastel week has the day menu and the "little time" sticker',
  { tag: '@v2.6.0' },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    await page.getByRole('radio', { name: 'פסטל' }).check()
    await goTo(page, '#/')
    const today = page.locator('.lane-day.today')
    await (await dayMenuItem(today, 'מעט זמן')).click()
    await expect(today.locator('.quick-badge')).toBeVisible()
  },
)

test(
  'light and dark live in the Appearance card, not in the side rail',
  { tag: '@v2.6.0' },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await signInToWeek(page, GUY.email, GUY.name)
    const menu = page.locator('.side-menu')
    await expect(menu.getByRole('radiogroup')).toHaveCount(0)
    // מקפלים לסרגל צר
    await page.locator('.app-header').getByRole('button', { name: 'תפריט', exact: true }).click()
    await expect(menu).toHaveClass(/rail/)
    // התנתקות בסרגל: סמל בגודל של שאר הסמלים
    const signOut = menu.getByRole('button', { name: 'התנתקות' })
    const icon = (await signOut.locator('svg').boundingBox())!
    const navIcon = (await menu.locator('.app-nav-links svg').first().boundingBox())!
    expect(Math.round(icon.width)).toBe(Math.round(navIcon.width))

    await goTo(page, '#/settings')
    const card = page.locator('.settings-card.appearance')
    await expect(card.getByRole('heading', { name: 'מראה' })).toBeVisible()
    await card.getByRole('radio', { name: 'כהה' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await card.getByRole('radio', { name: 'בהיר' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(card.locator('.appearance-preview')).toBeVisible()
  },
)

test('the afternoon snack has a short name', { tag: '@v2.6.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  const board = page.locator('.settings-card', {
    has: page.getByRole('heading', { name: 'הגדרות הלוח' }),
  })
  await chooseShownMeals(board, ALL_MEALS)
  await board.getByRole('button', { name: 'שמירה' }).click()
  await expect(board.getByText('נשמר')).toBeVisible()
  await goTo(page, '#/')
  await expect(page.locator('.day.today')).toContainText('ביניים של אחה״צ')
  await expect(page.locator('.day.today')).not.toContainText('אחר הצהריים')
})
