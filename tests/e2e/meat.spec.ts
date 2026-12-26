import { expect, test, type Page } from '@playwright/test'
import {
  allowUser,
  DANA,
  goTo,
  GUY,
  invite,
  planToday,
  resetEmulators,
  signIn,
  signInToWeek,
  todayMeal,
} from './helpers'

// v2.21.0: בשר לשבוע: אילו מנות בשר זמינות בכל שבוע (DESIGN §5.15)

test.beforeEach(resetEmulators)

// המאכלים במאגר הבסיסי שמסומנים "החלבון הוא בשר"
const MEAT = ['חזה עוף', 'שניצל', 'כרעיים עוף בתנור', 'קציצות בקר', 'בשר טחון ברוטב', 'שוקיים']

function card(page: Page) {
  return page.locator('section.week-meat')
}

/** בוחר בדיוק את מנות הבשר האלה לשבוע המוצג */
async function chooseMeat(page: Page, names: string[]) {
  await card(page).getByRole('button', { name: 'בחירת בשר' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'ניקוי הכול' }).click()
  const group = dialog.getByRole('group', { name: 'מנות בשר' })
  for (const name of names) await group.getByText(name, { exact: true }).click()
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
}

test(
  'the weekly recommendation uses only the meat that is available this week',
  { tag: '@v2.21.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    // בלי בחירה כל הבשר זמין
    await expect(card(page)).toContainText('כל מנות הבשר במאגר זמינות')

    await chooseMeat(page, ['שניצל'])
    await expect(card(page).locator('.week-meat-list li')).toHaveText(['שניצל'])
    await expect(card(page)).toContainText(`1 מתוך ${MEAT.length}`)

    await page.getByRole('button', { name: 'המלצה לשבוע' }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('בשר זמין השבוע: שניצל')).toBeVisible()
    await dialog.getByRole('button', { name: 'להמלצה' }).click()
    const preview = dialog.locator('.plan-preview')
    for (let i = 0; i < 4; i++) {
      await expect(preview).toBeVisible()
      const text = await preview.innerText()
      for (const other of MEAT.filter((m) => m !== 'שניצל')) expect(text).not.toContain(other)
      await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
    }
  },
)

test(
  'the choice is saved for its own week, and can be cancelled',
  { tag: '@v2.21.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await chooseMeat(page, [])
    await expect(card(page)).toContainText('שבוע בלי בשר.')

    await page.getByRole('button', { name: 'השבוע הבא' }).click()
    await expect(card(page)).toContainText('כל מנות הבשר במאגר זמינות')
    await page.getByRole('button', { name: 'השבוע הקודם' }).click()
    await expect(card(page)).toContainText('שבוע בלי בשר.')
    await page.reload()
    await expect(card(page)).toContainText('שבוע בלי בשר.')

    await card(page).getByRole('button', { name: 'בחירת בשר' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'ביטול הבחירה' }).click()
    await expect(card(page)).toContainText('כל מנות הבשר במאגר זמינות')
  },
)

test(
  'unavailable meat is marked in the meal editor and in the menu, and can still be added',
  { tag: '@v2.21.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await planToday(page, 'צהריים', ['שניצל'])
    await chooseMeat(page, ['חזה עוף'])
    await expect(card(page)).toContainText('בתפריט אבל לא זמין השבוע: שניצל')

    await todayMeal(page, 'ערב').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('חיפוש במאגר או שם חופשי').fill('קציצות בקר')
    const result = dialog.locator('.suggestions button', { hasText: 'קציצות בקר' }).first()
    await expect(result).toContainText('לא זמין השבוע')
    await result.click()
    await expect(dialog.locator('.meal-items .meal-item-name')).toContainText('לא זמין השבוע')
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(todayMeal(page, 'ערב')).toContainText('קציצות בקר')
  },
)

test(
  'a viewer sees the available meat and cannot change it',
  { tag: '@v2.21.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await chooseMeat(page, ['שניצל'])
    await allowUser(DANA.email)
    const link = await invite(page, DANA.email, 'צופה')
    await goTo(page, '#/')
    const dana = await (await browser.newContext()).newPage()
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await dana.getByRole('button', { name: 'הצטרפות', exact: true }).click()
    await expect(card(dana).locator('.week-meat-list li')).toHaveText(['שניצל'])
    await expect(card(dana).getByRole('button')).toHaveCount(0)

    // שינוי של הבעלים מגיע בזמן אמת
    await chooseMeat(page, ['חזה עוף'])
    await expect(card(dana).locator('.week-meat-list li')).toHaveText(['חזה עוף'])
  },
)
