import { expect, test } from '@playwright/test'
import {
  allowUser,
  GUY,
  resetEmulators,
  signIn,
  signInToWeek,
  openMenu,
  chooseTheme,
} from './helpers'

// v0.1.0–v0.2.0: התחברות, רשימת מורשים, לוח ראשון, תצוגה וחלונית "מה חדש"

test.beforeEach(resetEmulators)

test(
  'shows the sign-in screen with credit, version and release notes',
  { tag: '@v0.1.0' },
  async ({ page }) => {
    await page.goto('')
    await expect(page.getByRole('button', { name: 'התחברות עם Google' })).toBeVisible()
    const footer = page.getByRole('button', { name: /נבנה על ידי גיא הראל-עילם · גרסה/ })
    await footer.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading', { name: 'מה חדש' })).toBeVisible()
    await expect(dialog).toContainText('0.1.0')
    await dialog.getByRole('button', { name: 'סגירה' }).first().click()
    await expect(dialog).toBeHidden()
  },
)

test('blocks an email that is not on the allowlist', { tag: '@v0.2.0' }, async ({ page }) => {
  await signIn(page, 'stranger@example.com', 'Stranger')
  await expect(page.getByRole('heading', { name: 'אין לך הרשאה' })).toBeVisible()
  await expect(page.getByText('stranger@example.com')).toBeVisible()
  await expect(page.locator('.days')).toHaveCount(0)
})

test(
  'creates a first planner with the starter catalog on first sign-in',
  { tag: '@v0.2.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await expect(page.locator('.app-title-planner')).toHaveText(' · הלוח שלי')
    await expect(page.locator('.planner-select option')).toHaveText(['הלוח שלי'])
    await openMenu(page)
    await page.getByRole('link', { name: 'מאגר' }).click()
    await expect(page.getByText('62 מאכלים')).toBeVisible()
  },
)

test('keeps the chosen theme in the profile', { tag: '@v0.1.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await chooseTheme(page, 'כהה')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  // מכשיר אחר: localStorage ריק, והבחירה נטענת מהפרופיל
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.locator('.settings-card.appearance')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('signs out', { tag: '@v0.1.0' }, async ({ page }) => {
  await allowUser(GUY.email)
  await signInToWeek(page, GUY.email, GUY.name)
  await openMenu(page)
  await page.getByRole('button', { name: 'התנתקות' }).click()
  // v2.1.0: רק אחרי אישור
  await page.getByRole('dialog').getByRole('button', { name: 'כן, להתנתק' }).click()
  await expect(page.getByRole('button', { name: 'התחברות עם Google' })).toBeVisible()
})
