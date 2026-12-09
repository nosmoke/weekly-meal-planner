import { expect, test } from '@playwright/test'
import { goTo, GUY, resetEmulators, serverField, signInToWeek, uidOf } from './helpers'

// v2.0.0: התראות בטלפון ובמייל

test.beforeEach(resetEmulators)

test(
  'turns email and next-week reminders on and off, each on its own',
  { tag: '@v2.0.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const card = page.locator('section.notification-settings')
    await expect(card.getByText('התראות בטלפון ובמייל')).toBeVisible()

    // פוש: בלי מפתח VAPID (כמו באמולטור) הבחירה נעולה, עם הסבר
    const push = card.getByRole('checkbox', { name: /התראה בטלפון/ })
    await expect(push).toBeDisabled()
    await expect(card.getByText('התראות בטלפון עוד לא הופעלו באפליקציה.')).toBeVisible()

    const email = card.getByRole('checkbox', { name: /מייל/ })
    await expect(card.getByText(`ל-${GUY.email}`)).toBeVisible()
    await email.check()
    await expect(card.getByText('נשמר')).toBeVisible()
    const uid = await uidOf(GUY.email)
    const path = `users/${uid}`
    await expect
      .poll(() => serverField(path, ['preferences', 'notifications', 'email']))
      .toEqual({ booleanValue: true })
    expect(await serverField(path, ['preferences', 'notifications', 'push'])).toEqual({
      booleanValue: false,
    })
    expect(await serverField(path, ['preferences', 'notifications', 'timeZone'])).toHaveProperty(
      'stringValue',
    )

    await card.getByRole('checkbox', { name: /לתכנן את השבוע הבא/ }).check()
    await expect
      .poll(() => serverField(path, ['preferences', 'notifications', 'weekPlan']))
      .toEqual({ booleanValue: true })

    // נשמר גם אחרי טעינה מחדש, וכיבוי חוזר
    await page.reload()
    await goTo(page, '#/settings')
    await expect(email).toBeChecked()
    await email.uncheck()
    await expect
      .poll(() => serverField(path, ['preferences', 'notifications', 'email']))
      .toEqual({ booleanValue: false })
  },
)
