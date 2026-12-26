import { expect, test, type Page } from '@playwright/test'
import {
  GUY,
  createPlanner,
  dayMenuItem,
  goTo,
  resetEmulators,
  seedSettings,
  signInToWeek,
} from './helpers'

// v2.22.0: כמה זמן יש להכין כל ארוחה: מעט, רגיל או הרבה (DESIGN §5.5)

test.beforeEach(resetEmulators)

/** מאכל לערב בלבד, עם זמן בישול. כל אחד מסוג אחר, כדי שלא יתחרו על אותה משבצת בטעות */
async function addDinner(page: Page, name: string, minutes: string) {
  await goTo(page, '#/foods')
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('שם').fill(name)
  await dialog.getByRole('group', { name: 'קטגוריות' }).getByText('חלבון', { exact: true }).click()
  await dialog
    .getByRole('group', { name: 'מתאים לארוחות' })
    .getByText('ערב', { exact: true })
    .click()
  await dialog.getByLabel('בישול (דקות)').fill(minutes)
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
}

const dinner = (page: Page, day: number) =>
  page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: 'ערב' })

test(
  'the weekly recommendation table sets the time of each meal',
  { tag: '@v2.22.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await createPlanner(page, 'זמנים', false)
    await addDinner(page, 'חביתה', '10')
    await addDinner(page, 'צלי', '180')
    await goTo(page, '#/')

    await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
    const dialog = page.getByRole('dialog')
    const time = (day: number, column: number) =>
      dialog.locator('.diners-plan tbody tr').nth(day).locator('td').nth(column).locator('select')
    // בלי סימון: זמן רגיל, שלא מספיק לצלי
    await expect(time(0, 2)).toHaveValue('normal')
    await time(0, 2).selectOption({ label: 'מעט' })
    await time(1, 2).selectOption({ label: 'הרבה' })
    // ארוחה לא רלוונטית: אין מה לקבוע לה זמן
    await dialog
      .locator('.diners-plan tbody tr')
      .nth(2)
      .locator('td')
      .nth(2)
      .getByRole('button')
      .click()
    await expect(time(2, 2)).toBeDisabled()
    // בוקר בלי שום מאכל מתאים: הסימון נשמר בכל זאת
    await time(0, 0).selectOption({ label: 'הרבה' })

    await dialog.getByRole('button', { name: 'להמלצה' }).click()
    const preview = dialog.locator('.plan-preview')
    for (let i = 0; i < 5; i++) {
      await expect(preview.locator('dd', { hasText: 'חביתה' }).first()).toBeVisible()
      // הצלי רק בערב שיש בו הרבה זמן
      expect(await preview.locator('li', { hasText: 'צלי' }).count()).toBeLessThanOrEqual(1)
      await expect(preview.locator('> li').nth(0)).not.toContainText('צלי')
      await expect(preview.locator('> li').nth(3)).not.toContainText('צלי')
      await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
    }
    await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
    await expect(dialog).toBeHidden()

    await expect(dinner(page, 0).locator('.quick-badge')).toBeVisible()
    await expect(dinner(page, 1).locator('.lots-badge')).toBeVisible()
    await expect(dinner(page, 3).locator('.quick-badge, .lots-badge')).toHaveCount(0)
    const breakfast = page.locator('.day').nth(0).locator('.meal-row').filter({ hasText: 'בוקר' })
    await expect(breakfast.locator('.lots-badge')).toBeVisible()

    // בעורך הארוחה רואים ומשנים את אותו הסימון
    await dinner(page, 0).click()
    const inMeal = dialog.getByLabel('כמה זמן יש להכין')
    await expect(inMeal).toHaveValue('little')
    await inMeal.selectOption({ label: 'רגיל' })
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(dinner(page, 0).locator('.quick-badge')).toHaveCount(0)
    await expect(dinner(page, 0)).toContainText('חביתה')
  },
)

test(
  'the board has a default time for each meal of the week, and one week can differ',
  { tag: '@v2.22.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const cell = page.getByLabel('כמה זמן יש לערב של יום ראשון')
    await expect(cell).toHaveValue('normal')
    await cell.selectOption({ label: 'מעט' })
    // "רגיל" לא יכול להיות קצר מ"מעט"
    const normal = page.getByLabel('"רגיל": מאכלים עד כמה דקות')
    await normal.fill('20')
    await expect(page.getByText('ולא פחות מהזמן של "מעט"')).toBeVisible()
    await expect(page.getByRole('button', { name: 'שמירה' }).first()).toBeDisabled()
    await normal.fill('45')
    await page.getByRole('button', { name: 'שמירה' }).first().click()
    await expect(page.getByText('נשמר')).toBeVisible()
    await page.reload()
    await expect(cell).toHaveValue('little')
    await expect(normal).toHaveValue('45')

    await goTo(page, '#/')
    const sunday = page.locator('.day', { has: page.locator('h3', { hasText: 'ראשון' }) })
    const meal = sunday.locator('.meal-row').filter({ hasText: 'ערב' })
    await expect(meal.locator('.quick-badge')).toBeVisible()
    await expect(sunday.locator('.day-header .quick-badge')).toHaveCount(0)

    // רק השבוע הזה: הרבה זמן, גם בלי מאכלים בארוחה
    await meal.click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('כמה זמן יש להכין').selectOption({ label: 'הרבה' })
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(meal.locator('.lots-badge')).toBeVisible()

    // "מעט זמן בכל הארוחות" חל על כל היום, גם על מה שנקבע בארוחה
    await (await dayMenuItem(sunday, 'מעט זמן בכל הארוחות')).click()
    await expect(sunday.locator('.day-header .quick-badge')).toBeVisible()
    await expect(meal.locator('.lots-badge')).toHaveCount(0)
  },
)

test(
  'days marked with little time before v2.22.0 become little time in every meal',
  { tag: '@v2.22.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await seedSettings(GUY.email, {
      quickDays: { arrayValue: { values: [{ integerValue: '2' }] } },
    })
    const tuesday = page.locator('.day', { has: page.locator('h3', { hasText: 'שלישי' }) })
    await expect(tuesday.locator('.day-header .quick-badge')).toBeVisible()
    await goTo(page, '#/settings')
    for (const meal of ['בוקר', 'צהריים', 'ערב']) {
      await expect(page.getByLabel(`כמה זמן יש ל${meal} של יום שלישי`)).toHaveValue('little')
    }
    // השמירה מעבירה למבנה החדש, ומשנים רק ארוחה אחת
    await page.getByLabel('כמה זמן יש לבוקר של יום שלישי').selectOption({ label: 'רגיל' })
    await page.getByRole('button', { name: 'שמירה' }).first().click()
    await expect(page.getByText('נשמר')).toBeVisible()
    await goTo(page, '#/')
    await expect(tuesday.locator('.day-header .quick-badge')).toHaveCount(0)
    await expect(tuesday.locator('.meal-row .quick-badge')).toHaveCount(2)
  },
)
