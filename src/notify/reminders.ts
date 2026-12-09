import { calendarEvents, type IcsEvent, type IcsLabels } from '../calendar/ics'
import { cookAccount, cookFor } from '../cooks/cooks'
import type {
  Day,
  Food,
  MealType,
  NotificationPreferences,
  PlannerSettings,
  ReminderPreferences,
} from '../data/types'
import { addDays, daysBetween, startOfWeek, type ISODate } from '../week/dates'
import { parseTime } from '../prep/prep'
import { DEFAULT_REMINDERS } from '../calendar/ics'

/**
 * התראות מהשרת (DESIGN §5.9, v2.0.0). הפונקציה המתוזמנת רצה כל כמה דקות, ושולחת
 * כל תזכורת שהגיע זמנה מאז הריצה הקודמת. הכול כאן טהור, ונבדק בבדיקות יחידה.
 * אותן תזכורות כמו בייצוא ליומן (§5.6): תחילת הכנה, והכנה מוקדמת (הפשרה וכו').
 */

/** כל כמה דקות הפונקציה רצה. החלון קצת רחב יותר, ויומן ההתראות מונע כפילויות */
export const RUN_EVERY_MINUTES = 5
export const WINDOW_MINUTES = 15

/** התאריך והשעה עכשיו באזור הזמן של המשתמש */
export function localNow(now: Date, timeZone: string): { date: ISODate; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  }
}

/** אזור זמן שהדפדפן מכיר, אחרת UTC */
export function safeTimeZone(timeZone: string | undefined): string {
  try {
    if (timeZone) {
      new Intl.DateTimeFormat('en', { timeZone })
      return timeZone
    }
  } catch {
    // אזור זמן לא מוכר
  }
  return 'UTC'
}

/** דקות מתחילת today, אפשר גם שלילי או יותר מיום */
function minutesFrom(today: ISODate, date: ISODate, minutes: number): number {
  return daysBetween(today, date) * 1440 + minutes
}

/** האם רגע ההתראה (date + minutes) נפל בחלון שעד עכשיו */
export function isDue(
  now: { date: ISODate; minutes: number },
  date: ISODate,
  minutes: number,
  window = WINDOW_MINUTES,
): boolean {
  const at = minutesFrom(now.date, date, minutes)
  return at <= now.minutes && at > now.minutes - window
}

export type Reminder = {
  /** מזהה קבוע, ליומן ההתראות */
  id: string
  title: string
  body: string
  /** הכתובת שנפתחת בלחיצה */
  link: string
}

export type PlannerReminderInput = {
  plannerId: string
  plannerName: string
  settings: Pick<PlannerSettings, 'mealCooks' | 'guestCooks' | 'weekStartDay' | 'snacksEnabled'>
  /** הימים מאתמול עד מחר, לפחות */
  days: Pick<Day, 'date' | 'meals'>[]
  foodById: Map<string, Pick<Food, 'name' | 'prep'>>
  labels: IcsLabels & {
    /** "מתחילים להכין: ערב" */
    startTitle: (meal: string) => string
    /** "עוד לא תכננת את השבוע הבא" */
    weekPlanTitle: string
    weekPlanBody: (plannerName: string) => string
  }
  /** הכתובת של האפליקציה, עם / בסוף */
  appUrl: string
}

export type Recipient = {
  uid: string
  reminders?: ReminderPreferences
  notifications: NotificationPreferences
}

/**
 * התזכורות שהגיע זמנן למשתמש אחד בלוח אחד. ארוחה שיש לה מבשל: רק למבשל.
 * בלי מבשל ("לא משנה"): לכל מי שהפעיל התראות.
 */
