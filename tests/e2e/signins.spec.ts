import { expect, test } from '@playwright/test'
import {
  DANA,
  GUY,
  goTo,
  makeAdmin,
  openMenu,
  resetEmulators,
  serverField,
  signInToWeek,
  uidOf,
} from './helpers'

// v1.6.0: מעקב כניסות לפי אימייל, רק למנהל (DESIGN §6.5)

test.beforeEach(resetEmulators)

test(
  'each opening of the app is counted once, and only the admin sees the count',
  { tag: '@v1.6.0' },
  async ({ page, browser }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    const guy = (await uidOf(GUY.email))!
    await expect.poll(() => serverField(`signins/${guy}`, ['count'])).toEqual({ integerValue: '1' })
    // רענון באותה לשונית לא נספר שוב
    await page.reload()
    await expect(page.locator('.days')).toBeVisible()
    await page.waitForTimeout(500)
    expect(await serverField(`signins/${guy}`, ['count'])).toEqual({ integerValue: '1' })

    // משתמש רגיל לא רואה את המסך ולא את הקישור
    await openMenu(page)
    await expect(page.getByRole('link', { name: 'כניסות' })).toHaveCount(0)
    await page.keyboard.press('Escape')

    // משתמש אחר נכנס פעמיים, בשתי לשוניות נפרדות
    for (let i = 0; i < 2; i++) {
      const other = await browser.newPage()
      await signInToWeek(other, DANA.email, DANA.name)
      const dana = (await uidOf(DANA.email))!
      await expect
        .poll(() => serverField(`signins/${dana}`, ['count']))
        .toEqual({ integerValue: String(i + 1) })
      await other.close()
    }

    // מנהל: קישור "כניסות" בתפריט, וטבלה לפי אימייל
    await makeAdmin(guy)
    const admin = await browser.newPage()
    await signInToWeek(admin, GUY.email, GUY.name)
    await expect.poll(() => serverField(`signins/${guy}`, ['count'])).toEqual({ integerValue: '2' })
    await openMenu(admin)
    await admin.getByRole('link', { name: 'כניסות' }).click()
    const table = admin.getByRole('table')
    await expect(admin.getByText('2 משתמשים · 4 כניסות')).toBeVisible()
    await expect(table.getByRole('row', { name: new RegExp(DANA.email) })).toContainText('2')
    await expect(table.getByRole('row', { name: new RegExp(GUY.email) })).toContainText('2')
    // הכי אחרון למעלה
    await expect(table.getByRole('row').nth(1)).toContainText(GUY.email)
    await admin.getByRole('button', { name: 'רענון' }).click()
    await expect(admin.getByText('2 משתמשים · 4 כניסות')).toBeVisible()
    await admin.close()

    // מי שאינו מנהל שמגיע לכתובת ישירות לא רואה כלום
    await goTo(page, '#/settings')
    await page.evaluate(() => (window.location.hash = '#/signins'))
    await expect(page.getByRole('table')).toHaveCount(0)
  },
)
