import type { Day, WeekDay } from '../data/types'
import { startOfWeek, type ISODate } from './dates'

/**
 * v2.18.0: נעילה אוטומטית של שבועות קודמים (DESIGN §5.10). יום בשבוע שכבר עבר נעול,
 * אלא אם פתחו אותו במפורש (`locked: false`). יום שנעלו במפורש (`locked: true`) נעול תמיד.
 */
export function isPastWeek(date: ISODate, todayDate: ISODate, weekStartDay: WeekDay): boolean {
  return date < startOfWeek(todayDate, weekStartDay)
}

export function isDayLocked(
  date: ISODate,
  day: Pick<Day, 'locked'> | undefined,
  todayDate: ISODate,
  weekStartDay: WeekDay,
): boolean {
  if (day?.locked === true) return true
  if (day?.locked === false) return false
  return isPastWeek(date, todayDate, weekStartDay)
}
