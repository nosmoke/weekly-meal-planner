import type { MealType, PlannerWithId } from '../data/types'
import { he } from '../i18n/he'
import type { ISODate } from '../week/dates'
import { formatShort, weekdayName } from '../week/format'

/** "יום ג׳, ערב", "יום ג׳" או "ערב", לפי מה שביקשו */
export function requestWhen(r: { date?: ISODate; mealType?: MealType }): string {
  return [
    r.date ? `${weekdayName(r.date)} ${formatShort(r.date)}` : '',
    r.mealType ? he.mealTypes[r.mealType] : '',
  ]
    .filter(Boolean)
    .join(', ')
}

/** v2.13.0: מי ביקש. חבר שעזב: לפי מבשל בלי חשבון באותו מזהה, ואם אין, "?" */
export function requesterName(planner: PlannerWithId, id: string): string {
  return (
    planner.memberInfo[id]?.displayName ||
    planner.settings.guestCooks?.[id]?.name ||
    planner.memberInfo[id]?.email ||
    '?'
  )
}
