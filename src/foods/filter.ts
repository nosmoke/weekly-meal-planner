import type { Category, Food } from '../data/types'
import { normalizeName } from './exchange'

export type FoodFilter = {
  search: string
  category: Category | 'all'
  favoritesOnly: boolean
  showArchived: boolean
}

export const EMPTY_FILTER: FoodFilter = {
  search: '',
  category: 'all',
  favoritesOnly: false,
  showArchived: false,
}

export function filterFoods<T extends Pick<Food, 'name' | 'categories' | 'favorite' | 'archived'>>(
  foods: T[],
  filter: FoodFilter,
): T[] {
  const search = normalizeName(filter.search)
  return foods.filter(
    (f) =>
      Boolean(f.archived) === filter.showArchived &&
      (filter.category === 'all' || f.categories.includes(filter.category)) &&
      (!filter.favoritesOnly || f.favorite) &&
      (!search || normalizeName(f.name).includes(search)),
  )
}
