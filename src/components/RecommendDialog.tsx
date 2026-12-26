import { useEffect, useState } from 'react'
import { saveMeals } from '../data/days'
import type { FoodWithId } from '../data/foods'
import {
  dinersFor,
  LIMITS,
  MEAL_TYPES,
  TIME_LEVELS,
  type Day,
  type FoodRequestWithId,
  type MealEntry,
  type MealItem,
  type PlannerSettings,
  type TimeLevel,
} from '../data/types'
import { isNoOven } from '../foods/limits'
<<<<<<< HEAD
import { servedIn, weekLimitsOf } from '../foods/weekLimits'
=======
>>>>>>> origin/main
import { he } from '../i18n/he'
import { loadUsage } from '../recommend/history'
import {
  recommendMany,
  targetKey,
  templateFor,
  type PlanTarget,
  type Usage,
} from '../recommend/recommend'
import type { ISODate } from '../week/dates'
import { formatDayTitle, formatShort, weekdayName } from '../week/format'
import { Modal } from './Modal'
import { TimeBadge } from './TimeBadge'
import { writeOrQueue } from '../net/offline'
import { pushUndo, snapshotOf } from '../shortcuts/undo'
import { leftoversFor } from '../week/leftovers'
import { inheritedTime, maxMinutesOf, mealTime } from '../prep/prep'
import { cookFor, type CookOption } from '../cooks/cooks'
import { neededCategories } from '../search/foodSearch'
import {
  fulfilledAt,
  placeRequests,
  requestedFoodIds,
  type RequestPlacement,
} from '../requests/requests'
import { requestWhen } from '../requests/labels'
import { meatFoods, type AvailableMeat } from '../meat/meat'

type Props = {
  plannerId: string
  uid: string
  kind: 'day' | 'week'
  /** הימים שההמלצה עליהם (גם אם אין בהם ארוחה ריקה) */
  dates: ISODate[]
  /** הארוחות הריקות שממליצים עליהן, לפי הסדר */
  targets: PlanTarget[]
  foods: FoodWithId[]
  /** הימים הטעונים, לחישוב שאריות (DESIGN §5.4) */
  days: Day[]
  settings: PlannerSettings
  /** v1.10.0: חברי הלוח, לשם המבשל */
  cooks?: CookOption[]
  /** v2.13.0: הבקשות של השבוע, והתפריט של כל השבוע כדי לדעת מה כבר בו (DESIGN §5.12) */
  requests?: FoodRequestWithId[]
  weekDays?: Record<ISODate, Day | undefined>
  weekDates?: ISODate[]
  requesterName?: (id: string) => string
  /** v2.21.0: הבשר שזמין השבוע (DESIGN §5.15) */
  availableMeat?: AvailableMeat
  onClose: () => void
}

type Draft = { key: string; plan: Map<string, MealItem[]>; placement: RequestPlacement }

/** מספר הסועדים בכל ארוחה, כטקסט מהשדה. "0" או ריק: הארוחה לא רלוונטית */
type DinersPlan = Record<string, string>

function dinersCount(text: string | undefined): number | undefined {
  const n = Number(text)
  return text?.trim() && Number.isInteger(n) && n >= 0 && n <= LIMITS.dinersMax ? n : undefined
}

/**
 * המלצה ליום או לשבוע (DESIGN §5.3). שלב ראשון (v1.2.0): כמה סועדים בכל ארוחה,
 * ו-0 או X לארוחה לא רלוונטית. שלב שני: טיוטה שממלאת רק ארוחות ריקות,
 * ונשמרת רק באישור. "הגרלה מחדש" מחליפה את כל הטיוטה.
 */
