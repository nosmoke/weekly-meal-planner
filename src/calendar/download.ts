import type { FoodWithId } from '../data/foods'
import type { Day, MealType, ReminderPreferences } from '../data/types'
import { he } from '../i18n/he'
import type { ISODate } from '../week/dates'
import { weekdayName } from '../week/format'
import { buildIcs } from './ics'

/** מוריד את השבוע כקובץ יומן. בטלפון היומן נפתח ומציע להוסיף את האירועים (DESIGN §5.6) */
export function downloadWeekIcs(args: {
  plannerId: string
  plannerName: string
  days: Day[]
  dates: ISODate[]
  foods: FoodWithId[]
  mealTypes: MealType[]
  reminders?: ReminderPreferences
}): void {
  const ics = buildIcs({
    plannerId: args.plannerId,
    days: args.days,
    dates: args.dates,
    foodById: new Map(args.foods.map((f) => [f.id, f])),
    mealTypes: args.mealTypes,
    reminders: args.reminders,
    now: new Date(),
    labels: {
      meal: he.mealTypes,
      advance: he.prep.advanceKinds,
      advanceSummary: (kind, name, meal, mealDate) =>
        he.calendar.advanceSummary(kind, name, meal, weekdayName(mealDate)),
      startCooking: he.calendar.startCooking,
      serve: he.schedule.step({ kind: 'serve' }),
      calendarName: he.calendar.name(args.plannerName),
    },
  })
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `menu-${args.dates[0]}.ics`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
