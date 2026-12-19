import { expect, test, type Page } from '@playwright/test'
import { goTo, GUY, resetEmulators, signInToWeek, todayMeal } from './helpers'

// v2.19.0: חלבון מבשר ולא מבשר. בצהריים בשר, בערב לא, ובשר שמוסיפים ידנית לערב עדיין
// ממלא את החלבון

test.beforeEach(resetEmulators)

// המאכלים במאגר הבסיסי שמסומנים "החלבון הוא בשר"
const MEAT = ['חזה עוף', 'שניצל', 'כרעיים עוף בתנור', 'קציצות בקר', 'בשר טחון ברוטב', 'שוקיים']

function itemNames(page: Page) {
  return page.getByRole('dialog').locator('.meal-items .meal-item-name')
}

async function setProteinKinds(page: Page) {
  await goTo(page, '#/settings')
  const lunch = page.locator('.template-meal[data-meal="lunch"]')
  const dinner = page.locator('.template-meal[data-meal="dinner"]')
  await lunch.getByLabel('איזה חלבון במשבצת 1').selectOption({ label: 'בשר' })
  await dinner.getByLabel('איזה חלבון במשבצת 1').selectOption({ label: 'לא בשר' })
  // רק במשבצת שיש בה חלבון
  await expect(dinner.getByLabel('איזה חלבון במשבצת 2')).toHaveCount(0)
  const templates = page.locator('section.templates')
  await templates.getByRole('button', { name: 'שמירה' }).click()
  await expect(templates.getByText('נשמר')).toBeVisible()
  await page.reload()
  await expect(dinner.getByLabel('איזה חלבון במשבצת 1')).toHaveValue('nonMeat')
  await expect(lunch.getByLabel('איזה חלבון במשבצת 1')).toHaveValue('meat')
}

test(
  'recommends meat at lunch and a non-meat protein at dinner',
  { tag: '@v2.19.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await setProteinKinds(page)
    await goTo(page, '#/')
    const dialog = page.getByRole('dialog')

    for (const [meal, meat] of [
      ['צהריים', true],
      ['ערב', false],
    ] as const) {
      await todayMeal(page, meal).click()
      await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
      for (let i = 0; i < 4; i++) {
        // משבצת החלבון היא הראשונה בתבנית
        const protein = (await itemNames(page).first().textContent())!.trim()
        expect(MEAT.includes(protein)).toBe(meat)
        await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
      }
      await dialog.getByRole('button', { name: 'ביטול' }).click()
      await expect(dialog).toBeHidden()
    }
  },
)

test(
  'a meat dish added by hand to a non-meat dinner still fills the protein',
  { tag: '@v2.19.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await setProteinKinds(page)
    await goTo(page, '#/')

    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('חיפוש במאגר או שם חופשי').fill('קציצות בקר')
    await dialog.locator('.suggestions button', { hasText: 'קציצות בקר' }).first().click()
    const chips = dialog.getByRole('group', { name: 'סוג המאכל' })
    await expect(chips.getByRole('button', { name: /חלבון.*חסר/ })).toHaveCount(0)
    await expect(chips.getByRole('button', { name: /פחמימה.*חסר/ })).toBeVisible()

    // נעולות, ההמלצה משלימה פחמימה וירק בלי עוד חלבון
    await dialog.getByRole('button', { name: 'נעילת קציצות בקר' }).click()
    for (let i = 0; i < 3; i++) {
      await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
      await expect(itemNames(page)).toHaveCount(3)
      await expect(itemNames(page).first()).toHaveText('קציצות בקר')
    }
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(todayMeal(page, 'ערב')).toContainText('קציצות בקר')
  },
)

test('marks a protein as meat in the food editor', { tag: '@v2.19.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/foods')
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('שם').fill('המבורגר')
  const meatBox = editor.getByLabel('החלבון הוא בשר')
  // רק במאכל מסוג חלבון
  await expect(meatBox).toHaveCount(0)
  await editor.getByRole('group', { name: 'קטגוריות' }).getByText('חלבון', { exact: true }).click()
  await meatBox.check()
  await editor
    .getByRole('group', { name: 'מתאים לארוחות' })
    .getByText('צהריים', { exact: true })
    .click()
  await editor.getByRole('button', { name: 'שמירה' }).click()
  await expect(editor).toBeHidden()
  const row = page.locator('li', { has: page.locator('.food-name', { hasText: 'המבורגר' }) })
  await expect(row.locator('.tag-protein')).toHaveText('חלבון · בשר')
  // טופו מהמאגר הבסיסי הוא חלבון שאינו בשר
  const tofu = page.locator('li', { has: page.locator('.food-name', { hasText: /^טופו$/ }) })
  await expect(tofu.locator('.tag-protein')).toHaveText('חלבון')
})
