import { describe, expect, it } from 'vitest'
import type { Day, Food, NotificationPreferences } from '../data/types'
import { reminderLabels } from './labels'
import {
  daysToLoad,
  dueReminders,
  foodIdsIn,
  isDue,
  localNow,
  safeTimeZone,
  type PlannerReminderInput,
} from './reminders'

const notifications: NotificationPreferences = {
  push: true,
  email: false,
  timeZone: 'Asia/Jerusalem',
}

const foodById = new Map<string, Pick<Food, 'name' | 'prep'>>([
  ['stew', { name: 'תבשיל', prep: { activeMinutes: 20, cookMinutes: 40 } }],
  [
    'chicken',
    { name: 'עוף', prep: { activeMinutes: 10, advance: { kind: 'thaw', hoursBefore: 12 } } },
  ],
])

function day(date: string, meals: Day['meals']): Pick<Day, 'date' | 'meals'> {
  return { date, meals }
}

function input(days: Pick<Day, 'date' | 'meals'>[], extra: Partial<PlannerReminderInput> = {}) {
  return {
    plannerId: 'p1',
    plannerName: 'הבית',
    settings: { weekStartDay: 0 as const, snacksEnabled: false },
    days,
    foodById,
    labels: reminderLabels('הבית'),
    appUrl: 'https://example.com/app/',
    ...extra,
  }
}

// 2026-12-08 (שלישי) בירושלים, UTC+2
const at = (hhmm: string, date = '2026-12-08') => new Date(`${date}T${hhmm}:00+02:00`)

describe('time zones', () => {
  it('reads the local date and time', () => {
    expect(localNow(new Date('2026-12-08T22:30:00Z'), 'Asia/Jerusalem')).toEqual({
      date: '2026-12-09',
      minutes: 30,
    })
    expect(safeTimeZone('Not/AZone')).toBe('UTC')
    expect(safeTimeZone(undefined)).toBe('UTC')
  })

  it('is due only inside the window that ends now', () => {
    const now = { date: '2026-12-08', minutes: 18 * 60 }
    expect(isDue(now, '2026-12-08', 18 * 60)).toBe(true)
    expect(isDue(now, '2026-12-08', 18 * 60 - 14)).toBe(true)
    expect(isDue(now, '2026-12-08', 18 * 60 - 15)).toBe(false)
    expect(isDue(now, '2026-12-08', 18 * 60 + 1)).toBe(false)
    // חצות: התראה של אתמול ב-23:55 עדיין בחלון ב-00:05
    expect(isDue({ date: '2026-12-09', minutes: 5 }, '2026-12-08', 23 * 60 + 55)).toBe(true)
  })
})

describe('due reminders', () => {
  // ערב ב-19:00, תבשיל של שעה: מתחילים ב-18:00, ההתראה 10 דקות לפני
  const dinner = day('2026-12-08', {
    dinner: {
      items: [{ foodId: 'stew', name: 'תבשיל', categories: ['protein'] }],
      diners: 2,
      source: 'manual',
    },
  })

  it('reminds when it is time to start cooking', () => {
    const recipient = { uid: 'u1', notifications }
    expect(dueReminders(input([dinner]), recipient, at('17:49'))).toEqual([])
    const [r] = dueReminders(input([dinner]), recipient, at('17:52'))
    expect(r.title).toBe('מתחילים להכין: ערב')
    expect(r.body).toContain('תבשיל')
    expect(r.id).toBe('u1:p1-2026-12-08-dinner:2026-12-08')
  })

  it('uses the lead time from the calendar reminders', () => {
    const recipient = {
      uid: 'u1',
      notifications,
      reminders: { leadMinutes: 30, eveningTime: '21:00' },
    }
    expect(dueReminders(input([dinner]), recipient, at('17:32'))).toHaveLength(1)
  })

  it('reminds only the cook of the meal, and everyone when nobody cooks', () => {
    const cooked = day('2026-12-08', { dinner: { ...dinner.meals.dinner!, cook: 'u2' } })
    expect(dueReminders(input([cooked]), { uid: 'u1', notifications }, at('17:52'))).toEqual([])
    expect(dueReminders(input([cooked]), { uid: 'u2', notifications }, at('17:52'))).toHaveLength(1)
    // ברירת מחדל ליום ולארוחה
    const byDefault = input([dinner], {
      settings: { weekStartDay: 0, snacksEnabled: false, mealCooks: { '2': { dinner: 'u2' } } },
    })
    expect(dueReminders(byDefault, { uid: 'u1', notifications }, at('17:52'))).toEqual([])
  })

  it('reminds the evening before to thaw for a morning meal', () => {
    // עוף לצהריים של מחר ב-13:00: הפשרה ב-01:00 בלילה, ולכן תזכורת ב-21:00 הערב
    const lunch = day('2026-12-09', {
      lunch: {
        items: [{ foodId: 'chicken', name: 'עוף', categories: ['protein'] }],
        diners: 2,
        source: 'manual',
      },
    })
    const [r] = dueReminders(input([lunch]), { uid: 'u1', notifications }, at('21:03'))
    expect(r.title).toContain('הפשרה: עוף')
  })

  it('reminds to plan next week on the evening before it starts, if it is empty', () => {
    const recipient = { uid: 'u1', notifications: { ...notifications, weekPlan: true } }
    // 2026-12-12 שבת, והשבוע מתחיל בראשון
    const saturday = at('21:05', '2026-12-12')
    const [r] = dueReminders(input([]), recipient, saturday)
    expect(r.title).toBe('עוד לא תכננת את השבוע הבא')
    const planned = day('2026-12-15', { lunch: { ...dinner.meals.dinner! } })
    expect(dueReminders(input([planned]), recipient, saturday)).toEqual([])
    expect(dueReminders(input([]), recipient, at('21:05', '2026-12-11'))).toEqual([])
    expect(dueReminders(input([]), { uid: 'u1', notifications }, saturday)).toEqual([])
  })
})

// v2.7.1: הפונקציה קוראת רק את מה שצריך
describe('what the function reads', () => {
  const settings = { weekStartDay: 0 as const }
  const weekPlanner = { uid: 'u1', notifications: { ...notifications, weekPlan: true } }

  it('reads next week only when it is time to check if it is empty', () => {
    // רגיל: מאתמול עד מחרתיים, עם יום לכל כיוון בשביל אזורי הזמן
    expect(daysToLoad(at('12:00', '2026-12-10'), settings, [weekPlanner])).toEqual({
      from: '2026-12-08',
      to: '2026-12-13',
    })
    // מוצאי שבת בשעת הערב: עד סוף השבוע הבא
    expect(daysToLoad(at('21:05', '2026-12-12'), settings, [weekPlanner]).to).toBe('2026-12-21')
    // מי שלא ביקש תזכורת לשבוע הבא לא מרחיב את הטווח
    expect(daysToLoad(at('21:05', '2026-12-12'), settings, [{ uid: 'u2', notifications }]).to).toBe(
      '2026-12-15',
    )
  })

  it('reads only the foods in the meals', () => {
    const item = (foodId?: string) => ({ ...(foodId ? { foodId } : {}), name: 'x', categories: [] })
    const meal = (...items: ReturnType<typeof item>[]) => ({
      items,
      diners: 2,
      source: 'manual' as const,
    })
    const days = [
      day('2026-12-10', { dinner: meal(item('stew'), item()), lunch: meal(item('chicken')) }),
      day('2026-12-11', { dinner: meal(item('stew')) }),
    ]
    expect(foodIdsIn(days)).toEqual(['chicken', 'stew'])
    expect(foodIdsIn([])).toEqual([])
  })
})
