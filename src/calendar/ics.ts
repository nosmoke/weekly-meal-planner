import {
  MEAL_TYPES,
  type Day,
  type Food,
  type MealType,
  type ReminderPreferences,
} from '../data/types'
import {
  DEFAULT_SERVE_TIMES,
  advanceFor,
  formatTime,
  parseTime,
  planSchedule,
  type AdvanceKind,
  type Dish,
} from '../prep/prep'
import { addDays, type ISODate } from '../week/dates'

/**
 * ייצוא התפריט ליומן (DESIGN §5.6, v1.8.0): קובץ iCalendar (RFC 5545) עם אירוע לכל
 * ארוחה ולכל הכנה מוקדמת, והתראה לכל אחד. הכול טהור. השעות "צפות" (בלי אזור זמן),
 * כך שהיומן מציג אותן בשעון המקומי של המכשיר.
 */

export const DEFAULT_PREP_MINUTES = 30

export const DEFAULT_REMINDERS: ReminderPreferences = {
  leadMinutes: 10,
  eveningTime: '21:00',
  defaultPrepMinutes: DEFAULT_PREP_MINUTES,
}

/** שעה שלפניה הכנה מוקדמת נחשבת "בלילה", ומזכירים עליה בערב הקודם */
const MORNING = 7 * 60

export type IcsLabels = {
  meal: Record<MealType, string>
  advance: Record<AdvanceKind, string>
  /** "הפשרה: עוף, לערב של חמישי" */
  advanceSummary: (kind: string, name: string, meal: string, mealDate: ISODate) => string
  startCooking: string
  serve: string
  calendarName: string
}

export type IcsInput = {
  plannerId: string
  days: Pick<Day, 'date' | 'meals'>[]
  /** התאריכים שמייצאים. הכנה מוקדמת יכולה להיות יום לפני */
  dates: ISODate[]
  foodById: Map<string, Pick<Food, 'name' | 'prep'>>
  mealTypes?: MealType[]
  reminders?: ReminderPreferences
  labels: IcsLabels
  /** DTSTAMP, ב-UTC */
  now: Date
}

export type IcsEvent = {
  uid: string
  date: ISODate
  /** דקות מחצות של date */
  start: number
  minutes: number
  summary: string
  description?: string
  /** כמה דקות לפני ההתחלה ההתראה (שלילי: אחרי) */
  alarmBefore: number
  /** v2.0.0: הארוחה שהאירוע שייך לה, כדי לדעת מי מבשל */
  meal: { date: ISODate; mealType: MealType }
}

