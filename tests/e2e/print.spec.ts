import { expect, test } from '@playwright/test'
import { GUY, planToday, resetEmulators, signInToWeek } from './helpers'

// v2.9.0: הדפסת התפריט השבועי (DESIGN §8.2)

test.beforeEach(resetEmulators)

test(
  'prints the week as one table, without the rest of the app',
  { tag: '@v2.9.0' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await planToday(page, 'ערב', ['פסטה', 'סלט ירקות'])

    // על המסך הטבלה להדפסה מוסתרת
    const sheet = page.getByTestId('print-sheet')
    await expect(sheet).toBeHidden()

    // הכפתור פותח את חלון ההדפסה של הדפדפן
    await page.evaluate(() => {
      const w = window as unknown as { printed: number }
      w.printed = 0
      window.print = () => void w.printed++
    })
    await page.getByRole('button', { name: 'הדפסה' }).click()
    expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1)

    // בהדפסה: רק הטבלה, עם שם הלוח, שבעה ימים ושורה לכל ארוחה
    await page.emulateMedia({ media: 'print' })
    await expect(sheet).toBeVisible()
    await expect(page.locator('#root')).toBeHidden()
    const table = sheet.getByRole('table')
    await expect(table.getByRole('columnheader')).toHaveCount(8)
    await expect(table.getByRole('rowheader')).toHaveText(['בוקר', 'צהריים', 'ערב'])
    await expect(sheet.getByRole('heading', { level: 1 })).toContainText('–')
    const dinner = table.getByRole('row', { name: /^ערב/ })
    await expect(dinner).toContainText('פסטה')
    await expect(dinner).toContainText('סלט ירקות')
    // מימין לשמאל
    expect(await sheet.evaluate((el) => getComputedStyle(el).direction)).toBe('rtl')

    // נכנס בעמוד A4 אחד
    const pdf = await page.pdf({ format: 'A4', landscape: true, preferCSSPageSize: true })
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []
    expect(pages).toHaveLength(1)
  },
)
