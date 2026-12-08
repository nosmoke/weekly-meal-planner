import { expect, test } from '@playwright/test'

// אימות המיתוג במסך ההתחברות של Google: דף בית ציבורי עם קישור למדיניות פרטיות באותו דומיין

test.beforeEach(async ({ page }) => {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
})

test(
  'the signed-out home page describes the app and links to the privacy policy',
  { tag: '@v0.5.2' },
  async ({ page }) => {
    await page.goto('')
    await expect(page.getByRole('button', { name: 'התחברות עם Google' })).toBeVisible()
    await expect(page.getByText(/בונים תפריט שבועי ממאגר המאכלים/)).toBeVisible()
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      /מתכנן ארוחות/,
    )

    await page.getByRole('link', { name: 'מדיניות פרטיות' }).click()
    await expect(page).toHaveURL(/\/weekly-meal-planner\/privacy\.html$/)
    await expect(page.getByRole('heading', { level: 1, name: 'מדיניות פרטיות' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'מחיקת מידע' })).toBeVisible()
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
