import { expect, test, type Page } from '@playwright/test'
import { gzipSync, strToU8, zipSync } from 'fflate'
import { goTo, GUY, resetEmulators, signInToWeek } from './helpers'

// v1.11.0: שיתוף מפפריקה באייפון דרך קיצור

test.beforeEach(resetEmulators)

/** מה שהקיצור מעתיק: קובץ הייצוא ב-Base64, עם שורה חדשה כל 76 תווים */
function shortcutClipboard(recipes: object[]): string {
  const zip = zipSync(
    Object.fromEntries(
      recipes.map((r, i) => [`recipe${i}.paprikarecipe`, gzipSync(strToU8(JSON.stringify(r)))]),
    ),
  )
  return (
    Buffer.from(zip)
      .toString('base64')
      .match(/.{1,76}/g)
      ?.join('\n') ?? ''
  )
}

async function runShortcut(page: Page, clipboard: string) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.evaluate((text) => navigator.clipboard.writeText(text), clipboard)
  await page.evaluate(() => (window.location.hash = '#/foods/paprika'))
}

test(
  'the Paprika shortcut opens the import with the recipes from the clipboard',
  { tag: '@v1.11.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await runShortcut(
      page,
      shortcutClipboard([{ uid: 'P-9', name: 'קציצות של סבתא', categories: ['בשר'] }]),
    )
    const dialog = page.getByRole('dialog', { name: 'ייבוא מפפריקה' })
    await expect(dialog.getByText('המתכונים מפפריקה מוכנים בלוח ההעתקה')).toBeVisible()
    // הכתובת נשארת של המאגר, כדי שרענון לא יפתח שוב
    expect(page.url()).toMatch(/#\/foods$/)

    await dialog.getByRole('button', { name: 'הדבקת המתכונים מהקיצור' }).click()
    await expect(dialog.getByLabel('בשר', { exact: true })).toHaveValue('protein')
    await dialog.getByRole('button', { name: 'ייבוא מתכון אחד' }).click()
    await expect(dialog.getByText('יובא מתכון אחד.')).toBeVisible()
    await dialog.locator('.modal-footer').getByRole('button', { name: 'סגירה' }).click()
    await expect(page.locator('.food-name', { hasText: 'קציצות של סבתא' })).toBeVisible()
  },
)

test(
  'explains a clipboard without a Paprika file, and shows how to set up the shortcut',
  { tag: '@v1.11.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await runShortcut(page, 'סתם טקסט')
    const dialog = page.getByRole('dialog', { name: 'ייבוא מפפריקה' })
    await dialog.getByRole('button', { name: 'הדבקת המתכונים מהקיצור' }).click()
    await expect(dialog.getByRole('alert')).toHaveText(/לא קובץ מפפריקה/)

    await dialog.getByText('שיתוף ישיר מפפריקה באייפון').click()
    await expect(dialog.getByLabel('הכתובת לקיצור')).toHaveValue(/#\/foods\/paprika$/)
    await expect(dialog.getByText('Base64 Encode')).toBeVisible()
    await goTo(page, '#/')
  },
)
