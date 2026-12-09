import { expect, test, type Page } from '@playwright/test'
import { GUY, goTo, resetEmulators, serverField, signIn, signInToWeek, uidOf } from './helpers'

// v1.3.0: סגנונות עיצוב לבחירה, נפרדים מבהיר/כהה, עם רקע מומלץ לכל סגנון

test.beforeEach(resetEmulators)

const html = (page: Page) => page.locator('html')
const bodyBackground = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor)

test(
  'choosing a style changes the look and its background',
  { tag: '@v1.3.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    // ברירת מחדל: קלאסי, עם רקע הירקות שמומלץ לו
    await expect(html(page)).toHaveAttribute('data-style', 'classic')
    await expect(html(page)).toHaveAttribute('data-background', 'vegetables')

    await goTo(page, '#/settings')
    const card = page.locator('.settings-card', {
      has: page.getByRole('heading', { name: 'מראה' }),
    })
    await card.getByRole('radio', { name: 'פופ' }).check()
    await expect(html(page)).toHaveAttribute('data-style', 'pop')
    await expect.poll(() => bodyBackground(page)).toBe('rgb(255, 244, 214)')
    // לפופ לא מומלץ רקע ציורי
    await expect(html(page)).not.toHaveAttribute('data-background')

    await card.getByRole('radio', { name: 'פסטל' }).check()
    await expect(html(page)).toHaveAttribute('data-background', 'happy-vegetables')

    // נשמר בפרופיל ומגיע למכשיר אחר
    const uid = await uidOf(GUY.email)
    await expect
      .poll(() => serverField(`users/${uid}`, ['preferences', 'style']))
      .toEqual({ stringValue: 'pastel' })
    const other = await browser.newPage()
    await signIn(other, GUY.email, GUY.name)
    await expect(other.locator('.days')).toBeVisible()
    await expect(html(other)).toHaveAttribute('data-style', 'pastel')
    await other.close()
  },
)

test('each style has a dark version', { tag: '@v1.3.0' }, async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  await page.getByRole('radio', { name: 'לילה' }).check()
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await expect.poll(() => bodyBackground(page)).toBe('rgb(13, 14, 17)')
  // הסגנון נשאר אחרי רענון, גם לפני שהפרופיל נטען
  await page.reload()
  await expect(html(page)).toHaveAttribute('data-style', 'night')
})

test('a background chosen by hand wins over the style', { tag: '@v1.3.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  await page.getByRole('radio', { name: 'לילה' }).check()
  await expect(html(page)).not.toHaveAttribute('data-background')
  await page.getByText('כלבים', { exact: true }).click()
  await expect(html(page)).toHaveAttribute('data-background', 'dogs')
  // וחזרה ל"לפי הסגנון"
  await page
    .locator('.settings-card', { has: page.getByRole('heading', { name: 'רקע' }) })
    .getByText('לפי הסגנון', { exact: true })
    .click()
  await expect(html(page)).not.toHaveAttribute('data-background')
})
