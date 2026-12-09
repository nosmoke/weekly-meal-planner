import { expect, test } from '@playwright/test'
import { GUY, planToday, resetEmulators, signInToWeek, todayMeal, dayMenuItem } from './helpers'

// v0.4.0: תפריט שבועי, עריכת ארוחה, ניווט, העתקה וסנכרון

test.beforeEach(resetEmulators)

test('shows the current week by the week start day', { tag: '@v0.4.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await expect(page.locator('.day')).toHaveCount(7)
  await expect(page.locator('.day h3').first()).toContainText('ראשון')
  await expect(page.locator('.day.today')).toHaveCount(1)
  // ארוחות ביניים כבויות כברירת מחדל
  await expect(page.locator('.day.today .meal-row')).toHaveCount(3)
})

test(
  'plans a meal with catalog and free items, servings, diners and a note',
  {
    tag: '@v0.4.0',
  },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    const search = dialog.locator('.combobox input')
    await search.fill('עוף')
    await expect(dialog.locator('.suggestions button', { hasText: 'חזה עוף' })).toBeVisible()
    await search.press('Enter')
    await search.fill('אורז')
    await dialog.locator('.suggestions button', { hasText: 'אורז' }).first().click()
    await search.fill('סלט של אמא')
    await dialog.locator('.suggestions .free').click()
    await dialog.locator('.meal-items li').nth(1).getByLabel(/מנות/).fill('3')
    await dialog.getByLabel('סועדים').fill('4')
    await dialog.getByLabel('הערה').fill('אורחים')
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()

    const row = todayMeal(page, 'ערב')
    await expect(row).toContainText('(3)')
    await expect(row).toContainText('סלט של אמא')
    await expect(row).toContainText('אורחים')
    await expect(row).toContainText('4 סועדים')

    // נשמר בשרת
    await page.reload()
    await expect(todayMeal(page, 'ערב')).toContainText('סלט של אמא')
  },
)

test('clears a meal', { tag: '@v0.4.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await planToday(page, 'צהריים', ['פסטה'])
  await expect(todayMeal(page, 'צהריים')).toContainText('פסטה')
  await todayMeal(page, 'צהריים').click()
  await page.getByRole('button', { name: 'ניקוי הארוחה' }).click()
  await expect(todayMeal(page, 'צהריים')).toContainText('הוספה')
})

test('navigates between weeks and back to this week', { tag: '@v0.4.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  const title = page.locator('.week-title h2')
  const thisWeek = await title.textContent()
  await page.getByRole('button', { name: 'השבוע הבא' }).click()
  await expect(title).not.toHaveText(thisWeek!)
  await expect(page.locator('.day.today')).toHaveCount(0)
  await page.getByRole('button', { name: 'השבוע הקודם' }).click()
  await page.getByRole('button', { name: 'השבוע הקודם' }).click()
  await expect(page.locator('.week-title')).toContainText('בשבוע שעבר')
  await page.getByRole('button', { name: 'השבוע', exact: true }).click()
  await expect(title).toHaveText(thisWeek!)
})

test('copies a day and a whole week', { tag: '@v0.4.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await planToday(page, 'ערב', ['פסטה'])

  await (await dayMenuItem(page.locator('.day.today'), 'העתקת היום')).click()
  await page.getByRole('dialog').getByRole('button', { name: 'העתקה' }).click()
  await expect(page.getByText('הועתק.')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'סגירה' }).first().click()
  // ברירת המחדל: למחרת
  const pastaDays = page.locator('.day').filter({ hasText: 'פסטה' })
  const sameWeek = await pastaDays.count()
  expect(sameWeek).toBeGreaterThanOrEqual(1)

  await page.getByRole('button', { name: 'העתקת השבוע' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'העתקה' }).click()
  await expect(page.getByText('הועתק.')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'סגירה' }).first().click()
  await page.getByRole('button', { name: 'השבוע הבא' }).click()
  await expect(page.locator('.day').filter({ hasText: 'פסטה' })).toHaveCount(sameWeek)
})

test(
  'syncs changes to other open devices in real time',
  { tag: '@v0.4.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    // מכשיר שני של אותו משתמש
    const other = await browser.newPage()
    await other.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
    await other.goto('')
    await other.evaluate(
      ([e, n]) =>
        (
          window as unknown as { __emulatorSignIn: (e: string, n: string) => Promise<void> }
        ).__emulatorSignIn(e, n),
      [GUY.email, GUY.name],
    )
    await expect(other.locator('.days')).toBeVisible()

    await planToday(page, 'ערב', ['פסטה'])
    await expect(todayMeal(other, 'ערב')).toContainText('פסטה')
    await other.close()
  },
)

test('shows the days in columns on a wide screen', { tag: '@v1.0.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  const top = async (i: number) => (await page.locator('.day').nth(i).boundingBox())!.y
  // טלפון לאורך: עמודה אחת
  expect(await top(1)).toBeGreaterThan(await top(0))
  // טלפון לרוחב: שתי עמודות
  await page.setViewportSize({ width: 915, height: 412 })
  await expect.poll(async () => (await top(1)) === (await top(0))).toBe(true)
  expect(await top(2)).toBeGreaterThan(await top(0))
  // מחשב, ליד תפריט הצד: שלוש עמודות לפחות
  await page.setViewportSize({ width: 1366, height: 800 })
  await expect.poll(async () => (await top(2)) === (await top(0))).toBe(true)
})
