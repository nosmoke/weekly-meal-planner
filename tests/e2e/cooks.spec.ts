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
  'recommends only what the cook of the day knows, and filters by cook',
  { tag: '@v1.10.0' },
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

    // דנה מבשלת היום, לפי ההגדרות
    const todayName = WEEK_DAYS[new Date().getDay()]
    await goTo(page, '#/settings')
    const dayCooks = page.getByRole('group', { name: 'מי מבשל בכל יום' })
    await dayCooks
      .getByRole('combobox', { name: todayName, exact: true })
      .selectOption({ label: 'Dana' })
    await page.getByRole('button', { name: 'שמירה' }).first().click()
    await expect(page.getByText('נשמר')).toBeVisible()

    await goTo(page, '#/')
    await expect(page.locator('.day.today .cook-badge')).toHaveText('👩‍🍳 Dana')
    await page.locator('.day.today .meal-row').filter({ hasText: 'ערב' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('combobox', { name: 'מי מבשל' })).toContainText('לפי היום (Dana)')
    for (let i = 0; i < 6; i++) {
      await dialog
        .getByRole('button', { name: /המלצה|הגרלה מחדש/ })
        .first()
        .click()
      await expect(dialog.locator('.meal-items')).toBeVisible()
      await expect(dialog.locator('.meal-items')).not.toContainText('בקר של גיא')
    }

    // מבשל אחר לארוחה הזו: מסומן בשבוע, ומעומעם בסינון לפי דנה
    await dialog.getByRole('combobox', { name: 'מי מבשל' }).selectOption({ label: 'Guy' })
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    const dinner = page.locator('.day.today li[data-meal="dinner"]')
    await expect(dinner.locator('.cook-tag')).toHaveText('👩‍🍳 Guy')
    await page.getByRole('combobox', { name: 'מבשל', exact: true }).selectOption({ label: 'Dana' })
    await expect(dinner).toHaveClass(/other-cook/)
    await expect(page.locator('.day.today li[data-meal="lunch"]')).not.toHaveClass(/other-cook/)
  },
)
