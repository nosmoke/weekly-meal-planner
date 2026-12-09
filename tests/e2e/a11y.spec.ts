import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import {
  GUY,
  goTo,
  planToday,
  resetEmulators,
  signIn,
  signInToWeek,
  todayMeal,
  openMenu,
} from './helpers'

// v1.0.0: נגישות. כל מסך נסרק ב-axe (WCAG 2.1 AA), בתצוגה בהירה וכהה.

test.beforeEach(resetEmulators)

async function expectAccessible(page: Page, name: string) {
  // אנימציית הפתיחה של חלונית משנה זמנית את הניגודיות
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  const summary = results.violations.map(
    (v) =>
      `${name}: ${v.id} (${v.impact}) ${v.nodes.map((n) => n.target.join(' ') + ' ' + n.failureSummary).join(' | ')}`,
  )
  expect(summary).toEqual([])
}

test('the sign-in screen is accessible', { tag: '@v1.0.0' }, async ({ page }) => {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await page.goto('')
  await expect(page.getByRole('button', { name: 'התחברות עם Google' })).toBeVisible()
  await expectAccessible(page, 'sign-in')
})

for (const theme of ['בהיר', 'כהה'] as const) {
  test(`the main screens are accessible (${theme})`, { tag: '@v1.0.0' }, async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await openMenu(page)
    await page.getByRole('radio', { name: theme }).click()
    await page.keyboard.press('Escape')
    await planToday(page, 'ערב', ['פסטה'])
    await expectAccessible(page, 'week')

    await todayMeal(page, 'ערב').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAccessible(page, 'meal editor')
    await page.keyboard.press('Escape')

    await goTo(page, '#/foods')
    await expect(page.locator('.food-list, .foods').first()).toBeVisible()
    await expectAccessible(page, 'foods')

    await goTo(page, '#/planners')
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
    await expectAccessible(page, 'planners')

    await goTo(page, '#/settings')
    await expect(page.getByRole('heading', { name: 'רקע' })).toBeVisible()
    await expectAccessible(page, 'settings')
  })
}

test(
  'a new user without access sees an accessible screen',
  { tag: '@v1.0.0' },
  async ({ page }) => {
    await signIn(page, 'stranger@example.com', 'Stranger')
    await expect(page.getByRole('heading').first()).toBeVisible()
    await expectAccessible(page, 'not allowed')
  },
)

test('plans a meal with the keyboard only', { tag: '@v1.0.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  const row = todayMeal(page, 'ערב')
  await row.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await page.keyboard.type('פסטה')
  await expect(dialog.locator('.suggestions button').first()).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(dialog.locator('.meal-items')).toContainText('פסטה')
  await dialog.getByRole('button', { name: 'שמירה' }).focus()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(row).toContainText('פסטה')
  // הפוקוס חוזר לשורה שממנה נפתחה החלונית
  await expect(row).toBeFocused()
})

// v1.3.0: כל סגנון, בבהיר ובכהה
for (const style of ['פופ', 'לילה', 'פסטל'] as const) {
  for (const theme of ['בהיר', 'כהה'] as const) {
    test(`the "${style}" style is accessible (${theme})`, { tag: '@v1.3.0' }, async ({ page }) => {
      await signInToWeek(page, GUY.email, GUY.name)
      await goTo(page, '#/settings')
      await page.getByRole('radio', { name: style }).check()
      await openMenu(page)
      await page.getByRole('radio', { name: theme }).click()
      await page.keyboard.press('Escape')
      await expectAccessible(page, `settings ${style} ${theme}`)

      await goTo(page, '#/')
      await planToday(page, 'ערב', ['פסטה'])
      await expectAccessible(page, `week ${style} ${theme}`)
      await todayMeal(page, 'ערב').click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expectAccessible(page, `meal editor ${style} ${theme}`)
    })
  }
}
