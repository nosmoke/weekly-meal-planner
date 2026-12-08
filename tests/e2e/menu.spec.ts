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
  'on a wide screen, the menu stays open and can be folded',
  { tag: '@v1.0.1' },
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

    await menu.getByRole('link', { name: 'הגדרות' }).click()
    await expect(menu).toBeVisible()

    await toggle.click()
    await expect(menu).toBeHidden()
    // הבחירה נשמרת
    await page.reload()
    await expect(page.locator('.app-title')).toBeVisible()
    await expect(menu).toBeHidden()
    await toggle.click()
    await expect(menu).toBeVisible()
  },
)
