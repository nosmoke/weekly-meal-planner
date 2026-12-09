import type { Category, Food } from '../data/types'
import { canCook } from '../cooks/cooks'
import { normalizeName } from './exchange'

export type FoodFilter = {
  search: string
  category: Category | 'all'
  favoritesOnly: boolean
  showArchived: boolean
  /** v1.10.0: רק מה שהמבשל הזה יודע להכין. ריק: כולם */
  cook?: string
}

export const EMPTY_FILTER: FoodFilter = {
  search: '',
  category: 'all',
  favoritesOnly: false,
  showArchived: false,
}

export function filterFoods<
  T extends Pick<Food, 'name' | 'categories' | 'favorite' | 'archived' | 'cooks'>,
>(foods: T[], filter: FoodFilter): T[] {
  const search = normalizeName(filter.search)
  return foods.filter(
    (f) =>
      Boolean(f.archived) === filter.showArchived &&
      (filter.category === 'all' || f.categories.includes(filter.category)) &&
      (!filter.favoritesOnly || f.favorite) &&
      canCook(f, filter.cook) &&
      (!search || normalizeName(f.name).includes(search)),
  )
}
