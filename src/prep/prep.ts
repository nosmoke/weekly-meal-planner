import {
  MEAL_TYPES,
  type Day,
  type Food,
  type MealType,
  type PlannerSettings,
  type TimeLevel,
  type WeekDay,
} from '../data/types'
import { addDays, dayOfWeek, type ISODate } from '../week/dates'

/**
 * זמני הכנה, לוח זמנים לארוחה והכנה מוקדמת (DESIGN §5.5, v1.7.0). הכול טהור.
 *
 * מאכל עובר שלושה שלבים, בסדר הזה: הכנה פעילה (הידיים עסוקות), בישול (על הכיריים
 * או המתנה, בלי ידיים) ותנור. כל שלב אופציונלי.
 */
export type Prep = NonNullable<Food['prep']>
export type AdvanceKind = NonNullable<Prep['advance']>['kind']

export const ADVANCE_KINDS: readonly AdvanceKind[] = ['thaw', 'soak', 'marinate', 'other']

export const PREP_LIMITS = {
  minutesMax: 600,
  tempMin: 50,
  tempMax: 300,
  hoursMax: 72,
} as const

/** שעת הגשה כשלארוחה אין שעה משלה */
export const DEFAULT_SERVE_TIMES: Record<MealType, string> = {
  breakfast: '08:00',
  morningSnack: '10:30',
  lunch: '13:00',
  afternoonSnack: '16:30',
  dinner: '19:00',
}

/** ברירת מחדל ל"מאכל זריז" בארוחה עם מעט זמן */
export const DEFAULT_QUICK_MAX_MINUTES = 30
/** v2.22.0: ברירת מחדל לארוחה עם זמן רגיל */
export const DEFAULT_NORMAL_MAX_MINUTES = 60
/** הגבולות שאפשר לקבוע בהגדרות, בדקות (כמו בכללים) */
export const TIME_MINUTES = { min: 5, max: 240 } as const

const isWhole = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max