/** האירועים של התאריכים, לפי הסדר */
export function calendarEvents(input: IcsInput): IcsEvent[] {
  const reminders = input.reminders ?? DEFAULT_REMINDERS
  const evening = parseTime(reminders.eveningTime) ?? parseTime(DEFAULT_REMINDERS.eveningTime)!
  const defaultPrep = reminders.defaultPrepMinutes ?? DEFAULT_PREP_MINUTES
  const wanted = new Set(input.dates)
  const mealTypes = input.mealTypes ?? MEAL_TYPES
  const events: IcsEvent[] = []
  for (const day of [...input.days].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!wanted.has(day.date)) continue
    for (const mealType of mealTypes) {
      const entry = day.meals[mealType]
      if (!entry || entry.skipped || entry.items.length === 0) continue
      const serveTime = entry.serveTime ?? DEFAULT_SERVE_TIMES[mealType]
      const serve = parseTime(serveTime)
      if (serve === undefined) continue
      const dishes: Dish[] = entry.items.flatMap((i) => {
        const prep = i.leftoverFrom ? undefined : input.foodById.get(i.foodId ?? '')?.prep
        return prep ? [{ name: i.name, prep }] : []
      })
      const names = entry.items.map((i) => input.foodById.get(i.foodId ?? '')?.name ?? i.name)
      const schedule = planSchedule(dishes, serveTime)
      // v2.3.0: לאף מאכל אין זמן הכנה: מניחים זמן קבוע (מההגדרות). שאריות בלבד: לא מבשלים
      const onlyLeftovers = entry.items.every((i) => i.leftoverFrom)
      const assumed = schedule || onlyLeftovers ? 0 : defaultPrep
      const start = schedule?.start ?? serve - assumed
      const lines = schedule
        ? schedule.steps.map((s) =>
            s.kind === 'serve'
              ? `${formatTime(s.at)} ${input.labels.serve}`
              : `${formatTime(s.at)} ${s.name}${s.minutes ? ` (${s.minutes})` : ''}`,
          )
        : []
      events.push({
        uid: `${input.plannerId}-${day.date}-${mealType}`,
        date: day.date,
        start,
        minutes: serve - start + 30,
        summary: `${input.labels.meal[mealType]}: ${names.join(' · ')}`,
        description: [
          schedule || assumed > 0 ? `${input.labels.startCooking} ${formatTime(start)}` : '',
          ...lines,
          entry.note ?? '',
        ]
          .filter(Boolean)
          .join('\n'),
        alarmBefore: reminders.leadMinutes,
        meal: { date: day.date, mealType },
      })
      advanceFor(dishes, serveTime).forEach((task, index) => {
        const date = addDays(day.date, task.dayOffset)
        // בלילה או אחרי שעת הערב: מזכירים בשעת הערב (באותו יום או ביום הקודם)
        const night = task.at < MORNING || task.at > evening
        const alarmBefore = !night
          ? reminders.leadMinutes
          : task.at > evening
            ? task.at - evening
            : task.at + 1440 - evening
        events.push({
          uid: `${input.plannerId}-${day.date}-${mealType}-advance-${index}`,
          date,
          start: task.at,
          minutes: 15,
          summary: input.labels.advanceSummary(
            input.labels.advance[task.kind],
            task.name,
            input.labels.meal[mealType],
            day.date,
          ),
          alarmBefore,
          meal: { date: day.date, mealType },
        })
      })
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start)
}

/** קובץ ה-iCalendar, עם CRLF ושורות מקופלות ל-75 בתים */
export function buildIcs(input: IcsInput): string {
  const stamp = utcStamp(input.now)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//weekly-meal-planner//HE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(input.labels.calendarName)}`,
  ]
  for (const e of calendarEvents(input)) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}@weekly-meal-planner`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${localStamp(e.date, e.start)}`,
      `DURATION:PT${e.minutes}M`,
      `SUMMARY:${escapeText(e.summary)}`,
      ...(e.description ? [`DESCRIPTION:${escapeText(e.description)}`] : []),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(e.summary)}`,
      `TRIGGER:${e.alarmBefore >= 0 ? '-' : ''}PT${Math.abs(e.alarmBefore)}M`,
      'END:VALARM',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

export function escapeText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

/** RFC 5545 §3.1: שורה ארוכה מ-75 בתים ממשיכה בשורה שמתחילה ברווח, בלי לחתוך תו */
export function foldLine(line: string): string {
  const encoder = new TextEncoder()
  const parts: string[] = []
  let current = ''
  let bytes = 0
  for (const ch of line) {
    const size = encoder.encode(ch).length
    const limit = parts.length === 0 ? 75 : 74
    if (bytes + size > limit) {
      parts.push(current)
      current = ''
      bytes = 0
    }
    current += ch
    bytes += size
  }
  parts.push(current)
  return parts.join('\r\n ')
}

/** תאריך ושעה מקומיים (צפים), גם כשהדקות שליליות או מעבר לחצות */
function localStamp(date: ISODate, minutes: number): string {
  const dayShift = Math.floor(minutes / 1440)
  const d = addDays(date, dayShift).replace(/-/g, '')
  const m = minutes - dayShift * 1440
  const hh = String(Math.floor(m / 60)).padStart(2, '0')
  const mm = String(m % 60).padStart(2, '0')
  return `${d}T${hh}${mm}00`
}

function utcStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
}
