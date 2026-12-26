import { expect, test, type Page } from '@playwright/test'
import { goTo, GUY, resetEmulators, signInToWeek } from './helpers'

// v2.23.0: עד כמה פעמים בשבוע מכינים מאכל (DESIGN §5.16)

test.beforeEach(resetEmulators)

const FIELD = 'עד כמה פעמים בשבוע'

function foodRow(page: Page, name: string) {
  return page.locator('.food-list li', { has: page.locator('.food-name', { hasText: name }) })
}

/** ערב עם משבצת אחת, מסוג שאין במאגר הבסיסי, ומאכל אחד שמתאים לה */
async function setUp(page: Page, max: string, yieldServings = '') {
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

  await addFood(page, 'ביצה עלומה', max, yieldServings)
}

/** מאכל לערב, מסוג "אחר" */
async function addFood(page: Page, name: string, max = '', yieldServings = '') {
  await goTo(page, '#/foods')
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('שם').fill(name)
  await editor.getByRole('group', { name: 'קטגוריות' }).getByText('אחר', { exact: true }).click()
  await editor
    .getByRole('group', { name: 'מתאים לארוחות' })
    .getByText('ערב', { exact: true })
    .click()
  await editor.getByLabel(FIELD).fill(max)
  await editor.getByLabel('כמה מנות יוצאות מהכנה אחת').fill(yieldServings)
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

test('leftovers do not count toward the weekly maximum', { tag: '@v2.23.0' }, async ({ page }) => {
  await setUp(page, '1', '50')
  await goTo(page, '#/')
  await page.getByRole('button', { name: 'השבוע הבא' }).click()
  await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'להמלצה' }).click()
  // מכינים פעם אחת, והשאריות טובות ליומיים
  const eggs = dialog.locator('.plan-preview dd', { hasText: 'ביצה עלומה' })
  await expect(eggs).toHaveCount(3)
  await expect(eggs.filter({ hasText: 'שאריות' })).toHaveCount(2)
  await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
  await expect(dialog).toBeHidden()

  // הארוחה של השאריות: בלי הערה, אף שהמאכל כבר הוכן השבוע
  const dinner = (day: number) =>
    page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: 'ערב' })
  await dinner(1).click()
  await expect(dialog.locator('.meal-items .meal-item-name')).toContainText('ביצה עלומה')
  await expect(dialog.locator('.limit-tag')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'ביטול' }).click()

  // הכנה נוספת באותו שבוע: עם הערה
  await dinner(6).click()
  await dialog.getByLabel('חיפוש במאגר או שם חופשי').fill('ביצה עלומה')
  await expect(
    dialog.locator('.suggestions button', { hasText: 'ביצה עלומה' }).first(),
  ).toContainText('כבר בתפריט השבוע')
})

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

test(
  'dishes of a shared weekly limit are counted together',
  { tag: '@v2.23.0' },
  async ({ page }) => {
    await setUp(page, '')
    await addFood(page, 'מאפה ביצים')

    await goTo(page, '#/settings')
    const card = page.locator('.settings-card.week-limits')
    await card.getByRole('button', { name: 'הוספת מגבלה' }).click()
    await card.getByLabel('שם המגבלה').fill('ביצה')
    await card.getByLabel('עד כמה פעמים בשבוע, יחד').fill('3')
    const search = card.getByLabel('הוספת מאכל למגבלה')
    await search.fill('ביצה עלומה')
    await card.getByRole('button', { name: '+ ביצה עלומה' }).click()
    // מגבלה משותפת צריכה לפחות שני מאכלים
    await card.getByRole('button', { name: 'שמירה' }).click()
    await expect(card.getByText('בחרו לפחות שני מאכלים.')).toBeVisible()
    await search.fill('מאפה ביצים')
    await card.getByRole('button', { name: '+ מאפה ביצים' }).click()
    await card.getByRole('button', { name: 'שמירה' }).click()
    const saved = card.locator('.member-list li')
    await expect(saved).toContainText('ביצה: עד 3 פעמים בשבוע')
    await expect(saved).toContainText('ביצה עלומה, מאפה ביצים')

    // שמירה של הגדרות הלוח לא מוחקת את המגבלה
    const board = page.locator('.settings-card').first()
    await board.getByRole('button', { name: 'שמירה' }).click()
    await expect(board.getByText('נשמר')).toBeVisible()
    await goTo(page, '#/foods')
    await expect(foodRow(page, 'מאפה ביצים')).toContainText('ביצה: עד 3 פעמים בשבוע')

    await goTo(page, '#/')
    await page.getByRole('button', { name: 'השבוע הבא' }).click()
    await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'להמלצה' }).click()
    const eggs = dialog.locator('.plan-preview dd', { hasText: /ביצה עלומה|מאפה ביצים/ })
    for (let i = 0; i < 3; i++) {
      await expect(eggs).toHaveCount(3)
      await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
    }
    await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
    await expect(dialog).toBeHidden()

    // ארוחה נוספת באותו שבוע: שני המאכלים מסומנים
    await page.locator('.day').nth(6).locator('.meal-row').filter({ hasText: 'ערב' }).click()
    for (const name of ['ביצה עלומה', 'מאפה ביצים']) {
      await dialog.getByLabel('חיפוש במאגר או שם חופשי').fill(name)
      await expect(dialog.locator('.suggestions button', { hasText: name }).first()).toContainText(
        'ביצה: כבר 3 פעמים השבוע',
      )
    }
    await dialog.getByRole('button', { name: 'ביטול' }).click()

    await goTo(page, '#/settings')
    await card.getByRole('button', { name: 'עריכת המגבלה ביצה' }).click()
    await expect(card.getByLabel('עד כמה פעמים בשבוע, יחד')).toHaveValue('3')
    await card.getByRole('button', { name: 'ביטול' }).click()
    await card.getByRole('button', { name: 'מחיקת המגבלה ביצה' }).click()
    await card.getByRole('button', { name: 'כן, למחוק' }).click()
    await expect(card.getByText('אין עדיין מגבלות משותפות.')).toBeVisible()
  },
)
