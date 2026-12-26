import { describe, expect, it } from 'vitest'
import {
  advanceFor,
  advanceTasks,
  formatTime,
  defaultTime,
  isQuick,
  maxMinutesOf,
  mealTime,
  parseTime,
  planSchedule,
  sanitizePrep,
  totalMinutes,
} from './prep'

describe('sanitizePrep', () => {
  it('keeps only valid fields', () => {
    expect(
      sanitizePrep({
        activeMinutes: 15,
        cookMinutes: 0,
        oven: { tempC: 180, minutes: 40 },
        advance: { kind: 'thaw', hoursBefore: 12 },
        extra: 1,
      }),
    ).toEqual({
      activeMinutes: 15,
      oven: { tempC: 180, minutes: 40 },
      advance: { kind: 'thaw', hoursBefore: 12 },
    })
    expect(sanitizePrep({ oven: { tempC: 900, minutes: 10 } })).toBeUndefined()
    expect(sanitizePrep({ advance: { kind: 'magic', hoursBefore: 2 } })).toBeUndefined()
    expect(sanitizePrep({ activeMinutes: 2.5 })).toBeUndefined()
    expect(sanitizePrep('x')).toBeUndefined()
  })
})

describe('totalMinutes and isQuick', () => {
  it('adds the hands-on, cooking and oven times', () => {
    expect(
      totalMinutes({ activeMinutes: 10, cookMinutes: 5, oven: { tempC: 200, minutes: 20 } }),
    ).toBe(35)
    expect(totalMinutes({ advance: { kind: 'soak', hoursBefore: 8 } })).toBeUndefined()
    expect(totalMinutes(undefined)).toBeUndefined()
  })

  it('treats a food without times as quick', () => {
    expect(isQuick({ prep: { activeMinutes: 20 } }, 30)).toBe(true)
    expect(isQuick({ prep: { activeMinutes: 20, cookMinutes: 20 } }, 30)).toBe(false)
    expect(isQuick({}, 30)).toBe(true)
  })
})

describe('times', () => {
  it('parses and formats, also across midnight', () => {
    expect(parseTime('19:30')).toBe(1170)
    expect(parseTime('24:00')).toBeUndefined()
    expect(formatTime(1170)).toBe('19:30')
    expect(formatTime(-60)).toBe('23:00')
  })
})

describe('time levels of a meal (v2.22.0)', () => {
  // 2026-12-20 הוא יום ראשון
  const sunday = '2026-12-20'
  const settings = { mealTimes: { '0-dinner': 'little' as const, '6-dinner': 'lots' as const } }
  const meal = { items: [], diners: 2, source: 'manual' as const }

  it('takes the meal first, then the day, then the board', () => {
    expect(mealTime(sunday, 'dinner', undefined, settings)).toBe('little')
    expect(mealTime(sunday, 'lunch', undefined, settings)).toBe('normal')
    expect(mealTime('2026-12-26', 'dinner', undefined, settings)).toBe('lots')
    expect(mealTime(sunday, 'lunch', { quick: true, meals: {} }, settings)).toBe('little')
    expect(
      mealTime(
        sunday,
        'dinner',
        { quick: true, meals: { dinner: { ...meal, time: 'lots' } } },
        settings,
      ),
    ).toBe('lots')
  })

  it('reads the old quick days as little time in every meal, until mealTimes is saved', () => {
    expect(defaultTime({ quickDays: [0] }, 0, 'breakfast')).toBe('little')
    expect(defaultTime({ quickDays: [0] }, 1, 'breakfast')).toBe('normal')
    expect(defaultTime({ quickDays: [0], mealTimes: {} }, 0, 'breakfast')).toBe('normal')
  })

  it('has a limit in minutes for little and normal, and none for lots', () => {
    expect(maxMinutesOf('little', {})).toBe(30)
    expect(maxMinutesOf('normal', {})).toBe(60)
    expect(maxMinutesOf('lots', { quickMaxMinutes: 5, normalMaxMinutes: 5 })).toBeUndefined()
    expect(maxMinutesOf('little', { quickMaxMinutes: 20 })).toBe(20)
    expect(maxMinutesOf('normal', { normalMaxMinutes: 90 })).toBe(90)
  })
})

