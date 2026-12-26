import { useEffect, useState, useMemo } from 'react'
import { copyDays, subscribeDays } from '../data/days'
import { subscribeFoods, type FoodWithId } from '../data/foods'
import {
  type Day,
  type FoodRequestWithId,
  type MealEntry,
  type MealType,
  type PlannerWithId,
  type ReminderPreferences,
  MEAL_TYPES,
  type Role,
  type TimeLevel,
  canEditRole,
} from '../data/types'
import { defaultNoOven, isNoOven } from '../foods/limits'
import { he } from '../i18n/he'
import { addDays, dayOfWeek, startOfWeek, today, weekDates, type ISODate } from '../week/dates'
import { isDayLocked, isPastWeek } from '../week/lock'
import {
  formatDayMonth,
  formatDayTitle,
  formatMonth,
  weekdayName,
  weekdayShort,
} from '../week/format'
import {
  defaultFocusDate,
  mealCount,
  weekProgress,
  visibleMealTypes,
  weeksBetween,
  withCurrentFood,
  type ClearedDays,
} from '../week/meals'
import { ClearDialog } from './ClearDialog'
import { CopyDialog } from './CopyDialog'
import { weekLimitsOf } from '../foods/weekLimits'
import { MealEditor } from './MealEditor'
import { RecommendDialog } from './RecommendDialog'
import type { PlanTarget } from '../recommend/recommend'
import { writeOrQueue } from '../net/offline'
import { leftoverRange, maxKeepDays } from '../week/leftovers'
import { arrangeMeal } from '../upgrades/upgrades'
import {
  advanceTasks,
  defaultTime,
  formatTime,
  inheritedTime,
  maxMinutesOf,
  mealTime,
  type AdvanceTask,
} from '../prep/prep'
import { DayMenu, type DayAction } from './DayMenu'
import { setDayQuick, setDaysLocked } from '../data/days'
import { downloadWeekIcs } from '../calendar/download'
import type { StylePreference } from '../theme/styles'
import { onShortcut, takePending } from '../shortcuts/shortcuts'
import { onUndone, pushUndo } from '../shortcuts/undo'
import { defaultEaters, eatersOf, groupSize, sameEaters, withKnownLikes } from '../diners/diners'
import { eatersLabel, itemForLabel } from '../diners/labels'
import { canonicalCook, cookFor, cookOptions, defaultCook } from '../cooks/cooks'
import { TimeBadge } from './TimeBadge'
import { MealIcon } from './MealIcon'
import { PrintWeek } from './PrintWeek'
import { WeekMeat } from './WeekMeat'
import { WeekRequests } from './WeekRequests'
import { requesterName } from '../requests/labels'
import { subscribeRequests } from '../data/requests'
import { requestsOfWeek } from '../requests/requests'
import { subscribeAvailableMeat } from '../data/weeks'
import type { AvailableMeat } from '../meat/meat'

type Props = {
  uid: string
  planner: PlannerWithId
  role: Role
  /** הפריסה שמוצגת (DESIGN §7.3). קלאסי: כל הימים ברשימה */
  layout?: StylePreference
  /** v1.8.0: התזכורות של המשתמש, לייצוא ליומן */
  reminders?: ReminderPreferences
}

/** אייקון לכל ארוחה, בטבלת הפסטל */
/** מדבקת "שאריות" ליד שם המאכל (v2.1.0). קורא מסך שומע "(שאריות)" */
function LeftoverSticker() {
  return (
    <span className="leftover-sticker">
      <span className="visually-hidden"> (</span>
      {he.week.leftover}
      <span className="visually-hidden">)</span>
    </span>
  )
}

/** פריסות שמציגות סיכום של כמה ארוחות כבר מתוכננות */
const WITH_PROGRESS: readonly StylePreference[] = ['pop', 'pastel']

type Editing = { date: ISODate; mealType: MealType }
type Copying = { kind: 'day'; date: ISODate } | { kind: 'week' }
type Clearing = { title: string; days: ClearedDays }

/** כמה זמן מוצג "ביטול" אחרי ניקוי */
const UNDO_MS = 10_000

