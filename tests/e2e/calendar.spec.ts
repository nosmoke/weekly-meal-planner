import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { GUY, goTo, planToday, resetEmulators, serverField, signInToWeek, uidOf } from './helpers'

// v1.8.0: ייצוא השבוע ליומן, עם התזכורות של המשתמש (DESIGN §5.6)

test.beforeEach(resetEmulators)

test(
  'exports the week to a calendar file with the reminders from the settings',
  { tag: '@v1.8.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    // בלי ארוחות אין מה לייצא
    await expect(page.getByRole('button', { name: 'ליומן' })).toHaveCount(0)

    await goTo(page, '#/settings')
    const card = page.locator('section.settings-card', { hasText: 'תזכורות ביומן' })
    await card.getByLabel('התראה לפני תחילת ההכנה (דקות)').fill('25')
    await card.getByLabel('תזכורת בערב להכנה בלילה או מוקדם בבוקר').fill('20:30')
    await card.getByRole('button', { name: 'שמירה' }).click()
    await expect(card.getByText('נשמר')).toBeVisible()
    const uid = (await uidOf(GUY.email))!
    await expect
      .poll(() => serverField(`users/${uid}`, ['preferences', 'reminders', 'leadMinutes']))
      .toEqual({ integerValue: '25' })

    await goTo(page, '#/')
    await planToday(page, 'ערב', ['פסטה'])
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'ליומן' }).click(),
    ])
    expect(download.suggestedFilename()).toMatch(/^menu-\d{4}-\d{2}-\d{2}\.ics$/)
    const ics = await readFile((await download.path())!, 'utf8')
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toMatch(/SUMMARY:ערב: [^\r\n]*פסטה/)
    expect(ics).toContain('TRIGGER:-PT25M')
    expect(ics).toMatch(/DTSTART:\d{8}T190000/)
  },
)
