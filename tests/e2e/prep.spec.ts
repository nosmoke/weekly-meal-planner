import { expect, test, type Page } from '@playwright/test'
import { GUY, createPlanner, goTo, resetEmulators, signInToWeek, dayMenuItem } from './helpers'

// v1.7.0: זמני הכנה, לוח זמנים לארוחה, הכנה מוקדמת, ימים עם מעט זמן, ושאריות בהמלצה

test.beforeEach(resetEmulators)

type Prep = {
  active?: string
  cook?: string
  oven?: [temp: string, minutes: string]
  advance?: [kind: string, hours: string]
  yieldServings?: string
}

/** מוסיף מאכל חלבון לצהריים ולערב, עם זמני הכנה */
async function addFood(page: Page, name: string, prep: Prep) {
  await goTo(page, '#/foods')
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('שם').fill(name)
  await dialog.getByRole('group', { name: 'קטגוריות' }).getByText('חלבון', { exact: true }).click()
  const meals = dialog.getByRole('group', { name: 'מתאים לארוחות' })
  await meals.getByText('צהריים', { exact: true }).click()
  await meals.getByText('ערב', { exact: true }).click()
  if (prep.yieldServings) {
    await dialog.getByLabel('כמה מנות יוצאות מהכנה אחת').fill(prep.yieldServings)
  }
  if (prep.active) await dialog.getByLabel('הכנה (דקות)').fill(prep.active)
  if (prep.cook) await dialog.getByLabel('בישול (דקות)').fill(prep.cook)
  if (prep.oven) {
    await dialog.getByLabel('נכנס לתנור').check()
    await dialog.getByLabel('טמפרטורה (°C)').fill(prep.oven[0])
    await dialog.getByLabel('בתנור (דקות)').fill(prep.oven[1])
  }
  if (prep.advance) {
    await dialog.getByLabel('הכנה מוקדמת').selectOption({ label: prep.advance[0] })
    await dialog.getByLabel('כמה שעות מראש').fill(prep.advance[1])
  }
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
}

function dayMeal(page: Page, day: number, meal: string) {
  return page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: meal })
}

async function planMeal(page: Page, day: number, meal: string, foods: string[]) {
  await dayMeal(page, day, meal).click()
  const dialog = page.getByRole('dialog')
  for (const food of foods) {
    await dialog.locator('.combobox input').fill(food)
    await dialog.locator('.suggestions button', { hasText: food }).first().click()
  }
  return dialog
}

test(
  'schedules a meal backwards from the serving time, one oven temperature at a time',
  { tag: '@v1.7.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await createPlanner(page, 'זמנים', false)
    await addFood(page, 'עוף בתנור', { active: '15', oven: ['200', '60'] })
    await addFood(page, 'קישואים אפויים', { active: '10', oven: ['180', '30'] })
    await addFood(page, 'עדשים', { cook: '20', advance: ['השריה', '8'] })
    // נשמר במאגר ונטען מחדש בעריכה
    await page.getByLabel('חיפוש מאכל').fill('עוף בתנור')
    await page.locator('.food-list li').first().getByRole('button', { name: 'עריכה' }).click()
    await expect(page.getByRole('dialog').getByLabel('טמפרטורה (°C)')).toHaveValue('200')
    await page.getByRole('dialog').getByRole('button', { name: 'ביטול' }).click()
    await goTo(page, '#/')

    const dialog = await planMeal(page, 1, 'ערב', ['עוף בתנור', 'קישואים אפויים', 'עדשים'])
    await dialog.getByLabel('שעת הגשה').fill('19:30')
    const schedule = dialog.getByRole('group', { name: 'לוח זמנים' })
    // תנור: עוף 60 דק' ב-200 עד ההגשה, וקישואים 30 דק' ב-180 לפניו, עם ההכנה שלהם לפני כן
    await expect(schedule.locator('.schedule-steps li', { hasText: 'לתנור ב-200°' })).toContainText(
      '18:30',
    )
    await expect(schedule.locator('.schedule-steps li', { hasText: 'לתנור ב-180°' })).toContainText(
      '18:00',
    )
    await expect(schedule.locator('.schedule-steps li', { hasText: 'הגשה' })).toContainText('19:30')
    await expect(schedule).toContainText('מתחילים ב-17:50')
    await expect(schedule.locator('.schedule-advance')).toContainText(
      'השריה של עדשים: היום ב-11:30',
    )
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()

    // שעת ההגשה נשמרה, וההשריה מופיעה על היום
    await expect(page.locator('.day').nth(1).locator('.advance-tasks')).toContainText(
      '11:30 השריה: עדשים, לערב',
    )
    await dayMeal(page, 1, 'ערב').click()
    await expect(page.getByRole('dialog').getByLabel('שעת הגשה')).toHaveValue('19:30')
  },
)

