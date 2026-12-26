import { expect, test, type Page } from '@playwright/test'
import { goTo, GUY, resetEmulators, signInToWeek } from './helpers'

// v2.23.0: עד כמה פעמים בשבוע אוכלים מאכל (DESIGN §5.16)

test.beforeEach(resetEmulators)

const FIELD = 'עד כמה פעמים בשבוע'

function foodRow(page: Page, name: string) {
  return page.locator('.food-list li', { has: page.locator('.food-name', { hasText: name }) })
}

/** ערב עם משבצת אחת, מסוג שאין במאגר הבסיסי, ומאכל אחד שמתאים לה */
async function setUp(page: Page, max: string) {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  const dinner = page.locator('.template-meal[data-meal="dinner"]')
  await dinner.getByRole('button', { name: 'הסרת משבצת 3 מערב' }).click()
  await dinner.getByRole('button', { name: 'הסרת משבצת 2 מערב' }).click()
  const slot = dinner.getByRole('group', { name: 'משבצת 1' })
  await slot.getByText('חלבון', { exact: true }).click()
  await slot.getByText('אחר', { exact: true }).click()
  const templates = page.locator('section.templates')
  await templates.getByRole('button', { name: 'שמירה' }).click()
  await expect(templates.getByText('נשמר')).toBeVisible()

  await goTo(page, '#/foods')
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('שם').fill('ביצה עלומה')
  await editor.getByRole('group', { name: 'קטגוריות' }).getByText('אחר', { exact: true }).click()
  await editor
    .getByRole('group', { name: 'מתאים לארוחות' })
    .getByText('ערב', { exact: true })
    .click()
  await editor.getByLabel(FIELD).fill(max)
  await editor.getByRole('button', { name: 'שמירה' }).click()
  await expect(editor).toBeHidden()
}

test(
  'a weekly recommendation never goes over the maximum of a dish',
  { tag: '@v2.23.0' },
  async ({ page }) => {
    await setUp(page, '2')
    await expect(foodRow(page, 'ביצה עלומה')).toContainText('עד 2 פעמים בשבוע')

    // השבוע הבא: כל שבעת הימים ריקים, בכל יום שבו הבדיקה רצה
    await goTo(page, '#/')
    await page.getByRole('button', { name: 'השבוע הבא' }).click()
    await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'להמלצה' }).click()
    const eggs = dialog.locator('.plan-preview dd', { hasText: 'ביצה עלומה' })
    await expect(eggs).toHaveCount(2)
    await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
    await expect(eggs).toHaveCount(2)
    await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
    await expect(dialog).toBeHidden()
    const planned = page.locator('.day .meal-row', { hasText: 'ביצה עלומה' })
    await expect(planned).toHaveCount(2)

    // ביום אחר באותו שבוע: לא מוצע, בחיפוש נמצא עם הערה, וידנית אפשר להוסיף
    const lastDinner = page.locator('.day').nth(6).locator('.meal-row').filter({ hasText: 'ערב' })
    await lastDinner.click()
    await expect(
      dialog.locator('.suggestions').getByText('ביצה עלומה', { exact: true }),
    ).toHaveCount(0)
    await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
    await expect(dialog.locator('.meal-items .meal-item-name')).toHaveCount(0)
    await dialog.getByLabel('חיפוש במאגר או שם חופשי').fill('ביצה עלומה')
    const found = dialog.locator('.suggestions button', { hasText: 'ביצה עלומה' }).first()
    await expect(found).toContainText('כבר 2 פעמים השבוע')
    await found.click()
    await expect(dialog.locator('.limit-tag')).toHaveText('כבר 2 פעמים השבוע')
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(planned).toHaveCount(3)

    // בשבוע שאחריו הספירה מתחילה מחדש
    await page.getByRole('button', { name: 'השבוע הבא' }).click()
    await page.locator('.day').nth(0).locator('.meal-row').filter({ hasText: 'ערב' }).click()
    await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
    await expect(dialog.locator('.meal-items .meal-item-name')).toHaveText(['ביצה עלומה'])
    await expect(dialog.locator('.limit-tag')).toHaveCount(0)
  },
)

test(
  'the weekly maximum is validated, saved and can be cleared',
  { tag: '@v2.23.0' },
  async ({ page }) => {
    await setUp(page, '1')
    const row = foodRow(page, 'ביצה עלומה')
    await expect(row).toContainText('עד פעם בשבוע')
    await row.getByRole('button', { name: /עריכ/ }).click()
    const editor = page.getByRole('dialog')
    await expect(editor.getByLabel(FIELD)).toHaveValue('1')
    await editor.getByLabel(FIELD).fill('0')
    await expect(editor.getByText('מספר שלם בין 1 ל-20, או ריק.')).toBeVisible()
    await editor.getByRole('button', { name: 'שמירה' }).click()
    await expect(editor).toBeVisible()
    await editor.getByLabel(FIELD).fill('')
    await editor.getByRole('button', { name: 'שמירה' }).click()
    await expect(editor).toBeHidden()
    await expect(row).toBeVisible()
    await expect(row).not.toContainText('בשבוע')
  },
)
