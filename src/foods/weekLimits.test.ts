import { describe, expect, it } from 'vitest'
import type { Day, WeekLimit } from '../data/types'
import {
  cleanMaxPerWeek,
  reachedLabel,
  reachedWeekLimit,
  servedIn,
  weekLimitLabels,
  weekLimitNameProblem,
  weekLimitsOf,
  type WeekContext,
} from './weekLimits'

const day = (date: string, meals: Record<string, string[]>) =>
  ({
    date,
    meals: Object.fromEntries(
      Object.entries(meals).map(([m, ids]) => [
        m,
        { items: ids.map((id) => ({ foodId: id, name: id, categories: ['protein'] })) },
      ]),
    ),
  }) as unknown as Day

const EGG: WeekLimit = { name: 'ביצה', max: 3, foods: ['omelette', 'shakshuka'] }
// ראשון עד שבת: 13 עד 19 בדצמבר
const DAYS = [
  day('2026-12-12', { dinner: ['omelette'] }),
  day('2026-12-13', { breakfast: ['omelette'], dinner: ['shakshuka'] }),
  day('2026-12-16', { dinner: ['omelette', 'shakshuka'] }),
  day('2026-12-20', { dinner: ['omelette'] }),
]
const context = (extra: Partial<WeekContext> = {}): WeekContext => ({
  served: servedIn(DAYS),
  weekStartDay: 0,
  limits: [],
  ...extra,
})
const THURSDAY = { date: '2026-12-17', mealType: 'dinner' as const }

describe('times a week (v2.23.0)', () => {
  it('counts the meals of the same week, by the day the week starts', () => {
    const omelette = (max: number) => ({ id: 'omelette', maxPerWeek: max })
    expect(reachedWeekLimit(omelette(2), THURSDAY, context())).toEqual({ max: 2, count: 2 })
    expect(reachedWeekLimit(omelette(3), THURSDAY, context())).toBeUndefined()
    expect(reachedWeekLimit(omelette(3), THURSDAY, context({ weekStartDay: 6 }))?.count).toBe(3)
    expect(reachedWeekLimit({ id: 'omelette' }, THURSDAY, context())).toBeUndefined()
  })

  it('does not count the meal itself', () => {
    const meal = { date: '2026-12-16', mealType: 'dinner' as const }
    expect(reachedWeekLimit({ id: 'omelette', maxPerWeek: 2 }, meal, context())).toBeUndefined()
  })

  it('counts only what is cooked, not leftovers', () => {
    const leftovers = day('2026-12-14', { dinner: ['omelette'] })
    leftovers.meals.dinner!.items[0].leftoverFrom = '2026-12-13'
    const served = servedIn([...DAYS, leftovers])
    expect(served).toEqual(servedIn(DAYS))
    const limits = [{ ...EGG, max: 4 }]
    expect(
      reachedWeekLimit({ id: 'omelette', maxPerWeek: 3 }, THURSDAY, context({ served, limits })),
    ).toBeUndefined()
  })

  it('counts the dishes of a shared limit together, and a meal with two of them once', () => {
    const limits = [EGG]
    expect(reachedWeekLimit({ id: 'shakshuka' }, THURSDAY, context({ limits }))).toEqual({
      max: 3,
      count: 3,
      name: 'ביצה',
    })
    expect(reachedWeekLimit({ id: 'tofu' }, THURSDAY, context({ limits }))).toBeUndefined()
    const four = context({ limits: [{ ...EGG, max: 4 }] })
    expect(reachedWeekLimit({ id: 'shakshuka' }, THURSDAY, four)).toBeUndefined()
    // המגבלה של המאכל עצמו חלה גם בתוך מגבלה משותפת
    expect(reachedWeekLimit({ id: 'shakshuka', maxPerWeek: 2 }, THURSDAY, four)).toEqual({
      max: 2,
      count: 2,
    })
  })

  it('names the limits', () => {
    expect(weekLimitLabels({ id: 'omelette', maxPerWeek: 1 }, [EGG])).toEqual([
      'עד פעם בשבוע',
      'ביצה: עד 3 פעמים בשבוע',
    ])
    expect(weekLimitLabels({ id: 'tofu' }, [EGG])).toEqual([])
    expect(reachedLabel({ max: 3, count: 3, name: 'ביצה' })).toBe('ביצה: כבר 3 פעמים השבוע')
    expect(reachedLabel({ max: 1, count: 1 })).toBe('כבר בתפריט השבוע')
  })

  it('accepts only whole numbers from 1 to 20, and skips broken shared limits', () => {
    expect([1, 20, 0, 21, 1.5, '3'].map(cleanMaxPerWeek)).toEqual([
      1,
      20,
      ...Array<undefined>(4).fill(undefined),
    ])
    const weekLimits = {
      a: EGG,
      b: { ...EGG, max: 0 },
      c: { name: 'x', max: 2 },
      d: null,
    } as unknown as Record<string, WeekLimit>
    expect(weekLimitsOf({ weekLimits })).toEqual([{ id: 'a', ...EGG }])
    expect(weekLimitsOf({})).toEqual([])
  })

  it('wants a new and short name', () => {
    expect(weekLimitNameProblem('דגים', [EGG])).toBeUndefined()
    expect(weekLimitNameProblem(' ביצה ', [EGG])).toBe('כבר יש מגבלה בשם הזה.')
    expect(weekLimitNameProblem(' ', [])).toBeDefined()
    expect(weekLimitNameProblem('א'.repeat(41), [])).toBeDefined()
  })
})
