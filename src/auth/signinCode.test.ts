import { describe, expect, it } from 'vitest'
import {
  CODE_TTL_MS,
  DAILY_LIMIT,
  decideRequest,
  decideVerify,
  isCodeShaped,
  israelDay,
  normalizeEmail,
  RESEND_MS,
} from './signinCode'

const T = Date.UTC(2026, 11, 17, 10, 0, 0)

describe('decideRequest', () => {
  it('allows the first code of the day', () => {
    expect(decideRequest(undefined, T)).toEqual({ ok: true, day: '2026-12-17', dayCount: 1 })
  })

  it('asks to wait 30 seconds between codes', () => {
    const prev = { lastSentAt: T - 10_000, day: '2026-12-17', dayCount: 1 }
    expect(decideRequest(prev, T)).toEqual({ ok: false, reason: 'cooldown', retryAfterSec: 20 })
    expect(decideRequest(prev, T - 10_000 + RESEND_MS)).toMatchObject({ ok: true, dayCount: 2 })
  })

  it('stops after 20 codes a day, and starts again at midnight in Israel', () => {
    const prev = { lastSentAt: T - RESEND_MS, day: '2026-12-17', dayCount: DAILY_LIMIT }
    expect(decideRequest(prev, T)).toEqual({ ok: false, reason: 'daily-limit' })
    // 22:00 UTC is already the next day in Israel
    const nextDay = Date.UTC(2026, 11, 17, 22, 0, 0)
    expect(decideRequest(prev, nextDay)).toEqual({ ok: true, day: '2026-12-18', dayCount: 1 })
  })
})

describe('decideVerify', () => {
  const state = { codeHash: 'h', salt: 's', expiresAt: T + CODE_TTL_MS, attempts: 0 }

  it('accepts the right code before it expires', () => {
    expect(decideVerify(state, true, T)).toEqual({ result: 'ok' })
  })

  it('rejects an expired code even if it is right', () => {
    expect(decideVerify(state, true, T + CODE_TTL_MS + 1)).toEqual({ result: 'expired' })
  })

  it('counts wrong codes, and the sixth one deletes the code', () => {
    expect(decideVerify(state, false, T)).toEqual({ result: 'wrong', attemptsLeft: 5 })
    expect(decideVerify({ ...state, attempts: 4 }, false, T)).toEqual({
      result: 'wrong',
      attemptsLeft: 1,
    })
    expect(decideVerify({ ...state, attempts: 5 }, false, T)).toEqual({ result: 'too-many' })
  })

  it('has nothing to check when no code was sent or it was used', () => {
    expect(decideVerify(undefined, true, T)).toEqual({ result: 'no-code' })
    expect(decideVerify({ day: '2026-12-17', dayCount: 3 }, true, T)).toEqual({
      result: 'no-code',
    })
  })
})

describe('helpers', () => {
  it('normalizes emails and rejects bad ones', () => {
    expect(normalizeEmail('  Noa@Outlook.com ')).toBe('noa@outlook.com')
    expect(normalizeEmail('noa@outlook')).toBeUndefined()
    expect(normalizeEmail('a/b@c.com')).toBeUndefined()
    expect(normalizeEmail(5)).toBeUndefined()
  })

  it('accepts only 6 digits as a code', () => {
    expect(isCodeShaped('012345')).toBe(true)
    expect(isCodeShaped('12345')).toBe(false)
    expect(isCodeShaped('12345a')).toBe(false)
    expect(isCodeShaped(123456)).toBe(false)
  })

  it('uses the date in Israel', () => {
    expect(israelDay(Date.UTC(2026, 11, 17, 21, 59))).toBe('2026-12-17')
    expect(israelDay(Date.UTC(2026, 11, 17, 22, 0))).toBe('2026-12-18')
  })
})
