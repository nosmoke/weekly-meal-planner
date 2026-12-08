import { expect, test } from '@playwright/test'
import { GUY, resetEmulators, signInToWeek } from './helpers'

// v1.0.1: תפריט צד מתקפל, וכותרת עם שם האפליקציה והלוח בלבד

test.beforeEach(resetEmulators)

test(
  'on a phone, the menu opens from the three lines button',
  { tag: '@v1.0.1' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await expect(page.locator('.app-title')).toHaveText('מתכנן ארוחות שבועי · הלוח שלי')
    const toggle = page.getByRole('button', { name: 'תפריט', exact: true })
    const menu = page.getByRole('complementary', { name: 'תפריט ראשי' })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(menu).toBeHidden()

    await toggle.click()
    await expect(menu).toBeVisible()
    // מעבר למסך סוגר את התפריט
    await menu.getByRole('link', { name: 'מאגר' }).click()
    await expect(page.getByText('62 מאכלים')).toBeVisible()
    await expect(menu).toBeHidden()

    // Esc ולחיצה על הרקע סוגרים, והפוקוס חוזר לכפתור
    await toggle.click()
    await expect(menu).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(toggle).toBeFocused()
    await toggle.click()
    await page.locator('.side-menu-backdrop').click({ position: { x: 10, y: 300 } })
    await expect(menu).toBeHidden()
  },
)

test(
  'on a computer, the menu folds into a row of icons and back',
  { tag: ['@v1.0.1', '@v1.1.0'] },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await signInToWeek(page, GUY.email, GUY.name)
    const toggle = page.getByRole('button', { name: 'תפריט', exact: true })
    const menu = page.getByRole('complementary', { name: 'תפריט ראשי' })
    await expect(menu).toBeVisible()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    // התפריט בצד ימין
    const box = (await menu.boundingBox())!
    expect(box.x + box.width).toBeGreaterThan(1200)
    await expect(menu.locator('.nav-label', { hasText: 'מאגר' })).toBeVisible()

    await menu.getByRole('link', { name: 'הגדרות' }).click()
    await expect(menu).toBeVisible()

    // מקופל: פס צר של אייקונים, שעדיין אפשר לנווט בו
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(menu).toBeVisible()
    await expect(menu.locator('.nav-label')).toHaveCount(0)
    expect((await menu.boundingBox())!.width).toBeLessThan(90)
    await menu.getByRole('link', { name: 'מאגר' }).click()
    await expect(page.getByText('62 מאכלים')).toBeVisible()
    await expect(menu).toBeVisible()
    await expect(menu.getByRole('button', { name: 'התנתקות' })).toBeVisible()

    // הבחירה נשמרת
    await page.reload()
    await expect(page.locator('.app-title')).toBeVisible()
    await expect(menu.locator('.nav-label')).toHaveCount(0)
    await toggle.click()
    await expect(menu.locator('.nav-label', { hasText: 'מאגר' })).toBeVisible()
  },
)

test('on a tablet, the menu is docked too', { tag: '@v1.1.0' }, async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await signInToWeek(page, GUY.email, GUY.name)
  const menu = page.getByRole('complementary', { name: 'תפריט ראשי' })
  await expect(menu).toBeVisible()
  await expect(page.locator('.side-menu-backdrop')).toHaveCount(0)
})
