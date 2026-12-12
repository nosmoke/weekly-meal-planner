import { expect, test, type Page } from '@playwright/test'
import {
  GUY,
  chooseShownMeals,
  goTo,
  planToday,
  resetEmulators,
  signInToWeek,
  todayMeal,
} from './helpers'

// v2.10.0: כל צירוף של 1 עד 5 ארוחות בלוח, ולא רק ארוחות ביניים כן או לא

test.beforeEach(resetEmulators)

function board(page: Page) {
  return page.locator('.settings-card', {
    has: page.getByRole('heading', { name: 'הגדרות הלוח' }),
  })
}

async function showMeals(page: Page, meals: string[]) {
  await goTo(page, '#/settings')
  const card = board(page)
  await chooseShownMeals(card, meals)
  await card.getByRole('button', { name: 'שמירה' }).click()
  await expect(card.getByText('נשמר')).toBeVisible()
  await goTo(page, '#/')
  await expect(page.locator('.days')).toBeVisible()
}

const mealNames = (page: Page) => page.locator('.day.today li[data-meal]')

test(
  'any combination of meals is shown, in the order of the day',
  { tag: '@v2.10.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await expect(mealNames(page)).toHaveCount(3)

    // רק ביניים של אחה"צ וערב, בלי בוקר וצהריים
    await showMeals(page, ['ערב', 'ביניים של אחה״צ'])
    const meals = mealNames(page)
    await expect(meals).toHaveCount(2)
    expect(await meals.evaluateAll((li) => li.map((l) => l.getAttribute('data-meal')))).toEqual([
      'afternoonSnack',
      'dinner',
    ])

    // ההגדרות מציגות רק את הארוחות האלה, גם בסועדים
    await goTo(page, '#/settings')
    const diners = board(page).locator('.meal-diners-row label')
    await expect(diners).toHaveText([/ביניים של אחה״צ/, /ערב/])

    // והבחירה נשמרת אחרי טעינה מחדש
    await goTo(page, '#/')
    await page.reload()
    await expect(page.locator('.days')).toBeVisible()
    await expect(mealNames(page)).toHaveCount(2)
  },
)

test(
  'a board can show just one meal, and needs at least one',
  { tag: '@v2.10.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await showMeals(page, ['ערב'])
    await expect(mealNames(page)).toHaveCount(1)
    await expect(todayMeal(page, 'ערב')).toBeVisible()

    // בלי אף ארוחה אי אפשר לשמור
    await goTo(page, '#/settings')
    const card = board(page)
    await chooseShownMeals(card, [])
    await expect(card.getByText('צריך לבחור לפחות ארוחה אחת.')).toBeVisible()
    await expect(card.getByRole('button', { name: 'שמירה' })).toBeDisabled()
  },
)

test(
  'a hidden meal keeps its food and comes back with it',
  { tag: '@v2.10.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await planToday(page, 'צהריים', ['פסטה'])

    await showMeals(page, ['בוקר', 'ערב'])
    await expect(page.locator('.day.today')).not.toContainText('פסטה')

    await showMeals(page, ['בוקר', 'צהריים', 'ערב'])
    await expect(todayMeal(page, 'צהריים')).toContainText('פסטה')
  },
)

test(
  'printing one meal a day gives every cell more room',
  { tag: '@v2.10.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await showMeals(page, ['ערב'])

    await page.emulateMedia({ media: 'print' })
    const sheet = page.getByTestId('print-sheet')
    await expect(sheet.getByRole('rowheader')).toHaveText(['ערב'])
    const lines = await sheet
      .locator('td.print-meal')
      .evaluateAll((tds) =>
        tds.map(
          (td) =>
            td.getBoundingClientRect().height / (parseFloat(getComputedStyle(td).fontSize) * 1.35),
        ),
      )
    expect(lines).toHaveLength(7)
    for (const n of lines) expect(n).toBeGreaterThanOrEqual(16)

    // ועדיין עמוד אחד
    const pdf = await page.pdf({ format: 'A4', landscape: true, preferCSSPageSize: true })
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).toHaveLength(1)
  },
)

test(
  'in Pop on a computer, every meal sits on the same row in all days',
  { tag: '@v2.10.0' },
  async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    await page.getByRole('radio', { name: 'פופ' }).check()
    for (const meals of [['צהריים', 'ערב'], ['בוקר', 'ביניים של בוקר', 'צהריים', 'ערב'], ['ערב']]) {
      await showMeals(page, meals)
      await expect(page.locator('.days')).toHaveAttribute('data-meals', String(meals.length))
      await expect(page.locator('.day.card').first().locator('li[data-meal]')).toHaveCount(
        meals.length,
      )
      const tops = await page
        .locator('.day.card')
        .evaluateAll((days) =>
          days.map((d) =>
            [...d.querySelectorAll('li[data-meal]')].map((li) =>
              Math.round(li.getBoundingClientRect().top),
            ),
          ),
        )
      expect(tops).toHaveLength(7)
      for (const day of tops) expect(day).toEqual(tops[0])
      await page.screenshot({ path: `test-results/pop-${meals.length}-meals.png` })
    }
  },
)
