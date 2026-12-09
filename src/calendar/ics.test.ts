import { describe, expect, it } from 'vitest'
import type { Day, MealEntry } from '../data/types'
import { buildIcs, calendarEvents, escapeText, foldLine, type IcsInput } from './ics'

const labels: IcsInput['labels'] = {
  meal: {
    breakfast: 'בוקר',
    morningSnack: 'ביניים',
    lunch: 'צהריים',
    afternoonSnack: 'ביניים',
    dinner: 'ערב',
  },
  advance: { thaw: 'הפשרה', soak: 'השריה', marinate: 'מרינדה', other: 'אחר' },
  advanceSummary: (kind, name, meal) => `${kind}: ${name}, ל${meal}`,
  startCooking: 'מתחילים ב-',
  serve: 'הגשה',
  calendarName: 'התפריט',
}

const foods = new Map([
  ['chicken', { name: 'עוף', prep: { activeMinutes: 15, oven: { tempC: 200, minutes: 60 } } }],
  [
    'beans',
    {
      name: 'שעועית',
      prep: { cookMinutes: 30, advance: { kind: 'soak' as const, hoursBefore: 20 } },
    },
  ],
  ['meat', { name: 'בשר', prep: { advance: { kind: 'thaw' as const, hoursBefore: 10 } } }],
])

const day = (date: string, meals: Day['meals']) => ({ date, meals })

const input = (days: IcsInput['days'], dates: string[]): IcsInput => ({
  plannerId: 'p1',
  days,
  dates,
  foodById: foods,
  labels,
  now: new Date('2026-12-09T10:00:00Z'),
})

describe('calendarEvents', () => {
  it('starts a meal when its preparation starts, and alerts the lead time before', () => {
    const events = calendarEvents({
      ...input(
        [
          day('2026-12-10', {
            dinner: {
              items: [{ name: 'עוף', foodId: 'chicken', categories: [] }],
              diners: 2,
              source: 'manual',
              serveTime: '19:30',
            },
            lunch: { items: [], diners: 2, source: 'manual', skipped: true },
          }),
        ],
        ['2026-12-10'],
      ),
      reminders: { leadMinutes: 5, eveningTime: '21:00' },
    })
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      date: '2026-12-10',
      start: 18 * 60 + 15,
      minutes: 75 + 30,
      summary: 'ערב: עוף',
      alarmBefore: 5,
    })
    expect(events[0].description).toContain('18:30 עוף (60)')
  })

  it('assumes a preparation time when no dish has one (v2.3.0)', () => {
    const meal = (items: MealEntry['items']) =>
      day('2026-12-10', {
        dinner: { items, diners: 2, source: 'manual', serveTime: '19:00' },
      })
    const free = [{ name: 'פסטה', categories: [] }]
    // ברירת המחדל: 30 דקות
    const [event] = calendarEvents(input([meal(free)], ['2026-12-10']))
    expect(event).toMatchObject({ start: 18 * 60 + 30, alarmBefore: 10 })
    expect(event.description).toContain('מתחילים ב- 18:30')
    // מההגדרות
    const [custom] = calendarEvents({
      ...input([meal(free)], ['2026-12-10']),
      reminders: { leadMinutes: 5, eveningTime: '21:00', defaultPrepMinutes: 45 },
    })
    expect(custom.start).toBe(18 * 60 + 15)
    // הגדרה ישנה, בלי השדה: 30 דקות
    const [old] = calendarEvents({
      ...input([meal(free)], ['2026-12-10']),
      reminders: { leadMinutes: 5, eveningTime: '21:00' },
    })
    expect(old.start).toBe(18 * 60 + 30)
    // שאריות בלבד: לא מבשלים, רק מגישים
    const [leftovers] = calendarEvents(
      input(
        [meal([{ name: 'עוף', foodId: 'chicken', categories: [], leftoverFrom: '2026-12-09' }])],
        ['2026-12-10'],
      ),
    )
    expect(leftovers.start).toBe(19 * 60)
  })

  it('adds an event for each advance task, and moves a night alarm to the evening', () => {
    const events = calendarEvents(
      input(
        [
          day('2026-12-10', {
            // השריה 20 שעות לפני 13:00: אתמול ב-17:00, בשעות היום
            lunch: {
              items: [{ name: 'שעועית', foodId: 'beans', categories: [] }],
              diners: 2,
              source: 'manual',
            },
            // הפשרה 10 שעות לפני 09:00: ב-23:00 אתמול, אחרי שעת הערב
            breakfast: {
              items: [{ name: 'בשר', foodId: 'meat', categories: [] }],
              diners: 2,
              source: 'manual',
              serveTime: '09:00',
            },
          }),
          day('2026-12-11', {
            // הפשרה 10 שעות לפני 13:00: ב-03:00, תזכורת ב-21:00 של הערב הקודם
            lunch: {
              items: [{ name: 'בשר', foodId: 'meat', categories: [] }],
              diners: 2,
              source: 'manual',
            },
          }),
        ],
        ['2026-12-10', '2026-12-11'],
      ),
    )
    const advance = events.filter((e) => e.uid.includes('advance'))
    expect(advance.map((e) => [e.date, e.start, e.alarmBefore])).toEqual([
      ['2026-12-09', 17 * 60, 10],
      ['2026-12-09', 23 * 60, 120],
      ['2026-12-11', 3 * 60, 360],
    ])
    expect(advance[0].summary).toBe('השריה: שעועית, לצהריים')
  })
})

describe('buildIcs', () => {
  it('writes a valid calendar with CRLF lines, folded and escaped', () => {
    const ics = buildIcs(
      input(
        [
          day('2026-12-10', {
            dinner: {
              items: [{ name: 'עוף', foodId: 'chicken', categories: [] }],
              diners: 2,
              source: 'manual',
              note: 'אורחים, הרבה',
            },
          }),
        ],
        ['2026-12-10'],
      ),
    )
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(ics).toContain('DTSTART:20261210T174500')
    expect(ics).toContain('TRIGGER:-PT10M')
    expect(ics).toContain('UID:p1-2026-12-10-dinner@weekly-meal-planner')
    expect(ics).toContain('DTSTAMP:20261209T100000Z')
    expect(ics).toContain('אורחים\\, הרבה')
    for (const line of ics.split('\r\n'))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })

  it('escapes and folds without cutting a character', () => {
    expect(escapeText('a;b,c\\d\ne')).toBe('a\\;b\\,c\\\\d\\ne')
    const long = 'SUMMARY:' + 'א'.repeat(60)
    const folded = foldLine(long)
    expect(folded.split('\r\n ').join('')).toBe(long)
    for (const part of folded.split('\r\n'))
      expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75)
  })
})
