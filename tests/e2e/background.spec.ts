import { expect, test, type Page } from '@playwright/test'
import {
  GUY,
  goTo,
  resetEmulators,
  serverField,
  signIn,
  signInToWeek,
  uidOf,
  openMenu,
} from './helpers'

// v0.8.0: רקעים לבחירה, לפי כיוון המסך והתצוגה

test.beforeEach(resetEmulators)

/** רושם אילו תמונות רקע הדפדפן ביקש */
function trackBackgrounds(page: Page): string[] {
  const requested: string[] = []
  page.on('request', (r) => {
    const match = r.url().match(/backgrounds\/(.+\.webp)/)
    if (match) requested.push(match[1])
  })
  return requested
}

const html = (page: Page) => page.locator('html')

test(
  'shows the vegetables background and loads only the matching image',
  { tag: '@v0.8.0' },
  async ({ page }) => {
    const requested = trackBackgrounds(page)
    await signInToWeek(page, GUY.email, GUY.name)
    await expect(html(page)).toHaveAttribute('data-background', 'vegetables')
    await expect.poll(() => requested).toEqual(['vegetables/portrait-light.webp'])

    // בתצוגה כהה נטענת הגרסה הכהה
    await openMenu(page)
    await page.getByRole('radio', { name: 'כהה' }).click()
    await expect.poll(() => requested).toContain('vegetables/portrait-dark.webp')

    // בסיבוב המסך נטענת התמונה לרוחב
    await page.setViewportSize({ width: 915, height: 412 })
    await expect.poll(() => requested).toContain('vegetables/landscape-dark.webp')
    expect(requested).not.toContain('vegetables/landscape-light.webp')
  },
)

test(
  'turning the background off is saved to the profile',
  { tag: '@v0.8.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    await page.getByText('ללא רקע').click()
    await expect(html(page)).not.toHaveAttribute('data-background')
    // מחכים שהבחירה תגיע לשרת. רענון מיידי עלול לקטוע כתיבה שעוד לא נשמרה במטמון
    const uid = await uidOf(GUY.email)
    await expect
      .poll(() => serverField(`users/${uid}`, ['preferences', 'background']))
      .toEqual({ stringValue: 'none' })

    await page.reload()
    await expect(page.locator('.days, .card').first()).toBeVisible()
    await expect(html(page)).not.toHaveAttribute('data-background')

    // מכשיר אחר: הבחירה מגיעה מהפרופיל
    const other = await browser.newPage()
    await signIn(other, GUY.email, GUY.name)
    await expect(other.locator('.days')).toBeVisible()
    await expect(html(other)).not.toHaveAttribute('data-background')

    // בחירה של רקע אחר
    await goTo(other, '#/settings')
    await other.getByText('כלבים', { exact: true }).click()
    await expect(html(other)).toHaveAttribute('data-background', 'dogs')
    await other.close()
  },
)
