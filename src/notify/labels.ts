import { he } from '../i18n/he'
import { weekdayName } from '../week/format'
import type { PlannerReminderInput } from './reminders'

/** המחרוזות של ההתראות, מאותו מקום כמו כל ממשק המשתמש (he.ts) */
export function reminderLabels(plannerName: string): PlannerReminderInput['labels'] {
  return {
    meal: he.mealTypes,
    advance: he.prep.advanceKinds,
    advanceSummary: (kind, name, meal, mealDate) =>
      he.calendar.advanceSummary(kind, name, meal, weekdayName(mealDate)),
    startCooking: he.calendar.startCooking,
    serve: he.schedule.step({ kind: 'serve' }),
    calendarName: he.calendar.name(plannerName),
    startTitle: he.notify.startTitle,
    weekPlanTitle: he.notify.weekPlanTitle,
    weekPlanBody: he.notify.weekPlanBody,
  }
}
