/**
 * תאריכים כמחרוזת YYYY-MM-DD לפי השעון המקומי (DESIGN §4.4), ושבוע לפי יום ההתחלה שבהגדרות.
 */
import type { WeekDay } from '../data/types'

export type ISODate = string

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

export function toISODate(date: Date): ISODate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function parseISODate(value: ISODate): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return toISODate(parseISODate(value)) === value
}

export function addDays(value: ISODate, days: number): ISODate {
  const date = parseISODate(value)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

export function dayOfWeek(value: ISODate): WeekDay {
  return parseISODate(value).getDay() as WeekDay
}

/** היום הראשון של השבוע שמכיל את התאריך. */
export function startOfWeek(value: ISODate, weekStartDay: WeekDay): ISODate {
  const diff = (dayOfWeek(value) - weekStartDay + 7) % 7
  return addDays(value, -diff)
}

export function weekDates(start: ISODate): ISODate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function today(): ISODate {
  return toISODate(new Date())
}

/** הפרש בימים בין שני תאריכים (b פחות a). */
export function daysBetween(a: ISODate, b: ISODate): number {
  const ms = parseISODate(b).getTime() - parseISODate(a).getTime()
  return Math.round(ms / 86_400_000)
}
