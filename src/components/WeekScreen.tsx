import { useEffect, useState } from 'react'
import { copyDays, subscribeDays } from '../data/days'
import { subscribeFoods, type FoodWithId } from '../data/foods'
import { dinersFor, type Day, type MealType, type PlannerWithId, type Role } from '../data/types'
import { he } from '../i18n/he'
import { addDays, startOfWeek, today, weekDates, type ISODate } from '../week/dates'
import { formatDayMonth, formatDayTitle, weekdayName, weekdayShort } from '../week/format'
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
import { MealEditor } from './MealEditor'
import { RecommendDialog } from './RecommendDialog'
import type { PlanTarget } from '../recommend/recommend'
import { writeOrQueue } from '../net/offline'
import { leftoverRange } from '../week/leftovers'
import type { StylePreference } from '../theme/styles'

type Props = {
  uid: string
  planner: PlannerWithId
  role: Role
  /** הפריסה שמוצגת (DESIGN §7.3). קלאסי: כל הימים ברשימה */
  layout?: StylePreference
}

/** פריסות שמציגות סיכום של כמה ארוחות כבר מתוכננות */
const WITH_PROGRESS: readonly StylePreference[] = ['pop', 'pastel']

type Editing = { date: ISODate; mealType: MealType }
type Copying = { kind: 'day'; date: ISODate } | { kind: 'week' }
type Clearing = { title: string; days: ClearedDays }

/** כמה זמן מוצג "ביטול" אחרי ניקוי */
const UNDO_MS = 10_000

