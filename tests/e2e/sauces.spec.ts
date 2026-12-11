import { expect, test, type Page } from '@playwright/test'
import { GUY, goTo, resetEmulators, signInToWeek } from './helpers'

// v2.8.0: רטבים. מכינים פסטו לכמה מנות, מגישים אותו עם פסטה, והשאריות הולכות עם טופו

test.beforeEach(resetEmulators)

function dayMeal(page: Page, day: number, meal: string) {
  return page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: meal })
}

async function createPesto(page: Page) {
  await goTo(page, '#/foods')
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('שם').fill('פסטו')
  await dialog.getByRole('group', { name: 'קטגוריות' }).getByText('רוטב').click()
  const meals = dialog.getByRole('group', { name: 'מתאים לארוחות' })
  await meals.getByText('צהריים').click()
  await meals.getByText('ערב').click()
  await dialog.getByLabel('כמה מנות יוצאות מהכנה אחת').fill('6')
  await dialog.getByLabel('כמה ימים השאריות טובות').fill('4')
  const pairs = dialog.getByRole('group', { name: 'הולך טוב עם' })
  for (const name of ['פסטה', 'טופו']) {
    await pairs.getByLabel('הוספת מאכל שהרוטב הולך איתו').fill(name)
    await pairs.getByRole('button', { name: `+ ${name}`, exact: true }).click()
  }
  await expect(pairs.getByRole('button', { name: 'הסרת פסטה' })).toBeVisible()
  await expect(pairs.getByRole('button', { name: 'הסרת טופו' })).toBeVisible()
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
  await goTo(page, '#/')
}

test(
  'a batch of sauce goes with different dishes over several days',
  { tag: '@v2.8.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await createPesto(page)
    const dialog = page.getByRole('dialog')

    // יום ראשון: פסטה, והפסטו מוצע כי הוא הולך איתה
    await dayMeal(page, 0, 'ערב').click()
    await dialog.locator('.combobox input').fill('פסטה')
    await dialog.locator('.suggestions button', { hasText: 'פסטה' }).first().click()
    await dialog.locator('.pairings button', { hasText: 'פסטו' }).click()
    await expect(dialog.locator('.meal-items li').filter({ hasText: 'פסטו' })).toContainText(
      '4 מנות לשאריות',
    )
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(dayMeal(page, 0, 'ערב')).toContainText('פסטה + פסטו')

    // שלושה ימים אחרי: יותר מיומיים, והפסטו עדיין מוצע כי הוא נשמר 4 ימים
    await dayMeal(page, 3, 'ערב').click()
    const leftover = dialog.locator('.leftovers button', { hasText: 'פסטו' })
    await expect(leftover).toContainText('4 מנות')
    await leftover.click()
    // עם השאריות מוצעים המאכלים שהוא הולך איתם
    await dialog.locator('.pairings button', { hasText: 'טופו' }).click()
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(dayMeal(page, 3, 'ערב')).toContainText('טופו + פסטו')

    // 2 מנות נאכלו, נשארו 2
    await dayMeal(page, 4, 'ערב').click()
    await expect(dialog.locator('.leftovers button', { hasText: 'פסטו' })).toContainText('2 מנות')
  },
)

test(
  'the food editor of a dish lists the sauces that go with it',
  { tag: '@v2.8.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await createPesto(page)
    await goTo(page, '#/foods')
    await page.getByLabel('חיפוש מאכל').fill('טופו')
    await page
      .locator('.food-list li')
      .filter({ has: page.locator('.food-name', { hasText: 'טופו' }) })
      .first()
      .getByRole('button', { name: 'עריכה' })
      .click()
    await expect(page.getByRole('dialog')).toContainText('רטבים שהולכים איתו: פסטו')
  },
)

test(
  'a food that keeps for 0 days offers leftovers only later that day',
  { tag: '@v2.8.2' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/foods')
    await page.getByLabel('חיפוש מאכל').fill('אורז')
    await page
      .locator('.food-list li')
      .filter({ has: page.locator('.food-name', { hasText: 'אורז' }) })
      .first()
      .getByRole('button', { name: 'עריכה' })
      .click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('כמה מנות יוצאות מהכנה אחת').fill('6')
    await dialog.getByLabel('כמה ימים השאריות טובות').fill('0')
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await goTo(page, '#/')

    await dayMeal(page, 0, 'צהריים').click()
    await dialog.locator('.combobox input').fill('אורז')
    await dialog.locator('.suggestions button', { hasText: 'אורז' }).first().click()
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()

    // באותו יום בערב: מוצע
    await dayMeal(page, 0, 'ערב').click()
    await expect(dialog.locator('.leftovers button', { hasText: 'אורז' })).toContainText('4 מנות')
    await dialog.getByRole('button', { name: 'ביטול' }).click()
    await expect(dialog).toBeHidden()

    // למחרת: לא
    await dayMeal(page, 1, 'צהריים').click()
    await expect(dialog.locator('.combobox input')).toBeVisible()
    await expect(dialog.locator('.leftovers')).toHaveCount(0)
  },
)