describe('planSchedule', () => {
  const at = (s: ReturnType<typeof planSchedule>, name: string, kind: string) =>
    formatTime(s!.steps.find((x) => x.name === name && x.kind === kind)!.at)

  it('ends every dish at the serving time', () => {
    const s = planSchedule(
      [
        { name: 'אורז', prep: { activeMinutes: 5, cookMinutes: 20 } },
        { name: 'סלט', prep: { activeMinutes: 10 } },
        { name: 'לחם' },
      ],
      '19:00',
    )!
    expect(at(s, 'סלט', 'active')).toBe('18:50')
    expect(at(s, 'אורז', 'cook')).toBe('18:40')
    expect(at(s, 'אורז', 'active')).toBe('18:35')
    expect(formatTime(s.start)).toBe('18:35')
    expect(s.totalMinutes).toBe(25)
    expect(s.steps.at(-1)).toEqual({ at: 1140, kind: 'serve' })
  })

  it('puts dishes with different oven temperatures one after the other', () => {
    const s = planSchedule(
      [
        { name: 'עוף', prep: { activeMinutes: 10, oven: { tempC: 200, minutes: 60 } } },
        { name: 'תפוחי אדמה', prep: { activeMinutes: 10, oven: { tempC: 200, minutes: 40 } } },
        { name: 'עוגה', prep: { activeMinutes: 15, oven: { tempC: 170, minutes: 30 } } },
      ],
      '19:00',
    )!
    // 200 מעלות ארוך יותר, ולכן מסתיים בהגשה. העוף ותפוחי האדמה יחד
    expect(at(s, 'עוף', 'oven')).toBe('18:00')
    expect(at(s, 'תפוחי אדמה', 'oven')).toBe('18:20')
    // 170 מעלות לפני כן
    expect(at(s, 'עוגה', 'oven')).toBe('17:30')
    // מבשל אחד: ההכנות לא חופפות
    const active = s.steps
      .filter((x) => x.kind === 'active')
      .map((x) => [x.at, x.at + x.minutes!])
      .sort((a, b) => a[0] - b[0])
    for (let i = 1; i < active.length; i++)
      expect(active[i][0]).toBeGreaterThanOrEqual(active[i - 1][1])
    expect(formatTime(s.start)).toBe('17:15')
  })

  it('has nothing to plan without times or a valid serving time', () => {
    expect(planSchedule([{ name: 'לחם' }], '19:00')).toBeUndefined()
    expect(planSchedule([{ name: 'סלט', prep: { activeMinutes: 5 } }], 'later')).toBeUndefined()
  })
})

describe('advanceFor', () => {
  it('finds advance tasks, also on the day before', () => {
    expect(
      advanceFor(
        [
          { name: 'עוף', prep: { advance: { kind: 'thaw', hoursBefore: 24 } } },
          { name: 'חומוס', prep: { advance: { kind: 'soak', hoursBefore: 8 } } },
          { name: 'סלט' },
        ],
        '19:00',
      ),
    ).toEqual([
      { dayOffset: -1, at: 1140, kind: 'thaw', hoursBefore: 24, name: 'עוף' },
      { dayOffset: 0, at: 660, kind: 'soak', hoursBefore: 8, name: 'חומוס' },
    ])
  })
})

describe('advanceTasks', () => {
  it('puts each task on the day it should be done, sorted by time', () => {
    const foods = new Map([
      ['chicken', { prep: { advance: { kind: 'thaw' as const, hoursBefore: 24 } } }],
      ['beans', { prep: { advance: { kind: 'soak' as const, hoursBefore: 8 } } }],
      ['rice', { prep: { activeMinutes: 5 } }],
    ])
    const tasks = advanceTasks(
      [
        {
          date: '2026-12-10',
          meals: {
            dinner: {
              items: [
                { name: 'עוף', foodId: 'chicken', categories: [] },
                { name: 'אורז', foodId: 'rice', categories: [] },
              ],
              diners: 4,
              source: 'manual',
            },
            lunch: {
              items: [{ name: 'שעועית', foodId: 'beans', categories: [] }],
              diners: 4,
              source: 'manual',
              serveTime: '12:00',
            },
            breakfast: {
              items: [
                { name: 'עוף', foodId: 'chicken', leftoverFrom: '2026-12-09', categories: [] },
              ],
              diners: 2,
              source: 'manual',
            },
          },
        },
      ],
      foods,
    )
    expect(tasks.get('2026-12-09')?.map((t) => [t.name, t.at, t.mealType])).toEqual([
      ['עוף', 19 * 60, 'dinner'],
    ])
    expect(tasks.get('2026-12-10')?.map((t) => [t.name, t.at])).toEqual([['שעועית', 4 * 60]])
  })
})
