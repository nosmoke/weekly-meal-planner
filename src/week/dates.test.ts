import { describe, expect, it } from 'vitest'
import {
  addDays,
  dayOfWeek,
  daysBetween,
  isISODate,
  startOfWeek,
  toISODate,
  weekDates,
} from './dates'

describe('dates', () => {
  it('formats local dates', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('knows the day of the week', () => {
    expect(dayOfWeek('2026-12-06')).toBe(0) // ראשון
    expect(dayOfWeek('2026-12-12')).toBe(6) // שבת
  })

  it('finds the start of the week for any start day', () => {
    // יום שלישי, 8 בדצמבר 2026
    expect(startOfWeek('2026-12-08', 0)).toBe('2026-12-06')
    expect(startOfWeek('2026-12-08', 1)).toBe('2026-12-07')
    expect(startOfWeek('2026-12-08', 6)).toBe('2026-12-05')
    expect(startOfWeek('2026-12-08', 2)).toBe('2026-12-08')
  })

  it('lists seven days of a week', () => {
    expect(weekDates('2026-12-06')).toEqual([
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ])
  })

  it('validates ISO dates', () => {
    expect(isISODate('2026-02-28')).toBe(true)
    expect(isISODate('2026-02-30')).toBe(false)
    expect(isISODate('26-2-1')).toBe(false)
  })

  it('counts days between dates, across daylight saving changes', () => {
    expect(daysBetween('2026-03-20', '2026-04-03')).toBe(14)
    expect(daysBetween('2026-10-20', '2026-10-27')).toBe(7)
  })
})
