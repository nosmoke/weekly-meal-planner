import { expect, test, type Page } from '@playwright/test'
import { allowUser, DANA, goTo, GUY, invite, resetEmulators, signIn, signInToWeek } from './helpers'

// v2.5.0: מבשלים בלי חשבון, חיבור לחשבון, וחבר שעוזב נשאר מבשל

test.beforeEach(resetEmulators)

function guestCard(page: Page) {
  return page.locator('.settings-card.guest-cooks')
}

function guestRow(page: Page, name: string) {
  return guestCard(page)
    .locator('.member-list li')
    .filter({ has: page.locator('strong', { hasText: name }) })
}

function foodRow(page: Page, name: string) {
  return page
    .locator('.food-list li')
    .filter({ has: page.locator('.food-name', { hasText: name }) })
}

async function addGuest(page: Page, name: string) {
  const card = guestCard(page)
  await card.getByLabel('שם המבשל').fill(name)
  await card.getByRole('button', { name: 'הוספה' }).click()
  await expect(guestRow(page, name)).toBeVisible()
}

async function addFoodFor(page: Page, food: string, cook: string) {
  await goTo(page, '#/foods')
  await page.getByRole('button', { name: 'הוספת מאכל' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('שם').fill(food)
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

async function joinAsDana(page: Page, browser: import('@playwright/test').Browser) {
  await allowUser(DANA.email)
  const link = await invite(page, DANA.email, 'צופה')
  const dana = await (await browser.newContext()).newPage()
  await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
  await dana.getByRole('button', { name: 'הצטרפות', exact: true }).click()
  await expect(dana.locator('.days')).toBeVisible()
  await dana.context().close()
}

test(
  'adds, renames and deletes a cook without an account',
  { tag: '@v2.5.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    await expect(guestCard(page)).toContainText('אין עדיין מבשלים בלי חשבון.')
    // בלי מבשלים נוספים אין טבלת מבשלים
    await expect(page.getByRole('group', { name: 'מי מבשל בכל ארוחה' })).toHaveCount(0)

    await addGuest(page, 'נועה')
    await expect(guestRow(page, 'נועה')).toContainText('בלי חשבון')
    // שם כפול נחסם
    await guestCard(page).getByLabel('שם המבשל').fill('Guy')
    await guestCard(page).getByRole('button', { name: 'הוספה' }).click()
    await expect(guestCard(page).getByText('כבר יש מבשל בשם הזה.')).toBeVisible()
    await guestCard(page).getByLabel('שם המבשל').fill('')

    // עכשיו יש שני מבשלים, אז אפשר לבחור מי מבשל
    await expect(
      page
        .getByRole('group', { name: 'מי מבשל בכל ארוחה' })
        .getByRole('combobox')
        .first()
        .locator('option', { hasText: 'נועה' }),
    ).toHaveCount(1)

    await guestRow(page, 'נועה').getByRole('button', { name: 'שינוי שם' }).click()
    await guestCard(page).getByLabel('שם חדש לנועה').fill('נועה הקטנה')
    await guestCard(page).getByRole('button', { name: 'שמירה' }).click()
    await expect(guestRow(page, 'נועה הקטנה')).toBeVisible()

    // מאכל שרק נועה יודעת להכין
    await addFoodFor(page, 'חביתה של נועה', 'נועה הקטנה')
    await expect(foodRow(page, 'חביתה של נועה')).toContainText('נועה הקטנה')

    // בארוחה אפשר לבחור את נועה כמבשלת
    await goTo(page, '#/')
    await page.locator('.day.today li[data-meal="dinner"] .meal-row').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('combobox', { name: 'מי מבשל' }).selectOption({ label: 'נועה הקטנה' })
    await dialog.getByRole('button', { name: 'שמירה' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.locator('.day.today li[data-meal="dinner"] .cook-tag')).toHaveText(
      '👩‍🍳 נועה הקטנה',
    )

    await goTo(page, '#/settings')
    await guestRow(page, 'נועה הקטנה').getByRole('button', { name: 'מחיקת נועה הקטנה' }).click()
    await guestCard(page).getByRole('button', { name: 'כן, למחוק' }).click()
    await expect(guestCard(page)).toContainText('אין עדיין מבשלים בלי חשבון.')
  },
)

test(
  'links a cook to an account, and keeps a member who leaves as a cook',
  { tag: '@v2.5.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    await addGuest(page, 'דני')
    await addFoodFor(page, 'שקשוקה של דני', 'דני')

    await joinAsDana(page, browser)
    await goTo(page, '#/settings')
    // לפני החיבור דנה מופיעה בנפרד
    await guestRow(page, 'דני')
      .getByRole('combobox', { name: 'לחבר את דני לחשבון' })
      .selectOption({ label: 'Dana' })
    await expect(guestRow(page, 'Dana')).toContainText('מחובר לחשבון של Dana')
    await expect(guestCard(page).locator('.member-list li')).toHaveCount(1)

    // הסימונים של דני עוברים לדנה
    await goTo(page, '#/foods')
    await expect(foodRow(page, 'שקשוקה של דני')).toContainText('Dana')
    const cookFilter = page.locator('.filters').getByRole('combobox', { name: 'מבשל' })
    await expect(cookFilter.locator('option', { hasText: 'Dana' })).toHaveCount(1)

    // דנה מוסרת מהלוח, ונשארת מבשלת בלי חשבון באותו שם
    await goTo(page, '#/settings')
    const sharing = page.locator('.settings-card.sharing')
    await sharing
      .locator('.member-list li', { hasText: 'Dana' })
      .getByRole('button', { name: 'הסרה' })
      .click()
    await expect(sharing.getByText('הוא יישאר מבשל בלי חשבון')).toBeVisible()
    await sharing.getByRole('button', { name: 'כן, להסיר' }).click()
    await expect(sharing.locator('.member-list li', { hasText: 'Dana' })).toHaveCount(0)
    await expect(guestRow(page, 'Dana')).toContainText('בלי חשבון')

    await goTo(page, '#/foods')
    await expect(foodRow(page, 'שקשוקה של דני')).toContainText('Dana')
  },
)

test('a member who leaves stays on as a cook', { tag: '@v2.5.0' }, async ({ page, browser }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await allowUser(DANA.email)
  const link = await invite(page, DANA.email, 'עורך')
  const dana = await (await browser.newContext()).newPage()
  await signIn(dana, DANA.email, DANA.name, link.split('/weekly-meal-planner/')[1])
  await dana.getByRole('button', { name: 'הצטרפות', exact: true }).click()
  await expect(dana.locator('.days')).toBeVisible()
  await addFoodFor(page, 'פשטידה של דנה', 'Dana')

  // דנה עוזבת בעצמה
  await goTo(dana, '#/settings')
  const sharing = dana.locator('.settings-card.sharing')
  await sharing.getByRole('button', { name: 'עזיבת הלוח' }).click()
  await sharing.getByRole('button', { name: 'כן, לעזוב' }).click()
  await expect(dana.locator('.settings-card.sharing')).toHaveCount(0)
  await dana.context().close()

  await goTo(page, '#/settings')
  await expect(guestRow(page, 'Dana')).toContainText('בלי חשבון')
  await goTo(page, '#/foods')
  await expect(foodRow(page, 'פשטידה של דנה')).toContainText('Dana')
})
