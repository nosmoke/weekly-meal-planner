import { expect, test } from '@playwright/test'
import { GUY, resetEmulators, signInToWeek } from './helpers'

// v1.0.1: תפריט צד מתקפל, וכותרת עם שם האפליקציה והלוח בלבד

test.beforeEach(resetEmulators)

test(
  'on a phone, the menu opens from the three lines button',
  { tag: '@v1.0.1' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await expect(page.locator('.app-title')).toHaveText('מתכנן ארוחות שבועי · הלוח שלי▾')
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
    // הרוחב מתכווץ באנימציה
    await expect.poll(async () => (await menu.boundingBox())!.width).toBeLessThan(90)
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

test(
  'the menu opens, closes and folds with an animation, unless motion is reduced',
  { tag: '@v1.5.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const toggle = page.getByRole('button', { name: 'תפריט', exact: true })
    const menu = page.getByRole('complementary', { name: 'תפריט ראשי' })
    const backdrop = page.locator('.side-menu-backdrop')
    const duration = (selector: string, property = 'transitionDuration') =>
      page
        .locator(selector)
        .first()
        .evaluate((el, p) => getComputedStyle(el)[p as 'transitionDuration'], property)

    // מגירה בטלפון: המגירה מחליקה, הרקע מתכהה, והקישורים נכנסים בזה אחר זה
    expect(await duration('.side-menu')).not.toBe('0s')
    expect(await duration('.side-menu-backdrop')).not.toBe('0s')
    await toggle.click()
    await expect(menu).toBeVisible()
    await expect(backdrop).toHaveClass(/open/)
    expect(await duration('.side-menu .app-nav-links li', 'animationName')).toBe('menu-item-in')
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(backdrop).not.toHaveClass(/open/)

    // מחשב: הרוחב משתנה בהדרגה בכיווץ ובהרחבה
    await page.setViewportSize({ width: 1280, height: 800 })
    await expect(menu).toBeVisible()
    expect(await duration('.side-menu')).not.toBe('0s')
    await toggle.click()
    await expect.poll(async () => (await menu.boundingBox())!.width).toBeLessThan(90)
    await toggle.click()
    await expect.poll(async () => (await menu.boundingBox())!.width).toBeGreaterThan(200)

    // הפחתת תנועה: בלי אנימציה
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await duration('.side-menu')).toMatch(/^0s(, 0s)*$/)
    await page.setViewportSize({ width: 412, height: 915 })
    await toggle.click()
    await expect(menu).toBeVisible()
    expect(await duration('.side-menu .app-nav-links li', 'animationName')).toBe('none')
  },
)
