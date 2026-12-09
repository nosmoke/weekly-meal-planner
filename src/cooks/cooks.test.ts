import { describe, expect, it } from 'vitest'
import {
  ANY_COOK,
  canCook,
  canonicalCook,
  cookAccount,
  cookFor,
  cookName,
  cookOptions,
  defaultCook,
  guestForLeavingMember,
  newGuestCookId,
} from './cooks'

describe('cooks', () => {
  const settings = { mealCooks: { '2': { lunch: 'dana', dinner: 'yossi' }, '5': { lunch: '' } } }

  it('finds the default cook of each meal on each weekday', () => {
    expect(defaultCook(settings, 2, 'lunch')).toBe('dana')
    expect(defaultCook(settings, 2, 'dinner')).toBe('yossi')
    expect(defaultCook(settings, 2, 'breakfast')).toBeUndefined()
    expect(defaultCook(settings, 5, 'lunch')).toBeUndefined()
    expect(defaultCook({}, 2, 'lunch')).toBeUndefined()
  })

  it('prefers the cook chosen for the meal, and "any" clears the default', () => {
    // 2026-12-08 הוא יום שלישי (2)
    expect(cookFor('2026-12-08', 'lunch', undefined, settings)).toBe('dana')
    expect(cookFor('2026-12-08', 'dinner', undefined, settings)).toBe('yossi')
    expect(cookFor('2026-12-08', 'lunch', { cook: 'yossi' }, settings)).toBe('yossi')
    expect(cookFor('2026-12-08', 'lunch', { cook: ANY_COOK }, settings)).toBeUndefined()
    expect(cookFor('2026-12-09', 'lunch', undefined, settings)).toBeUndefined()
  })

  it('treats a food with no cooks as something anyone can make', () => {
    expect(canCook({}, 'dana')).toBe(true)
    expect(canCook({ cooks: [] }, 'dana')).toBe(true)
    expect(canCook({ cooks: ['yossi'] }, 'dana')).toBe(false)
    expect(canCook({ cooks: ['yossi'] }, undefined)).toBe(true)
  })

  it('lists every member by name', () => {
    const options = cookOptions({
      memberIds: ['b', 'a'],
      memberInfo: {
        a: { displayName: 'אבי', email: 'a@x' },
        b: { displayName: 'בתיה', email: 'b@x' },
      },
    })
    expect(options.map((o) => o.name)).toEqual(['אבי', 'בתיה'])
  })

  describe('cooks without an account (v2.5.0)', () => {
    const planner = {
      memberIds: ['a', 'c'],
      memberInfo: {
        a: { displayName: 'אבי', email: 'a@x' },
        c: { displayName: 'כנרת', email: 'c@x' },
      },
      settings: {
        guestCooks: {
          g_kid: { name: 'נועה' },
          g_linked: { name: 'כני', uid: 'c' },
          b: { name: 'בתיה' },
        },
        mealCooks: { '2': { lunch: 'c' } },
      },
    }

    it('lists guests once, and members who are not linked to a guest', () => {
      expect(cookOptions(planner)).toEqual([
        { id: 'a', name: 'אבי', hasAccount: true },
        { id: 'b', name: 'בתיה', hasAccount: false },
        { id: 'g_linked', name: 'כנרת', hasAccount: true },
        { id: 'g_kid', name: 'נועה', hasAccount: false },
      ])
    })

    it('shows the account name of a linked guest, and the saved name otherwise', () => {
      expect(cookName(planner, 'g_linked')).toBe('כנרת')
      expect(cookName(planner, 'g_kid')).toBe('נועה')
      expect(cookName(planner, 'b')).toBe('בתיה')
      expect(cookName(planner, 'gone')).toBe('?')
    })

    it('sends reminders to the linked account only', () => {
      expect(cookAccount(planner.settings, 'g_linked')).toBe('c')
      expect(cookAccount(planner.settings, 'a')).toBe('a')
      expect(cookAccount(planner.settings, 'g_kid')).toBe('g_kid')
    })

    it('treats a linked member as the guest, also in older marks', () => {
      expect(canonicalCook(planner.settings, 'c')).toBe('g_linked')
      expect(canonicalCook(planner.settings, 'a')).toBe('a')
      expect(cookFor('2026-12-08', 'lunch', undefined, planner.settings)).toBe('g_linked')
      expect(cookFor('2026-12-08', 'dinner', { cook: 'c' }, planner.settings)).toBe('g_linked')
    })

    it('keeps a leaving member as a guest with the same id and name', () => {
      expect(guestForLeavingMember(planner, 'a')).toEqual({ id: 'a', name: 'אבי' })
      // כבר מחובר למבשל בלי חשבון: אין צורך במבשל חדש
      expect(guestForLeavingMember(planner, 'c')).toBeUndefined()
      expect(
        guestForLeavingMember(
          { memberIds: ['d'], memberInfo: { d: { displayName: '', email: 'dana@x' } } },
          'd',
        ),
      ).toEqual({ id: 'd', name: 'dana' })
    })

    it('makes ids that start with g_', () => {
      expect(newGuestCookId(() => 0.5)).toMatch(/^g_[0-9a-z]{8}$/)
    })
  })
})