export function WeekScreen({ uid, planner, role, layout = 'classic', reminders }: Props) {
  const canEdit = canEditRole(role)
  const { weekStartDay } = planner.settings
  const todayDate = today()
  const [offset, setOffset] = useState(0)
  const start = addDays(startOfWeek(todayDate, weekStartDay), offset * 7)
  const dates = weekDates(start)
  const end = dates[6]

  // פריסה של יום אחד בכל פעם (DESIGN §7.3): היום שנבחר בפס הימים, לכל שבוע בנפרד
  const focused = layout !== 'classic'
  const [picked, setPicked] = useState<{ start: ISODate; date: ISODate }>()
  const focusDate = picked?.start === start ? picked.date : defaultFocusDate(dates, todayDate)

  const rangeKey = `${planner.id}:${start}`
  const [loaded, setLoaded] = useState<{ key: string; days: Record<ISODate, Day> }>()
  // v2.21.0: הבשר שזמין בשבוע (DESIGN §5.15). מחכים לו עם הימים, כדי שהמלצה לא תרוץ בלעדיו
  const [loadedMeat, setLoadedMeat] = useState<{ key: string; available: AvailableMeat }>()
  const availableMeat = loadedMeat?.key === rangeKey ? loadedMeat.available : null
  const days = loaded?.key === rangeKey && loadedMeat?.key === rangeKey ? loaded.days : undefined
  const [allFoods, setFoods] = useState<FoodWithId[]>([])
  // v2.24.0: בלי סועדים שנמחקו מהרשימה (DESIGN §5.17)
  const foods = useMemo(
    () => withKnownLikes(allFoods, planner.settings),
    [allFoods, planner.settings],
  )
  // v2.8.0: כמה ימים אחורה לטעון בשביל שאריות: הכי הרבה שמאכל במאגר נשמר
  const keep = useMemo(() => maxKeepDays(foods), [foods])
  const [error, setError] = useState(false)
  const [editing, setEditing] = useState<Editing>()
  // v1.10.0: מי מבשל (DESIGN §5.8). הסינון מעמעם ארוחות של מבשלים אחרים
  const weekLimits = useMemo(() => weekLimitsOf(planner.settings), [planner.settings])
  const cooks = useMemo(() => cookOptions(planner), [planner])
  // v2.5.0: חבר שחובר למבשל בלי חשבון מוצג כמבשל הזה, גם בארוחות שסומנו לפני החיבור
  const canonicalOrUndefined = (id: string | undefined) =>
    id ? canonicalCook(planner.settings, id) : undefined
  const withCanonicalCook = <T extends { cook?: string }>(entry: T | undefined) =>
    entry?.cook ? { ...entry, cook: canonicalCook(planner.settings, entry.cook) } : entry

  /** v2.1.0: בפריסות הסגנונות רק מספר היום. החודש כבר בכותרת השבוע */
  const dayLabel = (date: ISODate, isToday: boolean) => (
    <>
      <span className="day-name">{weekdayName(date)}</span>{' '}
      <span className="muted small day-date">
        {layout === 'night' && isToday ? date.slice(8) : Number(date.slice(8))}
        <span className="day-month"> {formatMonth(date)}</span>
      </span>
    </>
  )

  // v2.22.0: כמה זמן יש לכל ארוחה. כשכל הארוחות באותה רמה, הסטיקר על היום ולא על כל ארוחה
  const timeOf = (date: ISODate, mealType: MealType) =>
    mealTime(date, mealType, days?.[date], planner.settings)
  const dayTime = (date: ISODate): TimeLevel | undefined => {
    const level = timeOf(date, mealTypes[0])
    return mealTypes.every((m) => timeOf(date, m) === level) ? level : undefined
  }
  const mealBadge = (date: ISODate, mealType: MealType): TimeLevel | undefined =>
    dayTime(date) || days?.[date]?.meals[mealType]?.skipped ? undefined : timeOf(date, mealType)

  /** v2.25.0: ארוחה בלי תנור (DESIGN §5.14) */
  const ovenBadge = (date: ISODate, mealType: MealType, className: string) => {
    const entry = days?.[date]?.meals[mealType]
    return !entry?.skipped && isNoOven(date, mealType, planner.settings, entry) ? (
      <span className={`${className} no-oven-badge`}>{he.limits.noOven}</span>
    ) : null
  }

  /** v2.6.0: הפעולות של יום, לתפריט שנפתח מכותרת היום (DayMenu) */
  const dayActions = (date: ISODate): DayAction[] => {
    const day = days?.[date]
    const hasMeals = Boolean(day && Object.keys(day.meals).length > 0)
    const fixedQuick = mealTypes.every(
      (m) => defaultTime(planner.settings, dayOfWeek(date), m) === 'little',
    )
    const locked = isLocked(date)
    return [
      {
        key: 'quick',
        label: he.time.dayToggle,
        checked: dayTime(date) === 'little',
        disabled: !days || fixedQuick,
        hint: fixedQuick ? he.time.fixedHint : undefined,
        onSelect: () =>
          void writeOrQueue(
            setDayQuick(
              planner.id,
              uid,
              date,
              dayTime(date) !== 'little',
              day !== undefined,
              // ביום נעול אי אפשר לשנות ארוחות
              locked ? [] : MEAL_TYPES.filter((m) => day?.meals[m]?.time !== undefined),
            ),
          ).catch(console.error),
      },
      // v2.7.0: ביום נעול אין המלצה ואין ניקוי. העתקה ממנו מותרת
      ...(locked
        ? []
        : [
            {
              key: 'recommend',
              label: he.recommend.day,
              onSelect: () => openRecommend('day', [date]),
            },
          ]),
      ...(hasMeals
        ? [
            {
              key: 'copy',
              label: he.week.copyDay,
              onSelect: () => setCopying({ kind: 'day', date }),
            },
          ]
        : []),
      {
        key: 'lock',
        label: he.lock.day,
        checked: locked,
        disabled: !days,
        hint: he.lock.dayHint,
        onSelect: () =>
          void writeOrQueue(
            setDaysLocked(
              planner.id,
              uid,
              [
                {
                  date,
                  exists: day !== undefined,
                  pastWeek: isPastWeek(date, todayDate, weekStartDay),
                },
              ],
              !locked,
            ),
          ).catch(console.error),
      },
      ...(hasMeals && !locked
        ? [
            {
              key: 'clear',
              label: he.week.clearDay,
              danger: true,
              onSelect: () =>
                setClearing({
                  title: he.clear.dayTitle(formatDayTitle(date)),
                  days: daysWithMeals([date]),
                }),
            },
          ]
        : []),
    ]
  }
  // v2.7.0: נעילת יום או שבוע (DESIGN §5.10). v2.18.0: שבוע שעבר נעול אוטומטית
  function isLocked(date: ISODate) {
    return isDayLocked(date, days?.[date], todayDate, weekStartDay)
  }
  const pastWeek = isPastWeek(start, todayDate, weekStartDay)
  const weekLocked = dates.every(isLocked)
  const toggleWeekLock = () =>
    void writeOrQueue(
      setDaysLocked(
        planner.id,
        uid,
        dates
          .filter((date) => isLocked(date) === weekLocked)
          .map((date) => ({ date, exists: days?.[date] !== undefined, pastWeek })),
        !weekLocked,
      ),
    ).catch(console.error)
  const [cookFilter, setCookFilter] = useState('')
  const nameOf = (id: string) => cooks.find((c) => c.id === id)?.name ?? '?'
  const cookOf = (date: ISODate, mealType: MealType, entry: MealEntry | undefined) =>
    cookFor(date, mealType, entry, planner.settings)
  const otherCook = (date: ISODate, mealType: MealType, entry: MealEntry | undefined) =>
    Boolean(cookFilter) && cookOf(date, mealType, entry) !== cookFilter
  const [copying, setCopying] = useState<Copying>()
  const [clearing, setClearing] = useState<Clearing>()
  const [undo, setUndo] = useState<{
    days: ClearedDays
    status: 'idle' | 'undoing' | 'error'
  }>()
  // היעדים נקבעים בפתיחה: אחרי השמירה הארוחות כבר לא ריקות, והטיוטה לא צריכה להשתנות
  const [recommending, setRecommending] = useState<{
    kind: 'day' | 'week'
    dates: ISODate[]
    targets: PlanTarget[]
  }>()
  const openRecommend = (kind: 'day' | 'week', forDates: ISODate[]) =>
    setRecommending({
      kind,
      dates: forDates,
      targets: forDates
        .filter((date) => !isLocked(date))
        .flatMap((date) =>
          mealTypes
            .filter((mealType) => {
              // ארוחה ריקה, או שנקבע לה רק מי מבשל
              const entry = days?.[date]?.meals[mealType]
              return !entry || (!entry.skipped && entry.items.length === 0 && !entry.note)
            })
            .map((mealType) => ({ date, mealType })),
        ),
    })

  useEffect(() => {
    const key = `${planner.id}:${start}`
    // כולל יומיים לפני ואחרי השבוע, בשביל שאריות (DESIGN §5.4). v2.8.0: ואם יש במאגר
    // מאכל שנשמר יותר זמן (למשל רוטב), עד כמה שהוא נשמר
    const range = leftoverRange(start, end, keep)
    return subscribeDays(
      planner.id,
      range.from,
      range.to,
      (d) => setLoaded({ key, days: d }),
      (e) => {
        console.error(e)
        setError(true)
      },
    )
  }, [planner.id, start, end, keep])

  // "ביטול" נעלם אחרי זמן קצוב, אלא אם השחזור באמצע או נכשל
  useEffect(() => {
    if (undo?.status !== 'idle') return
    const timer = setTimeout(() => setUndo(undefined), UNDO_MS)
    return () => clearTimeout(timer)
  }, [undo])

  // מה להכין מראש, לפי היום שבו עושים את זה (DESIGN §5.5)
  const tasksByDate = useMemo(
    () =>
      days
        ? advanceTasks(Object.values(days), new Map(foods.map((f) => [f.id, f])))
        : new Map<ISODate, AdvanceTask[]>(),
    [days, foods],
  )

  const daysWithMeals = (forDates: ISODate[]): ClearedDays =>
    forDates
      .filter((date) => Object.keys(days?.[date]?.meals ?? {}).length > 0)
      .map((date) => ({ to: date, meals: days![date].meals }))
  /** v2.7.0: ניקוי השבוע מדלג על ימים נעולים */
  const clearableDays = (forDates: ISODate[]) =>
    daysWithMeals(forDates.filter((date) => !isLocked(date)))

  const handleUndo = async () => {
    if (!undo) return
    setUndo({ ...undo, status: 'undoing' })
    try {
      await writeOrQueue(copyDays(planner.id, uid, undo.days))
      setUndo(undefined)
    } catch (error) {
      console.error(error)
      setUndo({ ...undo, status: 'error' })
    }
  }

  useEffect(() => subscribeFoods(planner.id, setFoods, (e) => console.error(e)), [planner.id])

  useEffect(() => {
    const key = `${planner.id}:${start}`
    return subscribeAvailableMeat(
      planner.id,
      start,
      (available) => setLoadedMeat({ key, available }),
      (e) => {
        console.error(e)
        setLoadedMeat({ key, available: null })
      },
    )
  }, [planner.id, start])

  // v2.13.0: בקשות למאכלים לשבוע (DESIGN §5.12)
  const [loadedRequests, setLoadedRequests] = useState<{
    key: string
    requests: FoodRequestWithId[]
  }>()
  useEffect(() => {
    const key = `${planner.id}:${start}`
    return subscribeRequests(
      planner.id,
      start,
      (requests) => setLoadedRequests({ key, requests }),
      (e) => console.error(e),
    )
  }, [planner.id, start])
  const weekRequests = useMemo(
    () => (loadedRequests?.key === rangeKey ? requestsOfWeek(loadedRequests.requests, dates) : []),
    [loadedRequests, rangeKey], // oxlint-disable-line react-hooks/exhaustive-deps
  )

  // קיצורי מקלדת (DESIGN §8.1). "המלצה" שנלחצה לפני שהימים נטענו מחכה להם
  const [wantsRecommend, setWantsRecommend] = useState(() => Boolean(takePending('recommend')))
  useEffect(() => {
    // המסך תמיד נפתח על השבוע הנוכחי, ולכן "היום" שחיכה כבר התקיים
    takePending('today')
    return onShortcut((action) => {
      if (action === 'prevWeek') setOffset((o) => o - 1)
      else if (action === 'nextWeek') setOffset((o) => o + 1)
      else if (action === 'today') setOffset(0)
      else if (action === 'recommend') setWantsRecommend(true)
      else return false
      return true
    })
  }, [])
  useEffect(() => onUndone(() => setUndo(undefined)), [])

  const mealTypes = visibleMealTypes(planner.settings)
  const relative = weeksBetween(startOfWeek(todayDate, weekStartDay), start)

  if (wantsRecommend && days) {
    // בזמן רינדור, ולא באפקט: מצב שנגזר ממצב אחר
    setWantsRecommend(false)
    if (canEdit && !recommending && !weekLocked) openRecommend('week', dates)
  }

  return (
    <section className="week">
      <header className="week-header card">
        {/* כותרת גדולה, רק בפריסות של הסגנונות (DESIGN §7.3) */}
        <div className="week-heading" aria-hidden="true">
          <span className="week-heading-board">{planner.name}</span>
          <span className="week-heading-title">{he.week.title}</span>
        </div>
        <div className="week-nav">
          <button
            type="button"
            className="icon-button"
            aria-label={he.week.previous}
            onClick={() => setOffset((o) => o - 1)}
          >
            →
          </button>
          <div className="week-title">
            <h2>{he.week.range(formatDayMonth(start), formatDayMonth(end))}</h2>
            <span className="muted small week-relative">{he.week.relative(relative)}</span>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label={he.week.next}
            onClick={() => setOffset((o) => o + 1)}
          >
            ←
          </button>
        </div>
        <div className="toolbar">
          {offset !== 0 && (
            <button type="button" className="button-secondary small" onClick={() => setOffset(0)}>
              {he.week.thisWeek}
            </button>
          )}
          {canEdit && days && !weekLocked && (
            <button
              type="button"
              className="button-secondary small recommend-week"
              onClick={() => openRecommend('week', dates)}
            >
              {he.recommend.week}
            </button>
          )}
          {days && cooks.length > 1 && (
            <label className="cook-filter">
              <span>{he.cooks.filter}</span>
              <select value={cookFilter} onChange={(e) => setCookFilter(e.target.value)}>
                <option value="">{he.cooks.filterAll}</option>
                {cooks.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {canEdit && days && (
            <button
              type="button"
              className="button-secondary small"
              onClick={() => setCopying({ kind: 'week' })}
            >
              {he.week.copyWeek}
            </button>
          )}
          {canEdit && days && (
            <button
              type="button"
              className="button-secondary small lock-week"
              aria-pressed={weekLocked}
              onClick={toggleWeekLock}
            >
              {weekLocked ? he.lock.unlockWeek : he.lock.week}
            </button>
          )}
          {days && daysWithMeals(dates).length > 0 && (
            <button
              type="button"
              className="button-secondary small"
              onClick={() =>
                downloadWeekIcs({
                  plannerId: planner.id,
                  plannerName: planner.name,
                  days: Object.values(days),
                  dates,
                  foods,
                  mealTypes,
                  reminders,
                })
              }
            >
              {he.calendar.export}
            </button>
          )}
          {/* v2.9.0: הדפסה של השבוע (DESIGN §8.2) */}
          {days && (
            <button
              type="button"
              className="button-secondary small print-week"
              onClick={() => window.print()}
            >
              {he.print.button}
            </button>
          )}
          {canEdit && days && clearableDays(dates).length > 0 && (
            <button
              type="button"
              className="button-secondary small"
              onClick={() =>
                setClearing({
                  title: he.clear.weekTitle(formatDayMonth(start), formatDayMonth(end)),
                  days: clearableDays(dates),
                })
              }
            >
              {he.week.clearWeek}
            </button>
          )}
        </div>
      </header>

      {undo && (
        <div className="undo-bar card" role="status">
          <span>
            {undo.status === 'error' ? he.clear.undoError : he.clear.cleared(mealCount(undo.days))}
          </span>
          <button
            type="button"
            className="button-secondary small push-end"
            disabled={undo.status === 'undoing'}
            onClick={handleUndo}
          >
            {undo.status === 'undoing' ? he.clear.undoing : he.clear.undo}
          </button>
        </div>
      )}

      {canEdit && days && weekLocked && (
        <p className="notice-inline">{pastWeek ? he.lock.pastWeekLocked : he.lock.weekLocked}</p>
      )}
      {canEdit && days && !weekLocked && daysWithMeals(dates).length === 0 && (
        <p className="notice-inline">{he.week.emptyWeekHint}</p>
      )}
      {!canEdit && (
        <p className="notice-inline">
          {role === 'requester' ? he.week.requesterNotice : he.week.viewerNotice}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {he.week.error}
        </p>
      )}
      {!days && !error && <p className="notice">{he.loading}</p>}

      {days && WITH_PROGRESS.includes(layout) && (
        <WeekProgress
          {...weekProgress(days, dates, mealTypes)}
          slots={dates.flatMap((date) =>
            mealTypes.map((mealType) => {
              const entry = days[date]?.meals[mealType]
              return {
                key: `${date}-${mealType}`,
                mealType,
                filled: Boolean(entry && !entry.skipped && (entry.items.length > 0 || entry.note)),
              }
            }),
          )}
          mealTypes={mealTypes}
        />
      )}

      {days && focused && (
        <div className="day-strip" role="group" aria-label={he.week.dayStrip}>
          {dates.map((date) => {
            const hasMeals = Object.keys(days[date]?.meals ?? {}).length > 0
            return (
              <button
                key={date}
                type="button"
                className={[
                  'day-chip',
                  date === todayDate ? 'today' : '',
                  hasMeals ? 'has-meals' : '',
                ].join(' ')}
                aria-pressed={date === focusDate}
                onClick={() => {
                  setPicked({ start, date })
                  // במחשב כל הימים מוצגים: גוללים אל היום
                  document
                    .getElementById(`day-${date}`)
                    ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
                }}
              >
                <span className="day-chip-name" aria-hidden="true">
                  {weekdayShort(date)}
                </span>
                <span className="day-chip-date" aria-hidden="true">
                  {Number(date.slice(8))}
                </span>
                <span className="visually-hidden">{formatDayTitle(date)}</span>
                <span className="day-chip-bars" aria-hidden="true">
                  {mealTypes.map((m) => {
                    const entry = days[date]?.meals[m]
                    const filled = Boolean(entry && !entry.skipped && entry.items.length > 0)
                    return <span key={m} data-meal={m} className={filled ? 'filled' : ''} />
                  })}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {days && (
        <ol className={focused ? 'days focus' : 'days'} data-meals={mealTypes.length}>
          {dates.map((date) => {
            const day = days[date]
            const isToday = date === todayDate
            const locked = isLocked(date)
            const canChange = canEdit && !locked
            return (
              <li
                key={date}
                id={`day-${date}`}
                className={[
                  'day card',
                  isToday ? 'today' : '',
                  locked ? 'locked' : '',
                  focused && date === focusDate ? 'selected' : '',
                ].join(' ')}
              >
                <div className="day-header">
                  {/* v2.1.0: בפריסות הסגנונות רק מספר היום. החודש כבר בכותרת השבוע */}
                  <h3>
                    {canEdit ? (
                      <DayMenu title={formatDayTitle(date)} actions={dayActions(date)}>
                        {dayLabel(date, isToday)}
                      </DayMenu>
                    ) : (
                      dayLabel(date, isToday)
                    )}
                  </h3>
                  {isToday && <span className="badge">{he.week.today}</span>}
                  <TimeBadge level={dayTime(date)} className="badge" />
                  {locked && <span className="badge lock-badge">{he.lock.badge}</span>}
                  {(tasksByDate.get(date) ?? []).length > 0 && (
                    <ul className="advance-tasks" aria-label={he.schedule.aheadTitle}>
                      {tasksByDate.get(date)!.map((t, k) => (
                        <li key={k}>
                          {he.schedule.ahead(
                            formatTime(t.at),
                            he.prep.advanceKinds[t.kind],
                            t.name,
                            t.mealDate === date
                              ? he.mealTypes[t.mealType]
                              : `${he.mealTypes[t.mealType]} של ${weekdayName(t.mealDate)}`,
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <ul className="meals">
                  {mealTypes.map((mealType) => {
                    const entry = day?.meals[mealType]
                    const content = (
                      <>
                        <span className="meal-type">
                          <span className="meal-icon" aria-hidden="true">
                            <MealIcon mealType={mealType} />
                          </span>
                          <span
                            className="meal-type-name"
                            data-short={
                              he.mealTypesShort[mealType as keyof typeof he.mealTypesShort]
                            }
                          >
                            {he.mealTypes[mealType]}
                          </span>
                        </span>
                        <span className="meal-content">
                          {entry?.skipped ? (
                            <span className="muted">{he.week.skipped}</span>
                          ) : entry && entry.items.length > 0 ? (
                            <span className="week-items">
                              {arrangeMeal(withCurrentFood(entry.items, foods), foods).map(
                                ({ item: i, joined }, n) => (
                                  <span
                                    key={n}
                                    className={joined ? 'week-item with-sauce' : 'week-item'}
                                  >
                                    {n > 0 && (
                                      <span className="week-item-sep">
                                        {joined ? ' + ' : ' · '}
                                      </span>
                                    )}
                                    {i.name}
                                    {i.leftoverFrom && <LeftoverSticker />}
                                    {/* מנות מוצגות רק כשהן שונות ממספר הסועדים */}
                                    {i.servings && i.servings !== groupSize(i, entry.diners)
                                      ? ` (${i.servings})`
                                      : null}
                                    {i.dinerIds && (
                                      <span className="muted small item-for">
                                        {' '}
                                        ({itemForLabel(i, planner.settings.diners)})
                                      </span>
                                    )}
                                  </span>
                                ),
                              )}
                            </span>
                          ) : !entry?.note ? (
                            <span className="muted">{canChange ? he.week.add : he.week.empty}</span>
                          ) : null}
                          {entry?.note && <span className="meal-note">{entry.note}</span>}
                        </span>
                        {entry &&
                          !entry.skipped &&
                          !sameEaters(
                            eatersOf(entry, planner.settings, mealType),
                            defaultEaters(planner.settings, mealType),
                          ) && (
                            <span className="tag diners-badge">
                              {eatersLabel(
                                eatersOf(entry, planner.settings, mealType),
                                planner.settings.diners,
                              )}
                            </span>
                          )}
                        <TimeBadge level={mealBadge(date, mealType)} className="tag" />
                        {ovenBadge(date, mealType, 'tag')}
                        {cooks.length > 1 && !entry?.skipped && cookOf(date, mealType, entry) && (
                          <span className="tag cook-tag">
                            {he.cooks.badge(nameOf(cookOf(date, mealType, entry)!))}
                          </span>
                        )}
                      </>
                    )
                    return (
                      <li
                        key={mealType}
                        data-meal={mealType}
                        className={otherCook(date, mealType, entry) ? 'other-cook' : undefined}
                        data-filled={
                          entry && !entry.skipped && entry.items.length > 0 ? 'true' : undefined
                        }
                      >
                        {canEdit ? (
                          <button
                            type="button"
                            className={entry?.skipped ? 'meal-row skipped' : 'meal-row'}
                            onClick={() => setEditing({ date, mealType })}
                          >
                            {content}
                          </button>
                        ) : (
                          <div className="meal-row">{content}</div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </li>
            )
          })}
        </ol>
      )}

      {days && layout === 'pastel' && (
        <div className="meal-lanes" role="group" aria-label={he.week.title}>
          <div className="lane-days">
            <span />
            {dates.map((date) => {
              // v2.6.0: גם בפסטל, לחיצה על היום פותחת את התפריט שלו, ויש סטיקר "מעט זמן"
              const label = (
                <>
                  <span className="lane-day-name">{weekdayName(date)}</span>
                  <span className="lane-day-date">{Number(date.slice(8))}</span>
                  <TimeBadge level={dayTime(date)} className="badge lane-quick" />
                  {isLocked(date) && (
                    <span className="badge lock-badge lane-lock">{he.lock.badge}</span>
                  )}
                </>
              )
              return (
                <span key={date} className={date === todayDate ? 'lane-day today' : 'lane-day'}>
                  {canEdit ? (
                    <DayMenu title={formatDayTitle(date)} actions={dayActions(date)}>
                      {label}
                    </DayMenu>
                  ) : (
                    label
                  )}
                </span>
              )
            })}
          </div>
          {mealTypes.map((mealType) => (
            <section
              key={mealType}
              className="lane"
              data-meal={mealType}
              aria-label={he.mealTypes[mealType]}
            >
              <div className="lane-label">
                <span className="lane-icon" aria-hidden="true">
                  <MealIcon mealType={mealType} />
                </span>
                <span>{he.mealTypes[mealType]}</span>
              </div>
              {dates.map((date) => {
                const entry = days[date]?.meals[mealType]
                const items =
                  entry && !entry.skipped
                    ? arrangeMeal(withCurrentFood(entry.items, foods), foods)
                    : []
                const filled = items.length > 0 || Boolean(entry?.note) || Boolean(entry?.skipped)
                const label = `${he.mealTypes[mealType]}, ${formatDayTitle(date)}`
                const locked = isLocked(date)
                const body = filled ? (
                  <>
                    <span className="visually-hidden">{label}: </span>
                    {entry?.skipped && <span className="muted">{he.week.skipped}</span>}
                    {items.map(({ item: i, joined }, n) => (
                      <span key={n} className={joined ? 'lane-item with-sauce' : 'lane-item'}>
                        {joined && <span className="sauce-plus">+ </span>}
                        {i.name}
                        {i.leftoverFrom && <LeftoverSticker />}
                        {i.dinerIds && (
                          <span className="small item-for">
                            {' '}
                            ({itemForLabel(i, planner.settings.diners)})
                          </span>
                        )}
                      </span>
                    ))}
                    {entry?.note && <span className="meal-note">{entry.note}</span>}
                  </>
                ) : (
                  <>
                    {!locked && <span aria-hidden="true">+</span>}
                    <span className="visually-hidden">
                      {canEdit && !locked ? he.week.add : he.week.empty}: {label}
                    </span>
                  </>
                )
                const timeSticker = (
                  <>
                    <TimeBadge level={mealBadge(date, mealType)} className="badge lane-quick" />
                    {ovenBadge(date, mealType, 'badge lane-quick')}
                  </>
                )
                const className = [
                  'lane-cell',
                  filled ? 'filled' : 'empty',
                  date === todayDate ? 'today' : '',
                  otherCook(date, mealType, entry) ? 'other-cook' : '',
                  locked ? 'locked' : '',
                ].join(' ')
                return canEdit ? (
                  <button
                    key={date}
                    type="button"
                    className={className}
                    onClick={() => setEditing({ date, mealType })}
                  >
                    {body}
                    {timeSticker}
                  </button>
                ) : (
                  <div key={date} className={className}>
                    {body}
                    {timeSticker}
                  </div>
                )
              })}
            </section>
          ))}
        </div>
      )}

      {days && (
        <WeekMeat
          plannerId={planner.id}
          uid={uid}
          start={start}
          dates={dates}
          days={days}
          foods={foods}
          available={availableMeat}
          canChange={canEdit && !weekLocked}
        />
      )}

      {days && (
        <WeekRequests
          planner={planner}
          uid={uid}
          role={role}
          start={start}
          dates={dates}
          days={days}
          foods={foods}
          mealTypes={mealTypes}
          requests={weekRequests}
          availableMeat={availableMeat}
        />
      )}

      {days && (
        <PrintWeek
          plannerName={planner.name}
          dates={dates}
          days={days}
          mealTypes={mealTypes}
          foods={foods}
          settings={planner.settings}
          cookName={(date, mealType) => {
            const cook = cookOf(date, mealType, days[date]?.meals[mealType])
            return cooks.length > 1 && cook ? nameOf(cook) : undefined
          }}
          tasksByDate={tasksByDate}
        />
      )}

      {canEdit && days && focused && !weekLocked && (
        <button type="button" className="week-fab" onClick={() => openRecommend('week', dates)}>
          <span aria-hidden="true">✦</span>
          <span className="week-fab-label">{he.recommend.week}</span>
        </button>
      )}

      {editing && (
        <MealEditor
          plannerId={planner.id}
          uid={uid}
          date={editing.date}
          mealType={editing.mealType}
          entry={withCanonicalCook(days?.[editing.date]?.meals[editing.mealType])}
          foods={foods}
          settings={planner.settings}
          templates={planner.settings.mealTemplates}
          days={Object.values(days ?? {})}
          maxMinutesFor={(level) => maxMinutesOf(level, planner.settings)}
          defaultTime={inheritedTime(
            editing.date,
            editing.mealType,
            days?.[editing.date],
            planner.settings,
          )}
          cooks={cooks}
          defaultCook={canonicalOrUndefined(
            defaultCook(planner.settings, dayOfWeek(editing.date), editing.mealType),
          )}
          availableMeat={availableMeat}
          weekStartDay={planner.settings.weekStartDay}
          weekLimits={weekLimits}
          defaultNoOven={defaultNoOven(planner.settings, dayOfWeek(editing.date), editing.mealType)}
          readOnly={isLocked(editing.date)}
          onClose={() => setEditing(undefined)}
        />
      )}

      {recommending && days && (
        <RecommendDialog
          plannerId={planner.id}
          uid={uid}
          kind={recommending.kind}
          dates={recommending.dates}
          targets={recommending.targets}
          foods={foods}
          settings={planner.settings}
          days={Object.values(days ?? {})}
          cooks={cooks}
          requests={weekRequests}
          availableMeat={availableMeat}
          weekDays={days ?? {}}
          weekDates={dates}
          requesterName={(id) => requesterName(planner, id)}
          onClose={() => setRecommending(undefined)}
        />
      )}

      {clearing && (
        <ClearDialog
          plannerId={planner.id}
          title={clearing.title}
          days={clearing.days}
          onCleared={(cleared) => {
            setClearing(undefined)
            setUndo({ days: cleared, status: 'idle' })
            pushUndo({ kind: 'clear', plannerId: planner.id, uid, days: cleared })
          }}
          onClose={() => setClearing(undefined)}
        />
      )}

      {copying?.kind === 'day' && (
        <CopyDialog
          kind="day"
          plannerId={planner.id}
          uid={uid}
          from={copying.date}
          meals={days?.[copying.date]?.meals ?? {}}
          weekStartDay={weekStartDay}
          onClose={() => setCopying(undefined)}
        />
      )}
      {copying?.kind === 'week' && days && (
        <CopyDialog
          kind="week"
          plannerId={planner.id}
          uid={uid}
          from={start}
          days={days}
          weekStartDay={weekStartDay}
          onClose={() => setCopying(undefined)}
        />
      )}
    </section>
  )
}

type Slot = { key: string; mealType: MealType; filled: boolean }

/**
 * כמה ארוחות בשבוע כבר מתוכננות (פופ ופסטל). בפופ: פס מחולק, משבצת לכל ארוחה בצבע
 * שלה, עם מקרא. בפסטל: פס התקדמות רציף.
 */
function WeekProgress({
  planned,
  total,
  slots,
  mealTypes,
}: {
  planned: number
  total: number
  slots: Slot[]
  mealTypes: MealType[]
}) {
  return (
    <div className="week-progress card" role="status">
      <span className="week-progress-title">{he.week.progressLabel}</span>
      <progress max={Math.max(total, 1)} value={planned} aria-label={he.week.progressLabel} />
      <span className="week-segments" aria-hidden="true">
        {slots.map((s) => (
          <span key={s.key} data-meal={s.mealType} className={s.filled ? 'filled' : ''} />
        ))}
      </span>
      <span className="small week-progress-count">{he.week.progress(planned, total)}</span>
      <span className="week-legend" aria-hidden="true">
        {mealTypes.map((m) => (
          <span key={m} data-meal={m}>
            <i />
            {he.mealTypes[m]}
          </span>
        ))}
      </span>
    </div>
  )
}
