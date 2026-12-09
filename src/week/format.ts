import { he } from '../i18n/he'
import { dayOfWeek, parseISODate, type ISODate } from './dates'

const dayMonth = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'long' })
const dayMonthShort = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric' })

export function formatDayMonth(date: ISODate): string {
  return dayMonth.format(parseISODate(date))
}

/** "בדצמבר": החודש לבדו, כמו ב-formatDayMonth */
export function formatMonth(date: ISODate): string {
  return dayMonth
    .formatToParts(parseISODate(date))
    .filter((p) => p.type !== 'day')
    .map((p) => p.value)
    .join('')
    .trim()
}

export function formatShort(date: ISODate): string {
  return dayMonthShort.format(parseISODate(date))
}

export function weekdayShort(date: ISODate): string {
  return he.weekDaysShort[dayOfWeek(date)]
}

export function weekdayName(date: ISODate): string {
  return he.weekDays[dayOfWeek(date)]
}

/** "יום שלישי, 8 בדצמבר" */
export function formatDayTitle(date: ISODate): string {
  return `יום ${weekdayName(date)}, ${formatDayMonth(date)}`
}
