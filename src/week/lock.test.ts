import { describe, expect, it } from 'vitest'
import { isDayLocked, isPastWeek } from './lock'

// 2026-12-18 הוא יום שישי. שבוע שמתחיל בראשון מתחיל ב-2026-12-13
const TODAY = '2026-12-18'

describe('isPastWeek', () => {
  it('treats only days before the start of the current week as past', () => {
    expect(isPastWeek('2026-12-12', TODAY, 0)).toBe(true)
    expect(isPastWeek('2026-12-13', TODAY, 0)).toBe(false)
    expect(isPastWeek('2026-12-17', TODAY, 0)).toBe(false)
    expect(isPastWeek('2026-12-25', TODAY, 0)).toBe(false)
  })

  it('follows the week start day', () => {
    // שבוע שמתחיל בשבת: 2026-12-12
    expect(isPastWeek('2026-12-12', TODAY, 6)).toBe(false)
    expect(isPastWeek('2026-12-11', TODAY, 6)).toBe(true)
  })
})

describe('isDayLocked', () => {
  it('locks past weeks automatically, even without a document', () => {
    expect(isDayLocked('2026-12-10', undefined, TODAY, 0)).toBe(true)
    expect(isDayLocked('2026-12-10', {}, TODAY, 0)).toBe(true)
  })

  it('keeps a past day open after it was unlocked', () => {
    expect(isDayLocked('2026-12-10', { locked: false }, TODAY, 0)).toBe(false)
  })

  it('locks the current and future weeks only when asked', () => {
    expect(isDayLocked('2026-12-15', undefined, TODAY, 0)).toBe(false)
    expect(isDayLocked('2026-12-15', { locked: true }, TODAY, 0)).toBe(true)
    expect(isDayLocked('2026-12-30', { locked: false }, TODAY, 0)).toBe(false)
  })
})
