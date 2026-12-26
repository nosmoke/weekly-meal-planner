import { expect, test, type Page } from '@playwright/test'
import { GUY, createPlanner, goTo, resetEmulators, seedSettings, signInToWeek } from './helpers'

// v2.24.0: סועדים בשמות, מי אוהב מה, ומנה שמפוצלת בין סועדים (DESIGN §5.17, §5.18)

test.beforeEach(resetEmulators)

const card = (page: Page) => page.locator('.settings-card.diners-settings')
const eats = (page: Page, name: string, meal: string) =>
  card(page).getByRole('checkbox', { name: `${name} ב${meal}`, exact: true })

async function addDiners(page: Page, names: string[]) {
  await goTo(page, '#/settings')
  for (const name of names) {
    await card(page).getByLabel('שם הסועד').fill(name)
    await card(page).getByRole('button', { name: 'הוספה', exact: true }).click()
    await expect(card(page).locator('.member-list strong', { hasText: name })).toBeVisible()
  }
}

/** חלבון לערב, שמי שברשימה אוהב. בלי שמות: מתאים לכולם */
async function addDinner(page: Page, name: string, likedBy: string[], minutes?: string) {
  await goTo(page, '#/foods')
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('שם').fill(name)
  await dialog.getByRole('group', { name: 'קטגוריות' }).getByText('חלבון', { exact: true }).click()
  await dialog
    .getByRole('group', { name: 'מתאים לארוחות' })
    .getByText('ערב', { exact: true })
    .click()
  const fans = dialog.getByRole('group', { name: 'מי אוהב לאכול' })
  for (const diner of likedBy) await fans.getByText(diner, { exact: true }).click()
  if (minutes) await dialog.getByLabel('הכנה (דקות)', { exact: true }).fill(minutes)
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
}

const dinner = (page: Page, day: number) =>
  page.locator('.day').nth(day).locator('.meal-row').filter({ hasText: 'ערב' })

test(
  'names replace the saved number of diners, and set who eats each meal',
  { tag: '@v2.24.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await seedSettings(GUY.email, {
      mealDiners: {
        mapValue: {
          fields: {
            breakfast: { integerValue: '2' },
            lunch: { integerValue: '2' },
            dinner: { integerValue: '3' },
          },
        },
      },
    })
    await goTo(page, '#/settings')
    await expect(card(page)).toContainText('אין עדיין סועדים ברשימה')
    await expect(page.locator('.meal-diners')).toBeVisible()

    // חבר בלוח נוסף בלחיצה, ומחליף סועד אחד בלי שם בכל ארוחה
    await card(page).getByRole('button', { name: '+ Guy' }).click()
    const guests = (meal: string) =>
      card(page)
        .getByRole('group', { name: `אורחים: ${meal}`, exact: true })
        .locator('output')
    await expect(guests('צהריים')).toHaveText('1')
    await expect(guests('ערב')).toHaveText('2')
    await expect(page.locator('.meal-diners')).toBeHidden()

    await addDiners(page, ['נועה'])
    await expect(guests('צהריים')).toHaveText('0')
    await expect(guests('ערב')).toHaveText('1')
    // שם כפול נחסם
    await card(page).getByLabel('שם הסועד').fill('נועה')
    await card(page).getByRole('button', { name: 'הוספה', exact: true }).click()
    await expect(card(page).getByText('כבר יש סועד בשם הזה.')).toBeVisible()

    await eats(page, 'נועה', 'בוקר').uncheck()
    await expect(eats(page, 'נועה', 'בוקר')).not.toBeChecked()
    // שמירת הגדרות הלוח לא דורסת את הסועדים
    const board = page.locator('.settings-card').first()
    await board.getByRole('button', { name: 'שמירה' }).click()
    await expect(board.getByText('נשמר', { exact: true })).toBeVisible()
    await page.reload()
    await expect(eats(page, 'נועה', 'צהריים')).toBeChecked()
    await expect(eats(page, 'נועה', 'בוקר')).not.toBeChecked()
    await expect(guests('ערב')).toHaveText('1')

    // שינוי שם ומחיקה. כשהרשימה מתרוקנת חוזרים למספרים
    await card(page).getByRole('button', { name: 'שינוי השם של נועה' }).click()
    await card(page).getByLabel('שם חדש לנועה').fill('נועה הקטנה')
    await card(page).getByRole('button', { name: 'שמירה' }).click()
    await expect(eats(page, 'נועה הקטנה', 'ערב')).toBeChecked()
    for (const name of ['נועה הקטנה', 'Guy']) {
      await card(page)
        .getByRole('button', { name: `מחיקת ${name}` })
        .click()
      await card(page).getByRole('button', { name: 'כן, למחוק' }).click()
    }
    await expect(page.locator('.meal-diners')).toBeVisible()
  },
)