test(
  'quick days pick quick dishes, from the day or the board settings',
  { tag: '@v1.7.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await createPlanner(page, 'זריז', false)
    await addFood(page, 'צלי', { active: '20', oven: ['160', '180'] })
    await addFood(page, 'חביתה', { active: '10' })
    await goTo(page, '#/')

    // סימון יום, וההמלצה לארוחה בוחרת רק את הזריז
    const day = page.locator('.day').nth(2)
    await (await dayMenuItem(day, 'מעט זמן')).click()
    await expect(await dayMenuItem(day, 'מעט זמן')).toHaveAttribute('aria-checked', 'true')
    await expect(day.locator('.quick-badge')).toBeVisible()
    await page.keyboard.press('Escape')
    for (let i = 0; i < 4; i++) {
      const dialog = await planMeal(page, 2, 'ערב', [])
      await dialog.getByRole('button', { name: /המלצה/ }).first().click()
      await expect(dialog.locator('.meal-items')).toContainText('חביתה')
      await expect(dialog.locator('.meal-items')).not.toContainText('צלי')
      await dialog.getByRole('button', { name: 'ביטול' }).click()
    }

    // v2.22.0: יום שכל הארוחות שלו קבועות בהגדרות: מסומן בשבוע, והכפתור שלו נעול
    await goTo(page, '#/settings')
    for (const meal of ['בוקר', 'צהריים', 'ערב']) {
      await page.getByLabel(`כמה זמן יש ל${meal} של יום שלישי`).selectOption({ label: 'מעט' })
    }
    await page.getByRole('button', { name: 'שמירה' }).first().click()
    await expect(page.getByText('נשמר')).toBeVisible()
    await goTo(page, '#/')
    const tuesday = page.locator('.day', { has: page.locator('h3', { hasText: 'שלישי' }) })
    await expect(tuesday.locator('.day-header .quick-badge')).toBeVisible()
    await expect(await dayMenuItem(tuesday, 'מעט זמן')).toBeDisabled()
  },
)

test(
  'a weekly recommendation plans the leftovers of the dishes it picks',
  { tag: '@v1.7.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await createPlanner(page, 'שאריות', false)
    await addFood(page, 'תבשיל', { yieldServings: '6' })
    await goTo(page, '#/')
    await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'להמלצה' }).click()
    const dialog = page.getByRole('dialog')
    // מאכל אחד שיוצאות ממנו 6 מנות: כל הכנה מאכילה עוד שתי ארוחות, ביומיים הבאים
    await expect(dialog.locator('.plan-preview')).toContainText('תבשיל (שאריות)')
    await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
    await expect(dialog).toBeHidden()
    // v2.12.1: השאריות לא באותו יום שבו מכינים, אלא ביום שאחריו
    await expect(dayMeal(page, 0, 'צהריים')).toContainText('תבשיל')
    await expect(page.locator('.day').nth(0)).not.toContainText('שאריות')
    await expect(page.locator('.day').nth(1)).toContainText('תבשיל (שאריות)')
    // v2.26.0: ולא שוב באותו יום
    await expect(dayMeal(page, 0, 'ערב')).toContainText('הוספה')
    await expect(
      page.locator('.day').nth(1).locator('.meal-row', { hasText: 'תבשיל' }),
    ).toHaveCount(1)
  },
)
