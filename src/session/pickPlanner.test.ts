import { describe, expect, it } from 'vitest'
import type { PlannerWithId } from '../data/types'
import { pickPlanner } from './pickPlanner'

const planner = (id: string) => ({ id }) as PlannerWithId

describe('pickPlanner', () => {
  it('returns the preferred planner', () => {
    expect(pickPlanner([planner('a'), planner('b')], 'b')?.id).toBe('b')
  })

  it('falls back to the first planner', () => {
    expect(pickPlanner([planner('a'), planner('b')], 'gone')?.id).toBe('a')
    expect(pickPlanner([planner('a')], undefined)?.id).toBe('a')
  })

  it('returns undefined when there are no planners', () => {
    expect(pickPlanner([], 'a')).toBeUndefined()
  })
})