/** משאיר רק שדות תקינים. בלי שום שדה: undefined */
export function sanitizePrep(input: unknown): Prep | undefined {
  if (!input || typeof input !== 'object') return undefined
  const p = input as Record<string, unknown>
  const out: Prep = {}
  if (isWhole(p.activeMinutes, 1, PREP_LIMITS.minutesMax)) out.activeMinutes = p.activeMinutes
  if (isWhole(p.cookMinutes, 1, PREP_LIMITS.minutesMax)) out.cookMinutes = p.cookMinutes
  const oven = p.oven as Record<string, unknown> | undefined
  if (
    oven &&
    isWhole(oven.tempC, PREP_LIMITS.tempMin, PREP_LIMITS.tempMax) &&
    isWhole(oven.minutes, 1, PREP_LIMITS.minutesMax)
  ) {
    out.oven = { tempC: oven.tempC, minutes: oven.minutes }
  }
  const advance = p.advance as Record<string, unknown> | undefined
  if (
    advance &&
    ADVANCE_KINDS.includes(advance.kind as AdvanceKind) &&
    isWhole(advance.hoursBefore, 1, PREP_LIMITS.hoursMax)
  ) {
    out.advance = { kind: advance.kind as AdvanceKind, hoursBefore: advance.hoursBefore }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

/** זמן ההכנה הכולל בדקות (בלי הכנה מוקדמת). בלי זמנים בכלל: undefined */
export function totalMinutes(prep: Prep | undefined): number | undefined {
  if (!prep) return undefined
  const parts = [prep.activeMinutes, prep.cookMinutes, prep.oven?.minutes]
  if (parts.every((p) => p === undefined)) return undefined
  return parts.reduce<number>((sum, p) => sum + (p ?? 0), 0)
}

/**
 * מאכל זריז: זמן כולל עד הגבול. מאכל בלי זמנים נחשב זריז, כדי שלוח שעוד לא
 * הזין זמנים יקבל המלצות גם בימים עמוסים.
 */
export function isQuick(food: Pick<Food, 'prep'>, maxMinutes: number): boolean {
  const total = totalMinutes(food.prep)
  return total === undefined || total <= maxMinutes
}

type TimeSettings = Pick<PlannerSettings, 'mealTimes' | 'quickDays'>

/**
 * ברירת המחדל של הלוח: כמה זמן יש לארוחה הזו ביום הזה בשבוע (v2.22.0). לוח שעוד לא
 * שמר `mealTimes`: מעט זמן בכל הארוחות של הימים שב-`quickDays` הישן.
 */
export function defaultTime(
  settings: TimeSettings,
  weekday: WeekDay,
  mealType: MealType,
): TimeLevel {
  if (settings.mealTimes) return settings.mealTimes[`${weekday}-${mealType}`] ?? 'normal'
  return settings.quickDays?.includes(weekday) ? 'little' : 'normal'
}

/** כמה זמן יש כשלא נקבע בארוחה עצמה: היום כולו מסומן "מעט זמן", או ברירת המחדל של הלוח */
export function inheritedTime(
  date: ISODate,
  mealType: MealType,
  day: Pick<Day, 'quick'> | undefined,
  settings: TimeSettings,
): TimeLevel {
  return day?.quick === true ? 'little' : defaultTime(settings, dayOfWeek(date), mealType)
}

/** כמה זמן יש לארוחה: מה שנקבע בה, ואם לא, לפי היום והלוח (DESIGN §5.5, v2.22.0) */
export function mealTime(
  date: ISODate,
  mealType: MealType,
  day: Pick<Day, 'quick' | 'meals'> | undefined,
  settings: TimeSettings,
): TimeLevel {
  return day?.meals[mealType]?.time ?? inheritedTime(date, mealType, day, settings)
}

/** עד כמה דקות מכינים מאכל בכל רמה. undefined: בלי הגבלה */
export function maxMinutesOf(
  level: TimeLevel,
  settings: Pick<PlannerSettings, 'quickMaxMinutes' | 'normalMaxMinutes'>,
): number | undefined {
  if (level === 'lots') return undefined
  return level === 'little'
    ? (settings.quickMaxMinutes ?? DEFAULT_QUICK_MAX_MINUTES)
    : (settings.normalMaxMinutes ?? DEFAULT_NORMAL_MAX_MINUTES)
}

// ---------- שעות ----------

export function parseTime(hhmm: string): number | undefined {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm)
  return m ? Number(m[1]) * 60 + Number(m[2]) : undefined
}

/** דקות מחצות (אפשר שלילי, כלומר אתמול) לשעה "HH:MM" */
export function formatTime(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

// ---------- לוח זמנים ----------

export type Dish = { name: string; prep?: Prep }

export type StepKind = 'active' | 'cook' | 'oven' | 'serve'

export type Step = {
  /** דקות מחצות של יום הארוחה. שלילי: יום קודם */
  at: number
  kind: StepKind
  name?: string
  minutes?: number
  tempC?: number
}

export type Schedule = {
  steps: Step[]
  /** מתי מתחילים, בדקות מחצות */
  start: number
  /** מההתחלה ועד ההגשה */
  totalMinutes: number
}

type Timed = { name: string; prep: Prep; ovenEnd?: number }

/**
 * לוח זמנים לארוחה, אחורה משעת ההגשה (DESIGN §5.5):
 * - כל מאכל מסתיים בשעת ההגשה, חוץ מהתנור: מאכלים בטמפרטורות שונות לא נכנסים
 *   לתנור יחד, ולכן כל טמפרטורה מקבלת חלון משלה, אחד לפני השני. בטמפרטורה זהה
 *   אפשר יחד. החלון הארוך ביותר מסתיים בהגשה.
 * - מבשל אחד: שלבי ההכנה הפעילה לא חופפים. מאכל שההכנה שלו מתנגשת מתחיל מוקדם יותר.
 * מאכלים בלי זמנים לא נכנסים ללוח.
 */
export function planSchedule(dishes: Dish[], serveTime: string): Schedule | undefined {
  const serve = parseTime(serveTime)
  if (serve === undefined) return undefined
  const timed: Timed[] = dishes.flatMap((d) =>
    totalMinutes(d.prep) === undefined ? [] : [{ name: d.name, prep: d.prep! }],
  )
  if (timed.length === 0) return undefined

  // חלונות תנור לפי טמפרטורה: הארוך ביותר אחרון
  const byTemp = new Map<number, Timed[]>()
  for (const d of timed) {
    if (!d.prep.oven) continue
    byTemp.set(d.prep.oven.tempC, [...(byTemp.get(d.prep.oven.tempC) ?? []), d])
  }
  const windows = [...byTemp.entries()]
    .map(([tempC, list]) => ({
      tempC,
      list,
      minutes: Math.max(...list.map((d) => d.prep.oven!.minutes)),
    }))
    .sort((a, b) => b.minutes - a.minutes || b.tempC - a.tempC)
  let ovenCursor = serve
  for (const w of windows) {
    for (const d of w.list) d.ovenEnd = ovenCursor
    ovenCursor -= w.minutes
  }

  // סוף ההכנה הפעילה שכל מאכל רוצה: לפני הבישול והתנור
  const wanted = timed.map((d) => {
    const end = d.ovenEnd ?? serve
    const oven = d.prep.oven?.minutes ?? 0
    const cook = d.prep.cookMinutes ?? 0
    return { dish: d, activeEnd: end - oven - cook }
  })

  // מבשל אחד: מהאחרון אחורה, כל הכנה פעילה מסתיימת לפני שהבאה מתחילה
  const steps: Step[] = []
  let handsFree = Infinity
  for (const w of [...wanted].sort((a, b) => b.activeEnd - a.activeEnd)) {
    const { dish } = w
    const active = dish.prep.activeMinutes ?? 0
    const activeEnd = Math.min(w.activeEnd, handsFree)
    const activeStart = activeEnd - active
    if (active > 0) {
      steps.push({ at: activeStart, kind: 'active', name: dish.name, minutes: active })
      handsFree = activeStart
    }
    // הבישול והתנור צמודים לסוף, גם אם ההכנה הוקדמה
    const end = dish.ovenEnd ?? serve
    const oven = dish.prep.oven
    const cook = dish.prep.cookMinutes ?? 0
    if (cook > 0) {
      steps.push({
        at: end - (oven?.minutes ?? 0) - cook,
        kind: 'cook',
        name: dish.name,
        minutes: cook,
      })
    }
    if (oven) {
      steps.push({
        at: end - oven.minutes,
        kind: 'oven',
        name: dish.name,
        minutes: oven.minutes,
        tempC: oven.tempC,
      })
    }
  }
  steps.sort((a, b) => a.at - b.at || order(a.kind) - order(b.kind))
  const start = steps.length > 0 ? steps[0].at : serve
  steps.push({ at: serve, kind: 'serve' })
  return { steps, start, totalMinutes: serve - start }
}

const order = (k: StepKind) => ['active', 'cook', 'oven', 'serve'].indexOf(k)

// ---------- הכנה מוקדמת ----------

export type AdvanceTask = {
  /** מתי להתחיל, בדקות מחצות של יום המשימה */
  at: number
  kind: AdvanceKind
  hoursBefore: number
  name: string
  /** הארוחה שבשבילה */
  mealDate: string
  mealType: MealType
}

/**
 * משימות הכנה מוקדמת לארוחה אחת: מתי להתחיל, יחסית ליום הארוחה. dayOffset שלילי
 * אומר שהמשימה ביום קודם (למשל -1: אתמול).
 */
export function advanceFor(
  dishes: Dish[],
  serveTime: string,
): { dayOffset: number; at: number; kind: AdvanceKind; hoursBefore: number; name: string }[] {
  const serve = parseTime(serveTime)
  if (serve === undefined) return []
  return dishes.flatMap((d) => {
    const a = d.prep?.advance
    if (!a) return []
    const at = serve - a.hoursBefore * 60
    const dayOffset = Math.floor(at / 1440)
    return [
      {
        dayOffset,
        at: at - dayOffset * 1440,
        kind: a.kind,
        hoursBefore: a.hoursBefore,
        name: d.name,
      },
    ]
  })
}

/**
 * כל משימות ההכנה המוקדמת של הימים, לפי היום שבו צריך לעשות אותן ("מה להכין מחר
 * מראש", DESIGN §5.5). מאכלים בארוחה לפי foodId, ושאריות לא צריכות הכנה.
 */
export function advanceTasks(
  days: Pick<Day, 'date' | 'meals'>[],
  foodById: Map<string, Pick<Food, 'prep'>>,
): Map<ISODate, AdvanceTask[]> {
  const out = new Map<ISODate, AdvanceTask[]>()
  for (const day of days) {
    for (const mealType of MEAL_TYPES) {
      const entry = day.meals[mealType]
      if (!entry || entry.skipped) continue
      const dishes = entry.items.flatMap((i) => {
        const prep = i.leftoverFrom ? undefined : foodById.get(i.foodId ?? '')?.prep
        return prep?.advance ? [{ name: i.name, prep }] : []
      })
      const serve = entry.serveTime ?? DEFAULT_SERVE_TIMES[mealType]
      for (const t of advanceFor(dishes, serve)) {
        const date = addDays(day.date, t.dayOffset)
        const task: AdvanceTask = {
          at: t.at,
          kind: t.kind,
          hoursBefore: t.hoursBefore,
          name: t.name,
          mealDate: day.date,
          mealType,
        }
        out.set(date, [...(out.get(date) ?? []), task])
      }
    }
  }
  for (const list of out.values()) list.sort((a, b) => a.at - b.at)
  return out
}
