import { gzipSync, strToU8, zipSync } from 'fflate'
import { expect, test, type Page } from '@playwright/test'
import { GUY, goTo, resetEmulators, signInToWeek, todayMeal } from './helpers'

// v1.4.0: איפה המתכון של כל מאכל, וייבוא מפפריקה

test.beforeEach(resetEmulators)

function foodRow(page: Page, name: string) {
  return page
    .locator('.food-list li')
    .filter({ has: page.locator('.food-name', { hasText: name }) })
}

async function editFood(page: Page, name: string) {
  await page.getByLabel('חיפוש מאכל').fill(name)
  await foodRow(page, name).first().getByRole('button', { name: 'עריכה' }).click()
  return page.getByRole('dialog')
}

test('shows where the recipe of a food is', { tag: '@v1.4.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/foods')

  // ספר ועמוד
  let dialog = await editFood(page, 'שקשוקה')
  await dialog.getByLabel('סוג המקור').selectOption('book')
  await dialog.getByLabel('שם הספר').fill('המטבח של סבתא')
  await dialog.getByLabel('עמוד').fill('42')
  await expect(dialog.locator('.recipe-link')).toHaveText("📖 המטבח של סבתא, עמ' 42")
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
  await expect(foodRow(page, 'שקשוקה').locator('.recipe-link')).toContainText('המטבח של סבתא')

  // קישור: רק http או https, ונפתח בלשונית חדשה
  dialog = await editFood(page, 'פסטה')
  await dialog.getByLabel('סוג המקור').selectOption('link')
  await dialog.getByLabel('קישור').fill('javascript:alert(1)')
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog.getByText('קישור צריך להתחיל ב-https://')).toBeVisible()
  await dialog.getByLabel('קישור').fill('https://www.example.com/pasta')
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
  const link = foodRow(page, 'פסטה').first().getByRole('link')
  await expect(link).toHaveAttribute('href', 'https://www.example.com/pasta')
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toContainText('example.com')

  // בעורך הארוחה
  await goTo(page, '#/')
  await todayMeal(page, 'ערב').click()
  const meal = page.getByRole('dialog')
  await meal.locator('.combobox input').fill('פסטה')
  await meal.locator('.suggestions button', { hasText: 'פסטה' }).first().click()
  await expect(meal.locator('.meal-items').getByRole('link')).toHaveAttribute(
    'href',
    'https://www.example.com/pasta',
  )
})

function paprikaFile(recipes: object[]) {
  const zip = zipSync(
    Object.fromEntries(
      recipes.map((r, i) => [`recipe${i}.paprikarecipe`, gzipSync(strToU8(JSON.stringify(r)))]),
    ),
  )
  return { name: 'export.paprikarecipes', mimeType: 'application/zip', buffer: Buffer.from(zip) }
}

const RECIPES = [
  {
    uid: 'P-1',
    name: 'עוף בתנור של אמא',
    categories: ['עוף'],
    source_url: 'https://example.com/chicken',
    servings: '6',
  },
  { uid: 'P-2', name: 'עוגת שוקולד', categories: ['קינוחים'] },
  { uid: 'P-3', name: 'פסטה', categories: ['פסטות'] },
]

test('imports recipes from Paprika without duplicates', { tag: '@v1.4.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/foods')
  await expect(page.getByText('62 מאכלים')).toBeVisible()
  await page.locator('details', { hasText: 'ייבוא מפפריקה' }).locator('summary').click()
  await page.getByRole('button', { name: 'ייבוא מפפריקה' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('קובץ ייצוא של פפריקה').setInputFiles(paprikaFile(RECIPES))

  // מיפוי: "עוף" מנוחש כחלבון, "קינוחים" כ"אחר" ומשנים לפרי
  await expect(dialog.getByLabel('עוף', { exact: true })).toHaveValue('protein')
  await dialog.getByLabel('קינוחים', { exact: true }).selectOption('fruit')
  // "פסטה" כבר במאגר: לא מסומן מראש
  const pasta = dialog.locator('.paprika-list li', { hasText: 'פסטה' })
  await expect(pasta).toContainText('יש מאכל בשם הזה')
  await expect(pasta.getByRole('checkbox')).not.toBeChecked()
  await dialog.getByRole('button', { name: 'ייבוא 2 מתכונים' }).click()
  await expect(dialog.getByText('יובאו 2 מתכונים.')).toBeVisible()
  await dialog.locator('.modal-footer').getByRole('button', { name: 'סגירה' }).click()

  await expect(page.getByText('64 מאכלים')).toBeVisible()
  const chicken = foodRow(page, 'עוף בתנור של אמא')
  await expect(chicken.getByRole('link')).toHaveAttribute('href', 'https://example.com/chicken')
  await expect(foodRow(page, 'עוגת שוקולד')).toContainText('פרי')

  // ייבוא חוזר: מה שיובא לא נכנס שוב
  await page.locator('details', { hasText: 'ייבוא מפפריקה' }).locator('summary').click()
  await page.getByRole('button', { name: 'ייבוא מפפריקה' }).click()
  await dialog.getByLabel('קובץ ייצוא של פפריקה').setInputFiles(paprikaFile(RECIPES))
  await expect(dialog.locator('.paprika-list li', { hasText: 'עוגת שוקולד' })).toContainText(
    'כבר יובא',
  )
  await expect(dialog.getByRole('button', { name: /ייבוא/ })).toBeDisabled()
})

test('explains a file that is not from Paprika', { tag: '@v1.4.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/foods')
  await page.locator('details', { hasText: 'ייבוא מפפריקה' }).locator('summary').click()
  await page.getByRole('button', { name: 'ייבוא מפפריקה' }).click()
  await page
    .getByRole('dialog')
    .getByLabel('קובץ ייצוא של פפריקה')
    .setInputFiles({ name: 'x.paprikarecipes', mimeType: 'text/plain', buffer: Buffer.from('x') })
  await expect(page.getByRole('alert')).toHaveText(/ודאו שזה קובץ/)
})