export function WeekScreen({ uid, planner, role, layout = 'classic' }: Props) {
  const canEdit = role !== 'viewer'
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
  const days = loaded?.key === rangeKey ? loaded.days : undefined
  const [foods, setFoods] = useState<FoodWithId[]>([])
  const [error, setError] = useState(false)
  const [editing, setEditing] = useState<Editing>()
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
      targets: forDates.flatMap((date) =>
        mealTypes
          .filter((mealType) => !days?.[date]?.meals[mealType])
          .map((mealType) => ({ date, mealType })),
      ),
    })

  useEffect(() => {
    const key = `${planner.id}:${start}`
    // כולל יומיים לפני ואחרי השבוע, בשביל שאריות (DESIGN §5.4)
    const range = leftoverRange(start, end)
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
  }, [planner.id, start, end])

  // "ביטול" נעלם אחרי זמן קצוב, אלא אם השחזור באמצע או נכשל
  useEffect(() => {
    if (undo?.status !== 'idle') return
    const timer = setTimeout(() => setUndo(undefined), UNDO_MS)
    return () => clearTimeout(timer)
  }, [undo])

  const daysWithMeals = (forDates: ISODate[]): ClearedDays =>
    forDates
      .filter((date) => Object.keys(days?.[date]?.meals ?? {}).length > 0)
      .map((date) => ({ to: date, meals: days![date].meals }))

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

  const mealTypes = visibleMealTypes(planner.settings)
  const relative = weeksBetween(startOfWeek(todayDate, weekStartDay), start)

  return (
    <section className="week">
      <header className="week-header card">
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
            <span className="muted small">{he.week.relative(relative)}</span>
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
          {canEdit && days && (
            <button
              type="button"
              className="button-secondary small recommend-week"
              onClick={() => openRecommend('week', dates)}
            >
              {he.recommend.week}
            </button>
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
          {canEdit && days && daysWithMeals(dates).length > 0 && (
            <button
              type="button"
              className="button-secondary small"
              onClick={() =>
                setClearing({
                  title: he.clear.weekTitle(formatDayMonth(start), formatDayMonth(end)),
                  days: daysWithMeals(dates),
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

      {canEdit && days && daysWithMeals(dates).length === 0 && (
        <p className="notice-inline">{he.week.emptyWeekHint}</p>
      )}
      {!canEdit && <p className="notice-inline">{he.week.viewerNotice}</p>}
      {error && (
        <p className="error" role="alert">
          {he.week.error}
        </p>
      )}
      {!days && !error && <p className="notice">{he.loading}</p>}

      {days && WITH_PROGRESS.includes(layout) && (
        <WeekProgress {...weekProgress(days, dates, mealTypes)} />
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
                onClick={() => setPicked({ start, date })}
              >
                <span className="day-chip-name" aria-hidden="true">
                  {weekdayShort(date)}
                </span>
                <span className="day-chip-date" aria-hidden="true">
                  {Number(date.slice(8))}
                </span>
                <span className="visually-hidden">{formatDayTitle(date)}</span>
              </button>
            )
          })}
        </div>
      )}

      {days && (
        <ol className={focused ? 'days focus' : 'days'}>
          {dates.map((date) => {
            const day = days[date]
            const isToday = date === todayDate
            const hasMeals = Boolean(day && Object.keys(day.meals).length > 0)
            return (
              <li
                key={date}
                className={[
                  'day card',
                  isToday ? 'today' : '',
                  focused && date === focusDate ? 'selected' : '',
                ].join(' ')}
              >
                <div className="day-header">
                  <h3>
                    {weekdayName(date)}
                    <span className="muted small"> {formatDayMonth(date)}</span>
                  </h3>
                  {isToday && <span className="badge">{he.week.today}</span>}
                  {canEdit && (
                    <div className="day-actions push-end">
                      <button
                        type="button"
                        className="link-button small"
                        onClick={() => openRecommend('day', [date])}
                      >
                        {he.recommend.day}
                      </button>
                      {hasMeals && (
                        <button
                          type="button"
                          className="link-button small"
                          onClick={() => setCopying({ kind: 'day', date })}
                        >
                          {he.week.copyDay}
                        </button>
                      )}
                      {hasMeals && (
                        <button
                          type="button"
                          className="link-button small"
                          onClick={() =>
                            setClearing({
                              title: he.clear.dayTitle(formatDayTitle(date)),
                              days: daysWithMeals([date]),
                            })
                          }
                        >
                          {he.week.clearDay}
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <ul className="meals">
                  {mealTypes.map((mealType) => {
                    const entry = day?.meals[mealType]
                    const content = (
                      <>
                        <span className="meal-type">{he.mealTypes[mealType]}</span>
                        <span className="meal-content">
                          {entry?.skipped ? (
                            <span className="muted">{he.week.skipped}</span>
                          ) : entry && entry.items.length > 0 ? (
                            withCurrentFood(entry.items, foods)
                              .map((i) => {
                                const name = i.leftoverFrom
                                  ? `${i.name} (${he.week.leftover})`
                                  : i.name
                                // מנות מוצגות רק כשהן שונות ממספר הסועדים
                                return i.servings && i.servings !== entry.diners
                                  ? `${name} (${i.servings})`
                                  : name
                              })
                              .join(' · ')
                          ) : !entry?.note ? (
                            <span className="muted">{canEdit ? he.week.add : he.week.empty}</span>
                          ) : null}
                          {entry?.note && <span className="meal-note">{entry.note}</span>}
                        </span>
                        {entry &&
                          !entry.skipped &&
                          entry.diners !== dinersFor(planner.settings, mealType) && (
                            <span className="tag">{he.week.dinersBadge(entry.diners)}</span>
                          )}
                      </>
                    )
                    return (
                      <li key={mealType} data-meal={mealType}>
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

      {canEdit && days && focused && (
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
          entry={days?.[editing.date]?.meals[editing.mealType]}
          foods={foods}
          defaultDiners={dinersFor(planner.settings, editing.mealType)}
          templates={planner.settings.mealTemplates}
          kosherSeparation={planner.settings.kosherSeparation}
          days={Object.values(days ?? {})}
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

/** כמה ארוחות בשבוע כבר מתוכננות, עם פס התקדמות (פופ ופסטל) */
function WeekProgress({ planned, total }: { planned: number; total: number }) {
  return (
    <div className="week-progress card" role="status">
      <span className="week-progress-title">{he.week.progressLabel}</span>
      <progress max={Math.max(total, 1)} value={planned} aria-label={he.week.progressLabel} />
      <span className="small">{he.week.progress(planned, total)}</span>
    </div>
  )
}
