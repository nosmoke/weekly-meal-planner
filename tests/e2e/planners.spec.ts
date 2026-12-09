import { expect, test } from '@playwright/test'
import { createPlanner, goTo, GUY, resetEmulators, signInToWeek } from './helpers'

// v0.2.0: לוחות והגדרות לוח

test.beforeEach(resetEmulators)

test('creates more planners and switches between them', { tag: '@v0.2.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await createPlanner(page, 'ההורים', false)

  // הלוח החדש הופך לפעיל, עם מאגר ריק
  await expect(page.locator('.app-title-planner .planner-name')).toHaveText('ההורים')
  await goTo(page, '#/foods')
  await expect(page.getByText('המאגר של הלוח הזה ריק.')).toBeVisible()

  // v2.7.1: מעבר חזרה מהתפריט שנפתח משם הלוח בכותרת
  await expect(page.locator('.side-menu .planner-select')).toHaveCount(0)
  await page.locator('.planner-menu .day-menu-trigger').click()
  const switcher = page.getByRole('menu', { name: 'החלפת לוח' })
  await expect(switcher.getByRole('menuitemcheckbox', { name: 'ההורים' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await switcher.getByRole('menuitemcheckbox', { name: 'הלוח שלי' }).click()
  await expect(switcher).toHaveCount(0)
  await expect(page.locator('.app-title-planner .planner-name')).toHaveText('הלוח שלי')
  await goTo(page, '#/')
  await expect(page.locator('.days')).toBeVisible()
  await goTo(page, '#/foods')
  await expect(page.getByText('62 מאכלים')).toBeVisible()
})

test(
  'changes planner name, week start and default diners',
  { tag: '@v0.2.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const card = page.locator('.settings-card', {
      has: page.getByRole('heading', { name: 'הגדרות הלוח' }),
    })
    await card.getByLabel('שם הלוח').fill('הבית שלנו')
    await card.getByLabel('השבוע מתחיל ביום').selectOption({ label: 'שבת' })
    await card.getByRole('group', { name: 'סועדים בכל ארוחה' }).getByLabel('ערב').fill('4')
    await card.getByRole('button', { name: 'שמירה' }).click()
    await expect(card.getByText('נשמר')).toBeVisible()

    await expect(page.locator('.app-title-planner .planner-name')).toHaveText('הבית שלנו')
    await goTo(page, '#/')
    await expect(page.locator('.day h3').first()).toContainText('שבת')
    await page.locator('.day.today .meal-row').filter({ hasText: 'ערב' }).click()
    await expect(page.getByLabel('סועדים')).toHaveValue('4')
  },
)

test('validates planner settings', { tag: '@v0.2.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  const card = page.locator('.settings-card', {
    has: page.getByRole('heading', { name: 'הגדרות הלוח' }),
  })
  await card.getByLabel('שם הלוח').fill('')
  await expect(card.getByText(/שם הלוח צריך להכיל/)).toBeVisible()
  await card.getByLabel('שם הלוח').fill('בית')
  await card.getByRole('group', { name: 'סועדים בכל ארוחה' }).getByLabel('ערב').fill('99')
  await expect(card.getByText(/מספר הסועדים צריך להיות/)).toBeVisible()
  await card.getByRole('group', { name: 'סועדים בכל ארוחה' }).getByLabel('ערב').fill('')
  await expect(card.getByText(/מספר הסועדים צריך להיות/)).toBeVisible()
  await expect(card.getByRole('button', { name: 'שמירה' })).toBeDisabled()
})
