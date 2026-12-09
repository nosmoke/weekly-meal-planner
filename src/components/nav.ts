import type { Route } from '../routing/useHashRoute'

/** המסכים שבתפריט הצד ובסרגל התחתון */
export const NAV = ['home', 'foods', 'planners', 'settings'] as const satisfies readonly Route[]
export type NavRoute = (typeof NAV)[number]

export const NAV_ICONS: Record<NavRoute, string> = {
  home: '📅',
  foods: '🥕',
  planners: '📋',
  settings: '⚙️',
}
