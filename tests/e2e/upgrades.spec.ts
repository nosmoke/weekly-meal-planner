import { expect, test, type Page } from '@playwright/test'
import { GUY, goTo, resetEmulators, signInToWeek } from './helpers'

// v2.15.0: שדרוגים למנה. שיפודי פרגית עם טורטיה בערב הראשון, ולמחרת השאריות בלי

test.beforeEach(resetEmulators)

function dayMeal(page: Page, day: number, meal: string) {
  return page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: meal })
}

async function createFood(
  page: Page,
  name: string,
  category: string,
  options: { yieldServings?: string; upgrades?: string[] } = {},
) {
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('שם').fill(name)
  await dialog.getByRole('group', { name: 'קטגוריות' }).getByText(category).click()
  await dialog.getByRole('group', { name: 'מתאים לארוחות' }).getByText('ערב').click()
  if (options.yieldServings) {
    await dialog.getByLabel('כמה מנות יוצאות מהכנה אחת').fill(options.yieldServings)
  }
  const upgrades = dialog.getByRole('group', { name: 'שדרוגים' })
  for (const upgrade of options.upgrades ?? []) {
    await upgrades.getByLabel('הוספת שדרוג למנה').fill(upgrade)
    await upgrades.getByRole('button', { name: `+ ${upgrade}`, exact: true }).click()
    await expect(upgrades.getByRole('button', { name: `הסרת השדרוג ${upgrade}` })).toBeVisible()
  }
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
}

async function createSkewers(page: Page) {
  await goTo(page, '#/foods')
  await createFood(page, 'טורטיה', 'פחמימה')
  await createFood(page, 'שיפודי פרגית', 'חלבון', { yieldServings: '4', upgrades: ['טורטיה'] })
  await goTo(page, '#/')
}

test(
  'a dish comes with its upgrade one evening, and the leftovers come without it the next',
  { tag: '@v2.15.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await createSkewers(page)
    const dialog = page.getByRole('dialog')

    // ערב ראשון: השיפודים, והטורטיה מוצעת כשדרוג
    await dayMeal(page, 0, 'ערב').click()
    await dialog.locator('.combobox input').fill('שיפודי')
    await dialog.locator('.suggestions button', { hasText: 'שיפודי פרגית' }).first().click()
    await dialog.locator('.upgrades button', { hasText: 'טורטיה' }).click()
    await expect(dialog.locator('.meal-items li').filter({ hasText: 'טורטיה' })).toBeVisible()
    // כבר בארוחה, ולכן לא מוצעת שוב
    await expect(dialog.locator('.upgrades')).toHaveCount(0)
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    // 4 מנות שיפודים: 2 הערב, ו-2 שאריות למחר
    await expect(dayMeal(page, 0, 'ערב')).toContainText('שיפודי פרגית (4) + טורטיה')

    // ערב שני: השאריות לבד. השדרוג עדיין מוצע, אבל לא חובה
    await dayMeal(page, 1, 'ערב').click()
    await dialog.locator('.leftovers button', { hasText: 'שיפודי פרגית' }).click()
    await expect(dialog.locator('.upgrades button', { hasText: 'טורטיה' })).toBeVisible()
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(dayMeal(page, 1, 'ערב')).toContainText('שיפודי פרגית')
    await expect(dayMeal(page, 1, 'ערב')).not.toContainText('טורטיה')
  },
)

test(
  'the food editor of an upgrade lists the dishes it upgrades',
  { tag: '@v2.15.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await createSkewers(page)
    await goTo(page, '#/foods')
    await page.getByLabel('חיפוש מאכל').fill('טורטיה')
    await page
      .locator('.food-list li')
      .filter({ has: page.locator('.food-name', { hasText: 'טורטיה' }) })
      .first()
      .getByRole('button', { name: 'עריכה' })
      .click()
    await expect(page.getByRole('dialog')).toContainText('שדרוג של: שיפודי פרגית')
  },
)

test(
  'an upgrade made right from the dish is only an upgrade, and not offered alone',
  { tag: '@v2.16.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/foods')
    await page.getByRole('button', { name: 'הוספת מאכל' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('שם').fill('שיפודי פרגית')
    await dialog.getByRole('group', { name: 'קטגוריות' }).getByText('חלבון').click()
    await dialog.getByRole('group', { name: 'מתאים לארוחות' }).getByText('ערב').click()
    // הטורטיה עוד לא במאגר: יוצרים אותה כאן, כפחמימה
    const upgrades = dialog.getByRole('group', { name: 'שדרוגים' })
    await upgrades.getByLabel('הוספת שדרוג למנה').fill('טורטיה')
    await expect(upgrades).toContainText('שדרוג חדש: טורטיה')
    await upgrades
      .getByRole('list', { name: 'סוג השדרוג החדש' })
      .getByRole('button', { name: '+ פחמימה' })
      .click()
    await expect(upgrades.getByRole('button', { name: 'הסרת השדרוג טורטיה' })).toBeVisible()
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()

    // במאגר היא מסומנת "שדרוג", ובעורך שלה "רק כשדרוג למנה" מסומן ואין ארוחות
    await page.getByLabel('חיפוש מאכל').fill('טורטיה')
    const row = page
      .locator('.food-list li')
      .filter({ has: page.locator('.food-name', { hasText: 'טורטיה' }) })
    await expect(row.locator('.tag', { hasText: 'שדרוג' })).toBeVisible()
    await row.getByRole('button', { name: 'עריכה' }).click()
    await expect(dialog.getByLabel('רק כשדרוג למנה')).toBeChecked()
    await expect(dialog.getByRole('group', { name: 'מתאים לארוחות' })).toHaveCount(0)
    await expect(dialog).toContainText('שדרוג של: שיפודי פרגית')
    await dialog.getByRole('button', { name: 'ביטול' }).click()
    await expect(dialog).toBeHidden()
    await goTo(page, '#/')

    // בארוחה: לא מוצעת לבד בפחמימות, אבל מוצעת ליד השיפודים
    await dayMeal(page, 0, 'ערב').click()
    await dialog
      .getByRole('button', { name: /פחמימה/ })
      .first()
      .click()
    await expect(dialog.locator('.suggestions')).not.toContainText('טורטיה')
    await dialog.getByRole('button', { name: 'הכול' }).click()
    await dialog.locator('.combobox input').fill('שיפודי')
    await dialog.locator('.suggestions button', { hasText: 'שיפודי פרגית' }).first().click()
    await dialog.locator('.upgrades button', { hasText: 'טורטיה' }).click()
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(dayMeal(page, 0, 'ערב')).toContainText('שיפודי פרגית + טורטיה')
  },
)