test(
  'the weekly recommendation follows who eats each meal, and can be changed before it',
  { tag: '@v2.24.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await createPlanner(page, 'סועדים', false)
    await addDiners(page, ['גיא', 'נועה'])
    await addDinner(page, 'סטייק', ['גיא'])
    await addDinner(page, 'פשטידה', ['גיא', 'נועה'])
    await expect(page.locator('.food-list li', { hasText: 'סטייק' })).toContainText('😋 גיא')
    await goTo(page, '#/')

    await page.getByRole('button', { name: 'המלצה לשבוע' }).click()
    const dialog = page.getByRole('dialog')
    const cell = (day: number) =>
      dialog.locator('.diners-plan tbody tr').nth(day).locator('td').nth(2).locator('.eaters-cell')
    // ברירת המחדל מההגדרות
    await expect(cell(0)).toHaveText('כולם')
    // ביום הראשון רק גיא
    await cell(0).click()
    const picker = dialog.locator('.eaters-row')
    await picker.getByRole('button', { name: 'נועה', exact: true }).click()
    await expect(cell(0)).toHaveText('גיא')
    await cell(0).click()
    await expect(picker).toHaveCount(0)
    // ביום השני הארוחה לא רלוונטית
    await dialog
      .locator('.diners-plan tbody tr')
      .nth(1)
      .locator('td')
      .nth(2)
      .getByRole('button', { name: /^לא רלוונטית/ })
      .click()
    await expect(cell(1)).toHaveText('אף אחד')

    await dialog.getByRole('button', { name: 'להמלצה' }).click()
    const days = dialog.locator('.plan-preview > li')
    let sawSteak = false
    for (let i = 0; i < 12; i++) {
      await expect(days.nth(2)).toContainText('פשטידה')
      // הסטייק רק כשנועה לא אוכלת
      for (const day of [1, 2, 3, 4, 5, 6]) await expect(days.nth(day)).not.toContainText('סטייק')
      sawSteak ||= ((await days.nth(0).textContent()) ?? '').includes('סטייק')
      await dialog.getByRole('button', { name: 'הגרלה מחדש' }).click()
    }
    expect(sawSteak).toBe(true)
    await dialog.getByRole('button', { name: 'שמירת ההמלצה' }).click()
    await expect(dialog).toBeHidden()

    await expect(dinner(page, 0).locator('.diners-badge')).toHaveText('גיא')
    await expect(dinner(page, 2).locator('.diners-badge')).toHaveCount(0)
    await expect(dinner(page, 1)).toContainText('לא רלוונטית')

    // בעורך הארוחה: הסועדים שנשמרו, והערה כשמישהו לא אוהב את המאכל
    await dinner(page, 2).click()
    const who = dialog.getByRole('group', { name: 'מי אוכל', exact: true })
    await expect(who.getByRole('button', { name: 'נועה', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await dialog.locator('.combobox input').fill('סטייק')
    await dialog.locator('.suggestions button', { hasText: 'סטייק' }).first().click()
    await expect(dialog.locator('.meal-items li', { hasText: 'סטייק' })).toContainText(
      'לא מתאים לנועה',
    )
  },
)

test(
  'splits a dish between diners when the time allows it',
  { tag: '@v2.24.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await createPlanner(page, 'פיצול', false)
    await addDiners(page, ['גיא', 'נועה'])
    await addDinner(page, 'סטייק', ['גיא'], '25')
    await addDinner(page, 'טופו', ['נועה'], '25')
    await goTo(page, '#/')

    await dinner(page, 3).click()
    const dialog = page.getByRole('dialog')
    const items = dialog.locator('.meal-items li')
    // 50 דקות: לא נכנס ב"מעט"
    await dialog.getByLabel('כמה זמן יש להכין').selectOption({ label: 'מעט' })
    await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
    await expect(dialog.getByText('אין במאגר מאכלים שמתאימים', { exact: false })).toBeVisible()
    await expect(items).toHaveCount(0)
    await dialog.getByLabel('כמה זמן יש להכין').selectOption({ label: 'רגיל' })
    await dialog.getByRole('button', { name: 'המלצה', exact: true }).click()
    await expect(items).toHaveCount(2)
    const steak = items.filter({ hasText: 'סטייק' })
    const tofu = items.filter({ hasText: 'טופו' })
    await expect(steak.locator('.item-who')).toContainText('לגיא')
    await expect(tofu.locator('.item-who')).toContainText('לנועה')
    await expect(steak.getByRole('spinbutton')).toHaveValue('1')

    // אורח מצטרף לאחת המנות, והמנות מתעדכנות
    const who = dialog.getByRole('group', { name: 'מי אוכל', exact: true })
    await who.getByRole('button', { name: /^עוד אחד/ }).click()
    await expect(items.locator('.item-who', { hasText: 'אורח' })).toHaveCount(1)
    // בלי הטופו נועה נשארת בלי מאכל
    await tofu.getByRole('button', { name: 'הסרת טופו' }).click()
    await expect(dialog.getByText('אין מאכל מתאים לנועה', { exact: false })).toBeVisible()
    // מאכל מאותו סוג שמוסיפים הוא בשביל מי שחסר לו
    await dialog.locator('.combobox input').fill('טופו')
    await dialog.locator('.suggestions button', { hasText: 'טופו' }).first().click()
    await expect(tofu.locator('.item-who')).toContainText('לנועה')
    // גם האורח מקבל מאכל
    await expect(items.locator('.item-who', { hasText: 'אורח' })).toHaveCount(1)
    await expect(dialog.getByText('אין מאכל מתאים ל', { exact: false })).toBeHidden()
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(dinner(page, 3)).toContainText('(לנועה')

    // שינוי ידני של בשביל מי המאכל
    await dinner(page, 3).click()
    await steak.locator('.item-who').click()
    await steak.getByRole('button', { name: 'נועה', exact: true }).click()
    await expect(steak).toContainText('לא מתאים לנועה')
  },
)

test('a meal saved with only a number keeps it', { tag: '@v2.24.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await dinner(page, 4).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('.combobox input').fill('עוף')
  await dialog.locator('.suggestions button').first().click()
  await dialog.getByLabel('סועדים', { exact: true }).fill('5')
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()

  await addDiners(page, ['גיא', 'נועה'])
  await goTo(page, '#/')
  await expect(dinner(page, 4).locator('.diners-badge')).toHaveText('5 סועדים')
  await dinner(page, 4).click()
  const who = dialog.getByRole('group', { name: 'מי אוכל', exact: true })
  await expect(who.locator('output')).toHaveText('5')
  // כל שם מחליף סועד אחד בלי שם
  await who.getByRole('button', { name: 'גיא', exact: true }).click()
  await expect(who.locator('output')).toHaveText('4')
  await dialog.getByRole('button', { name: 'שמירה' }).click()
  await expect(dialog).toBeHidden()
  await expect(dinner(page, 4).locator('.diners-badge')).toHaveText('גיא +4')
})