export function RecommendDialog({
  plannerId,
  uid,
  kind,
  dates,
  targets,
  foods,
  days,
  settings,
  cooks = [],
  requests = [],
  weekDays = {},
  weekDates = dates,
  requesterName = () => '?',
  availableMeat = null,
  onClose,
}: Props) {
  const [usage, setUsage] = useState<Usage>()
  const [draft, setDraft] = useState<Draft>()
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const [diners, setDiners] = useState<DinersPlan>(() =>
    Object.fromEntries(targets.map((t) => [targetKey(t), String(dinersFor(settings, t.mealType))])),
  )
  const [step, setStep] = useState<'setup' | 'draft'>('setup')
  const targetsKey = targets.map(targetKey).join(',')

  // v1.10.0: מי מבשל: מה שנקבע בארוחה, ואם לא, ברירת המחדל (DESIGN §5.8)
  const entryOf = (t: PlanTarget) => days.find((d) => d.date === t.date)?.meals[t.mealType]
  const cookOf = (t: PlanTarget) => cookFor(t.date, t.mealType, entryOf(t), settings)
  // v2.20.0: ארוחה בלי תנור (DESIGN §5.14)
  const noOvenOf = (t: PlanTarget) => isNoOven(settings, t.mealType, entryOf(t))
<<<<<<< HEAD
  // v2.22.0: כמה זמן יש לכל ארוחה. מתחיל ממה שכבר נקבע, וניתן לשינוי בטבלה (DESIGN §5.5)
  const dayOf = (t: PlanTarget) => days.find((d) => d.date === t.date)
  const [times, setTimes] = useState<Record<string, TimeLevel>>(() =>
    Object.fromEntries(
      targets.map((t) => [targetKey(t), mealTime(t.date, t.mealType, dayOf(t), settings)]),
    ),
  )
  const timeOf = (t: PlanTarget): TimeLevel => times[targetKey(t)] ?? 'normal'
  /** נשמר בארוחה רק כשהוא שונה מברירת המחדל שלה */
  const timeEntry = (t: PlanTarget) =>
    timeOf(t) === inheritedTime(t.date, t.mealType, dayOf(t), settings) ? {} : { time: timeOf(t) }
=======
>>>>>>> origin/main
  const nameOf = (id: string) => cooks.find((c) => c.id === id)?.name ?? '?'
  const dinersOf = (t: PlanTarget) => dinersCount(diners[targetKey(t)])
  const dinersValid = targets.every((t) => dinersOf(t) !== undefined)
  const active = targets.filter((t) => (dinersOf(t) ?? 0) > 0)
  const skipped = targets.filter((t) => dinersOf(t) === 0)

  // v2.13.0: בקשות שעוד לא בתפריט. בהמלצה ליום: רק מה שלא ביקשו ליום אחר
  const foodName = (id: string) => foods.find((f) => f.id === id)?.name ?? '?'
  const openRequests = requests.filter(
    (r) =>
      !fulfilledAt(r, weekDays, weekDates) &&
      (kind === 'week' || !r.date || dates.includes(r.date)),
  )
  const [skippedRequests, setSkippedRequests] = useState<ReadonlySet<string>>(new Set())
  const usedRequests = openRequests.filter((r) => !skippedRequests.has(r.id))
  const toggleRequest = (id: string) =>
    setSkippedRequests((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const roll = (history: Usage) => {
    // v2.23.0: מה כבר בתפריט, למספר הפעמים שמותר בשבוע (DESIGN §5.16)
    const week = {
      served: servedIn(days),
      weekStartDay: settings.weekStartDay,
      limits: weekLimitsOf(settings),
    }
    const placement = placeRequests(active, usedRequests, foods, {
      cookFor: cookOf,
      noOvenFor: noOvenOf,
      rng: Math.random,
      availableMeat,
      week,
    })
    setDraft({
      key: targetsKey,
      placement,
      plan: recommendMany(active, {
        foods,
        usage: history,
        rng: Math.random,
        templates: settings.mealTemplates,
        diners: settings.defaultDiners,
        dinersFor: (t) => dinersOf(t) ?? dinersFor(settings, t.mealType),
        leftoversFor: (t) => leftoversFor(t, days, foods),
        maxMinutesFor: (t) => maxMinutesOf(timeOf(t), settings),
        cookFor: cookOf,
<<<<<<< HEAD
        availableMeat,
        week,
=======
>>>>>>> origin/main
        noOvenFor: noOvenOf,
        requestedFor: (t) => requestedFoodIds(placement, t),
      }),
    })
  }

  useEffect(() => {
    let cancelled = false
    loadUsage(plannerId, targets)
      .then((history) => {
        if (!cancelled) setUsage(history)
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [plannerId, targetsKey]) // oxlint-disable-line react-hooks/exhaustive-deps

  const plan = step === 'draft' && draft?.key === targetsKey ? draft.plan : undefined
  const placement = plan ? draft?.placement : undefined
  // בהמלצה ליום, בקשה בלי יום שלא נכנסה תחכה ליום אחר, ולא מוצגת כבעיה
  const unplaced = (placement?.unplaced ?? []).filter((u) => kind === 'week' || u.request.date)
  const filled = active.filter((t) => (plan?.get(targetKey(t))?.length ?? 0) > 0)

  const next = () => {
    if (!usage || !dinersValid) return
    roll(usage)
    setStep('draft')
  }

  const save = async () => {
    if (!plan) return
    setStatus('saving')
    try {
      const entries: { date: ISODate; mealType: PlanTarget['mealType']; entry: MealEntry }[] = [
        ...filled.map((t) => ({
          ...t,
          entry: {
            items: plan.get(targetKey(t))!,
            diners: dinersOf(t)!,
            source: 'recommended' as const,
            ...(entryOf(t)?.cook ? { cook: entryOf(t)!.cook } : {}),
            ...(entryOf(t)?.noOven !== undefined ? { noOven: entryOf(t)!.noOven } : {}),
<<<<<<< HEAD
            ...timeEntry(t),
=======
>>>>>>> origin/main
          },
        })),
        // v2.22.0: ארוחה שהזמן שלה השתנה ולא נמצא לה מאכל: שומרים רק את הזמן
        ...active
          .filter(
            (t) =>
              !filled.includes(t) && timeOf(t) !== mealTime(t.date, t.mealType, dayOf(t), settings),
          )
          .map((t) => {
            const { time: _old, ...entry } = entryOf(t) ?? {
              items: [],
              source: 'manual' as const,
            }
            return { ...t, entry: { ...entry, diners: dinersOf(t)!, ...timeEntry(t) } }
          }),
        // ארוחות שסומנו כלא רלוונטיות נשמרות ככאלה
        ...skipped.map((t) => ({
          ...t,
          entry: {
            items: [],
            diners: dinersFor(settings, t.mealType),
            source: 'manual' as const,
            skipped: true as const,
          },
        })),
      ]
      const before = snapshotOf(
        days,
        entries.map((e) => e.date),
      )
      await writeOrQueue(saveMeals(plannerId, uid, entries))
      pushUndo({ kind: 'recommend', plannerId, uid, days: before })
      onClose()
    } catch (error) {
      console.error(error)
      setStatus('error')
    }
  }

  const setCell = (t: PlanTarget, value: string) =>
    setDiners((d) => ({ ...d, [targetKey(t)]: value }))
  const toggleSkip = (t: PlanTarget) =>
    setCell(t, dinersOf(t) === 0 ? String(dinersFor(settings, t.mealType)) : '0')

  const dayDates = dates.filter((date) => targets.some((t) => t.date === date))
  const columns = MEAL_TYPES.filter((m) => targets.some((t) => t.mealType === m))

  return (
    <Modal
      open
      title={
        kind === 'day' ? he.recommend.dayTitle(formatDayTitle(dates[0])) : he.recommend.weekTitle
      }
      onClose={onClose}
      width={step === 'setup' ? 40 : 34}
      footer={
        step === 'setup' ? (
          <>
            <button
              type="button"
              className="button-primary"
              disabled={!usage || !dinersValid || targets.length === 0}
              onClick={next}
            >
              {usage || targets.length === 0 ? he.recommend.next : he.loading}
            </button>
            <button type="button" className="button-secondary" onClick={onClose}>
              {he.modal.cancel}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="button-primary"
              disabled={!plan || filled.length + skipped.length === 0 || status === 'saving'}
              onClick={save}
            >
              {status === 'saving' ? he.recommend.saving : he.recommend.save}
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={!usage || status === 'saving'}
              onClick={() => usage && roll(usage)}
            >
              {he.recommend.reroll}
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={status === 'saving'}
              onClick={() => setStep('setup')}
            >
              {he.recommend.back}
            </button>
            <button type="button" className="button-secondary" onClick={onClose}>
              {he.modal.cancel}
            </button>
          </>
        )
      }
    >
      {targets.length === 0 ? (
        <p>{he.recommend.nothingEmpty}</p>
      ) : step === 'setup' ? (
        <>
          <p className="muted small">{he.recommend.setupIntro}</p>
          <div className="diners-plan-wrap">
            <table className="diners-plan">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="visually-hidden">{he.recommend.dayColumn}</span>
                  </th>
                  {columns.map((m) => (
                    <th key={m} scope="col">
                      {he.mealTypes[m]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dayDates.map((date) => (
                  <tr key={date}>
                    <th scope="row">
                      {weekdayName(date)}
                      <span className="muted small"> {formatShort(date)}</span>
                    </th>
                    {columns.map((m) => {
                      const t = targets.find((x) => x.date === date && x.mealType === m)
                      if (!t) {
                        return (
                          <td key={m} className="muted" title={he.recommend.planned}>
                            —
                          </td>
                        )
                      }
                      const n = dinersOf(t)
                      const label = he.recommend.dinersCell(he.mealTypes[m], formatDayTitle(date))
                      return (
                        <td key={m} className={n === 0 ? 'skipped' : undefined}>
                          <div className="diners-cell">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={LIMITS.dinersMax}
                              aria-label={label}
                              value={diners[targetKey(t)] ?? ''}
                              aria-invalid={n === undefined}
                              onChange={(e) => setCell(t, e.target.value)}
                            />
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={he.recommend.skip(label)}
                              aria-pressed={n === 0}
                              title={he.recommend.skipHint}
                              onClick={() => toggleSkip(t)}
                            >
                              ✕
                            </button>
                          </div>
                          <select
                            className="time-select"
                            data-time={timeOf(t)}
                            aria-label={he.time.cell(he.mealTypes[m], formatDayTitle(date))}
                            value={timeOf(t)}
                            disabled={n === 0}
                            onChange={(e) => {
                              const time = e.target.value as TimeLevel
                              setTimes((all) => ({ ...all, [targetKey(t)]: time }))
                            }}
                          >
                            {TIME_LEVELS.map((level) => (
                              <option key={level} value={level}>
                                {he.time.levels[level]}
                              </option>
                            ))}
                          </select>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!dinersValid && (
            <p className="error small">{he.recommend.invalidDiners(LIMITS.dinersMax)}</p>
          )}
          {availableMeat && meatFoods(foods).length > 0 && (
            <p className="small recommend-meat">
              {he.meat.inRecommend(
                meatFoods(foods)
                  .filter((f) => availableMeat.has(f.id))
                  .map((f) => f.name),
              )}
            </p>
          )}
          {openRequests.length > 0 && (
            <fieldset className="recommend-requests">
              <legend>{he.recommend.requestsTitle}</legend>
              <p className="muted small">{he.recommend.requestsHint}</p>
              {openRequests.map((r) => {
                const when = requestWhen(r)
                return (
                  <label key={r.id} className="checkbox">
                    <input
                      type="checkbox"
                      checked={!skippedRequests.has(r.id)}
                      onChange={() => toggleRequest(r.id)}
                    />
                    <span>
                      {he.recommend.useRequest(foodName(r.foodId), requesterName(r.requestedBy))}
                      {when && <span className="tag">{when}</span>}
                    </span>
                  </label>
                )
              })}
            </fieldset>
          )}
        </>
      ) : !plan ? (
        status === 'error' ? null : (
          <p className="muted">{he.loading}</p>
        )
      ) : (
        <>
          <p className="muted small">{he.recommend.intro}</p>
          <ul className="plan-preview">
            {dayDates.map((date) => (
              <li key={date}>
                <h3>{formatDayTitle(date)}</h3>
                <dl>
                  {targets
                    .filter((t) => t.date === date)
                    .map((t) => {
                      const items = plan.get(targetKey(t)) ?? []
                      const n = dinersOf(t) ?? 0
                      const cook = cookOf(t)
                      const gap =
                        n > 0 &&
                        cook !== undefined &&
                        neededCategories(templateFor(settings.mealTemplates, t.mealType), items)
                          .length > 0
                      return (
                        <div key={t.mealType} style={{ display: 'contents' }}>
                          <dt>{he.mealTypes[t.mealType]}</dt>
                          <dd>
                            {n === 0 ? (
                              <span className="muted">{he.week.skipped}</span>
                            ) : items.length > 0 ? (
                              <>
                                {items.map((i, index) => {
                                  const by = (placement?.placed.get(targetKey(t)) ?? []).filter(
                                    (r) => r.foodId === i.foodId && !i.leftoverFrom,
                                  )
                                  return (
                                    <span key={index}>
                                      {index > 0 && ' · '}
                                      {i.leftoverFrom ? `${i.name} (${he.week.leftover})` : i.name}
                                      {by.length > 0 && (
                                        <span
                                          className="tag request-tag"
                                          title={by
                                            .map((r) =>
                                              he.recommend.requestedBy(
                                                requesterName(r.requestedBy),
                                              ),
                                            )
                                            .join(', ')}
                                        >
                                          {he.recommend.requested}
                                          <span className="visually-hidden">
                                            {' '}
                                            {by
                                              .map((r) =>
                                                he.recommend.requestedBy(
                                                  requesterName(r.requestedBy),
                                                ),
                                              )
                                              .join(', ')}
                                          </span>
                                        </span>
                                      )}
                                    </span>
                                  )
                                })}
<<<<<<< HEAD
                                <TimeBadge level={timeOf(t)} className="tag" />
=======
>>>>>>> origin/main
                                {noOvenOf(t) && <span className="tag">{he.limits.noOven}</span>}
                                {n !== dinersFor(settings, t.mealType) && (
                                  <span className="tag">{he.week.dinersBadge(n)}</span>
                                )}
                              </>
                            ) : cook ? null : (
                              <span className="muted">{he.recommend.noMatch}</span>
                            )}
                            {gap && (
                              <span className="muted small block">
                                {he.cooks.gap(nameOf(cook))}
                              </span>
                            )}
                          </dd>
                        </div>
                      )
                    })}
                </dl>
              </li>
            ))}
          </ul>
          {unplaced.length > 0 && (
            <div className="recommend-unplaced">
              <h3>{he.recommend.unplacedTitle}</h3>
              <ul>
                {unplaced.map(({ request, reason }) => (
                  <li key={request.id}>
                    {foodName(request.foodId)}
                    {requestWhen(request) && <span className="tag">{requestWhen(request)}</span>}
                    <span className="muted small"> · {he.recommend.unplaced[reason]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {status === 'error' && (
        <p className="error" role="alert">
          {he.recommend.error}
        </p>
      )}
    </Modal>
  )
}
