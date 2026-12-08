import { expect, test } from '@playwright/test'
import { GUY, goTo, resetEmulators, signInToWeek } from './helpers'

// v1.0.0: התקנה למסך הבית

test.beforeEach(resetEmulators)

test('offers to install when the browser allows it', { tag: '@v1.0.0' }, async ({ page }) => {
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  // בלי הצעה מהדפדפן (ולא באייפון) אין כרטיס התקנה
  await expect(page.getByRole('heading', { name: 'התקנה למסך הבית' })).toHaveCount(0)

  // הדפדפן מציע התקנה, והמשתמש מאשר
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
      prompt: () => Promise<void>
      userChoice: Promise<{ outcome: string }>
    }
    event.prompt = async () => {
      ;(window as unknown as { __prompted: boolean }).__prompted = true
    }
    event.userChoice = Promise.resolve({ outcome: 'accepted' })
    window.dispatchEvent(event)
  })
  const card = page.locator('.settings-card', { hasText: 'התקנה למסך הבית' })
  await card.getByRole('button', { name: 'התקנה', exact: true }).click()
  expect(await page.evaluate(() => (window as unknown as { __prompted: boolean }).__prompted)).toBe(
    true,
  )
  await expect(card).toHaveCount(0)
})

test('explains how to install on an iPhone', { tag: '@v1.0.0' }, async ({ browser }) => {
  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  })
  const page = await context.newPage()
  await signInToWeek(page, GUY.email, GUY.name)
  await goTo(page, '#/settings')
  await expect(page.getByText('הוספה למסך הבית')).toBeVisible()
  await context.close()
})
