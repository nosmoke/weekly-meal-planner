import { expect, test } from '@playwright/test'
import { goTo, GUY, resetEmulators, signInToWeek } from './helpers'

// אימות המיתוג במסך ההתחברות של Google: דף בית ציבורי עם קישור למדיניות פרטיות באותו דומיין (v0.5.2).
// באפליקציה המדיניות נפתחת בחלונית (v0.6.1).

test.beforeEach(async ({ page }) => {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
})

test(
  'the signed-out home page describes the app and opens the privacy policy in a dialog',
  { tag: ['@v0.5.2', '@v0.6.1'] },
  async ({ page }) => {
    await page.goto('')
    await expect(page.getByRole('button', { name: 'התחברות עם Google' })).toBeVisible()
    await expect(page.getByText(/בונים תפריט שבועי ממאגר המאכלים/)).toBeVisible()
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      /מתכנן ארוחות/,
    )

    // קישור אמיתי לדף הנפרד, בשביל Google, שנפתח באפליקציה כחלונית
    const link = page.getByRole('link', { name: 'מדיניות פרטיות' })
    await expect(link).toHaveAttribute('href', /\/weekly-meal-planner\/privacy\.html$/)
    await link.click()
    const dialog = page.getByRole('dialog', { name: 'מדיניות פרטיות' })
    await expect(dialog).toBeVisible()
    await expect(page).not.toHaveURL(/privacy\.html/)
    await expect(dialog.getByRole('heading', { name: 'מחיקת מידע' })).toBeVisible()
    await expect(dialog.getByRole('link', { name: 'פתיחה כדף נפרד' })).toHaveAttribute(
      'href',
      /privacy\.html$/,
    )
    await dialog.getByRole('button', { name: 'סגירה' }).click()
    await expect(dialog).toBeHidden()
  },
)

test(
  'the privacy dialog opens from the footer when signed in',
  { tag: '@v0.6.1' },
  async ({ page }) => {
    await resetEmulators()
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    await page.getByRole('link', { name: 'מדיניות פרטיות' }).click()
    const dialog = page.getByRole('dialog', { name: 'מדיניות פרטיות' })
    await expect(dialog.getByText(/אין פרסומות/)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/#\/settings$/)
  },
)

test(
  'the privacy policy is readable without JavaScript',
  { tag: '@v0.5.2' },
  async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    const response = await page.goto('privacy.html')
    expect(response?.status()).toBe(200)
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { level: 1, name: 'מדיניות פרטיות' })).toBeVisible()
    await page.getByRole('link', { name: 'חזרה לאפליקציה' }).click()
    await expect(page).toHaveURL(/\/weekly-meal-planner\/$/)
    await context.close()
  },
)
