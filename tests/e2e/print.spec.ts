import { expect, test } from '@playwright/test'
import {
  GUY,
  goTo,
  planToday,
  resetEmulators,
  signInToWeek,
  todayMeal,
  ALL_MEALS,
  chooseShownMeals,
} from './helpers'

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

test(
  'every meal cell is at least 8 lines tall, with the cook at its bottom',
  { tag: '@v2.9.1' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    // מבשל נוסף, כדי שהמבשל יוצג
    await goTo(page, '#/settings')
    const guests = page.locator('.settings-card.guest-cooks')
    await guests.getByLabel('שם המבשל').fill('נועה')
    await guests.getByRole('button', { name: 'הוספה' }).click()
    await expect(guests.getByText('נועה')).toBeVisible()
    await goTo(page, '#/')
    await planToday(page, 'ערב', ['פסטה', 'סלט ירקות', 'חזה עוף'])
    await todayMeal(page, 'ערב').click()
    await page.getByRole('dialog').getByLabel('מי מבשל').selectOption({ label: 'נועה' })
    await page.getByRole('dialog').getByRole('button', { name: 'שמירה' }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)

    await page.emulateMedia({ media: 'print' })
    const sheet = page.getByTestId('print-sheet')
    await expect(sheet.locator('.print-cook', { hasText: 'נועה' })).toBeVisible()

    const cells = await sheet.locator('td.print-meal').evaluateAll((tds) =>
      tds.map((td) => {
        const line = parseFloat(getComputedStyle(td).fontSize) * 1.35
        const box = td.getBoundingClientRect()
        const cook = td.querySelector('.print-cook')?.getBoundingClientRect()
        return {
          lines: box.height / line,
          gap: cook ? box.bottom - cook.bottom : undefined,
        }
      }),
    )
    expect(cells).toHaveLength(21)
    for (const cell of cells) expect(cell.lines).toBeGreaterThanOrEqual(8)
    // המבשל בתחתית המשבצת, גם כשבשורה יש משבצת גבוהה יותר
    const withCook = cells.filter((c) => c.gap !== undefined)
    expect(withCook.length).toBeGreaterThan(0)
    for (const cell of withCook) expect(cell.gap!).toBeLessThan(10)

    // עדיין עמוד אחד
    const pdf = await page.pdf({ format: 'A4', landscape: true, preferCSSPageSize: true })
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).toHaveLength(1)
  },
)

test(
  'with snacks, every meal cell is at least 4 lines tall',
  { tag: '@v2.9.2' },
  async ({ page }) => {
    await signInToWeek(page, GUY.email, GUY.name)
    await goTo(page, '#/settings')
    const board = page.locator('.settings-card', {
      has: page.getByRole('heading', { name: 'הגדרות הלוח' }),
    })
    await chooseShownMeals(board, ALL_MEALS)
    await board.getByRole('button', { name: 'שמירה' }).click()
    await expect(board.getByText('נשמר')).toBeVisible()
    await goTo(page, '#/')
    await expect(page.locator('.days')).toBeVisible()

    await page.emulateMedia({ media: 'print' })
    const sheet = page.getByTestId('print-sheet')
    await expect(sheet.getByRole('rowheader')).toHaveCount(5)
    const lines = await sheet
      .locator('td.print-meal')
      .evaluateAll((tds) =>
        tds.map(
          (td) =>
            td.getBoundingClientRect().height / (parseFloat(getComputedStyle(td).fontSize) * 1.35),
        ),
      )
    expect(lines).toHaveLength(35)
    // ריקות: 4 שורות (ועוד הריווח), לא 6
    for (const n of lines) {
      expect(n).toBeGreaterThanOrEqual(4)
      expect(n).toBeLessThan(6)
    }
  },
)
