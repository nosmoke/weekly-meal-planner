import { expect, test, type Page } from '@playwright/test'
import { allowUser, DANA, goTo, GUY, invite, resetEmulators, signIn, signInToWeek } from './helpers'

// v1.10.0: מי מבשל

test.beforeEach(resetEmulators)

const WEEK_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']

function foodRow(page: Page, name: string) {
  return page
    .locator('.food-list li')
    .filter({ has: page.locator('.food-name', { hasText: name }) })
}

async function addFood(page: Page, name: string, cook: string) {
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('שם').fill(name)
  await dialog.getByRole('group', { name: 'קטגוריות' }).getByText('חלבון', { exact: true }).click()
  await dialog
    .getByRole('group', { name: 'מתאים לארוחות' })
    .getByText('ערב', { exact: true })
    .click()
  await dialog
    .getByRole('group', { name: 'מי יודע להכין' })
    .getByText(cook, { exact: true })
    .click()
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
}

test(
  'recommends only what the cook of each meal knows, and filters by cook',
  { tag: ['@v1.10.0', '@v1.10.1'] },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await allowUser(DANA.email)
    const link = await invite(page, DANA.email, 'צופה')
    const dana = await (await browser.newContext()).newPage()
    await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
    await dana.getByRole('button', { name: 'הצטרפות', exact: true }).click()
    await expect(dana.locator('.days')).toBeVisible()
    await dana.context().close()

    // מי יודע להכין, וסינון המאגר
    await goTo(page, '#/foods')
    await addFood(page, 'עוף של דנה', 'Dana')
    await addFood(page, 'בקר של גיא', 'Guy')
    await expect(foodRow(page, 'בקר של גיא')).toContainText('Guy')
    await page
      .locator('.filters')
      .getByRole('combobox', { name: 'מבשל' })
      .selectOption({ label: 'Dana' })
    await expect(foodRow(page, 'עוף של דנה')).toBeVisible()
    await expect(foodRow(page, 'בקר של גיא')).toHaveCount(0)
    // מאכל בלי סימון: כל אחד יכול
    await expect(foodRow(page, 'פסטה')).toBeVisible()

    // היום: דנה מבשלת בערב וגיא בצהריים (v1.10.1: לכל ארוחה), ובבוקר לא משנה
    // היום לפי השעון של הדפדפן (Asia/Jerusalem), ולא של Node, שרץ ב-UTC: סביב חצות הם שונים
    const todayName = WEEK_DAYS[await page.evaluate(() => new Date().getDay())]
    await goTo(page, '#/settings')
    const mealCooks = page.getByRole('group', { name: 'מי מבשל בכל ארוחה' })
    await mealCooks
      .getByRole('combobox', { name: `מי מבשל בערב של יום ${todayName}` })
      .selectOption({ label: 'Dana' })
    await mealCooks
      .getByRole('combobox', { name: `מי מבשל בצהריים של יום ${todayName}` })
      .selectOption({ label: 'Guy' })
    await page.getByRole('button', { name: 'שמירה' }).first().click()
    await expect(page.getByText('נשמר')).toBeVisible()

    await goTo(page, '#/')
    const meal = (m: string) => page.locator(`.day.today li[data-meal="${m}"]`)
    await expect(meal('dinner').locator('.cook-tag')).toHaveText('👩‍🍳 Dana')
    await expect(meal('lunch').locator('.cook-tag')).toHaveText('👩‍🍳 Guy')
    await expect(meal('breakfast').locator('.cook-tag')).toHaveCount(0)

    await meal('dinner').locator('.meal-row').click()
    const dialog = page.getByRole('dialog')
    const cookSelect = dialog.getByRole('combobox', { name: 'מי מבשל' })
    await expect(cookSelect).toContainText('ברירת מחדל (Dana)')
    for (let i = 0; i < 6; i++) {
      await dialog
        .getByRole('button', { name: /המלצה|הגרלה מחדש/ })
        .first()
        .click()
      await expect(dialog.locator('.meal-items')).toBeVisible()
      await expect(dialog.locator('.meal-items')).not.toContainText('בקר של גיא')
    }

    // "לא משנה" בארוחה הזו גובר על ברירת המחדל
    await cookSelect.selectOption({ label: 'לא משנה' })
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(meal('dinner').locator('.cook-tag')).toHaveCount(0)

    // סינון לפי גיא: רק הצהריים לא מעומעמים
    await page.getByRole('combobox', { name: 'מבשל', exact: true }).selectOption({ label: 'Guy' })
    await expect(meal('lunch')).not.toHaveClass(/other-cook/)
    await expect(meal('dinner')).toHaveClass(/other-cook/)
  },
)