export function dueReminders(
  input: PlannerReminderInput,
  recipient: Recipient,
  nowUtc: Date,
): Reminder[] {
  const now = localNow(nowUtc, safeTimeZone(recipient.notifications.timeZone))
  const dates = [addDays(now.date, -1), now.date, addDays(now.date, 1), addDays(now.date, 2)]
  const events = calendarEvents({
    plannerId: input.plannerId,
    days: input.days,
    dates,
    foodById: input.foodById,
    reminders: recipient.reminders ?? DEFAULT_REMINDERS,
    labels: input.labels,
    now: nowUtc,
  })
  const mine = (e: IcsEvent) => {
    const entry = input.days.find((d) => d.date === e.meal.date)?.meals[e.meal.mealType]
    const cook = cookFor(e.meal.date, e.meal.mealType, entry, input.settings)
    return !cook || cookAccount(input.settings, cook) === recipient.uid
  }
  const reminders: Reminder[] = events
    .filter((e) => mine(e) && isDue(now, e.date, e.start - e.alarmBefore))
    .map((e) => ({
      id: `${recipient.uid}:${e.uid}:${e.date}`,
      title: e.uid.includes('-advance-')
        ? e.summary
        : input.labels.startTitle(input.labels.meal[e.meal.mealType]),
      body: e.uid.includes('-advance-') ? input.plannerName : e.summary,
      link: input.appUrl,
    }))
  const week = weekPlanReminder(input, recipient, now)
  return week ? [...reminders, week] : reminders
}

/** הסוגים של הארוחות בלוח */
function mealTypesOf(settings: Pick<PlannerSettings, 'snacksEnabled'>): MealType[] {
  return settings.snacksEnabled
    ? ['breakfast', 'morningSnack', 'lunch', 'afternoonSnack', 'dinner']
    : ['breakfast', 'lunch', 'dinner']
}

/** "עוד לא תכננת את השבוע הבא": בשעת הערב, ביום שלפני תחילת השבוע, אם השבוע הבא ריק */
export function weekPlanReminder(
  input: PlannerReminderInput,
  recipient: Recipient,
  now: { date: ISODate; minutes: number },
): Reminder | undefined {
  if (!weekPlanDue(input.settings, recipient, now)) return undefined
  const tomorrow = addDays(now.date, 1)
  const types = mealTypesOf(input.settings)
  const planned = Array.from({ length: 7 }, (_, i) => addDays(tomorrow, i)).some((date) => {
    const day = input.days.find((d) => d.date === date)
    return types.some((m) => (day?.meals[m]?.items.length ?? 0) > 0)
  })
  if (planned) return undefined
  return {
    id: `${recipient.uid}:${input.plannerId}:week:${tomorrow}`,
    title: input.labels.weekPlanTitle,
    body: input.labels.weekPlanBody(input.plannerName),
    link: input.appUrl,
  }
}

/** האם עכשיו הזמן לבדוק אם השבוע הבא ריק: בשעת הערב, ביום שלפני תחילת השבוע */
function weekPlanDue(
  settings: Pick<PlannerSettings, 'weekStartDay'>,
  recipient: Recipient,
  now: { date: ISODate; minutes: number },
): boolean {
  if (!recipient.notifications.weekPlan) return false
  const tomorrow = addDays(now.date, 1)
  if (startOfWeek(tomorrow, settings.weekStartDay) !== tomorrow) return false
  const evening =
    parseTime(recipient.reminders?.eveningTime ?? DEFAULT_REMINDERS.eveningTime) ?? 21 * 60
  return isDue(now, now.date, evening)
}

/**
 * טווח הימים שהפונקציה צריכה לקרוא בלוח אחד. בדרך כלל מאתמול עד מחרתיים (dueReminders).
 * v2.7.1: את השבוע הבא קוראים רק כשלאחד המשתמשים הגיע הזמן לבדוק אם הוא ריק, כדי לא לקרוא
 * 12 ימים בכל ריצה.
 */
export function daysToLoad(
  nowUtc: Date,
  settings?: Pick<PlannerSettings, 'weekStartDay'>,
  recipients: Recipient[] = [],
): { from: ISODate; to: ISODate } {
  // כל אזורי הזמן: יום אחד לכל כיוון מ-UTC
  const utc = localNow(nowUtc, 'UTC').date
  const weekCheck =
    settings !== undefined &&
    recipients.some((r) =>
      weekPlanDue(settings, r, localNow(nowUtc, safeTimeZone(r.notifications.timeZone))),
    )
  return { from: addDays(utc, -2), to: addDays(utc, weekCheck ? 9 : 3) }
}

/** v2.7.1: המאכלים שמופיעים בארוחות. רק אותם הפונקציה קוראת, ולא את כל המאגר */
export function foodIdsIn(days: Pick<Day, 'meals'>[]): string[] {
  const ids = new Set<string>()
  for (const day of days)
    for (const entry of Object.values(day.meals))
      for (const item of entry?.items ?? []) if (item.foodId) ids.add(item.foodId)
  return [...ids].sort()
}
