import { useMemo, useState } from 'react'
import { addRequest, removeRequest } from '../data/requests'
import type { FoodWithId } from '../data/foods'
import {
  canEditRole,
  canRequestRole,
  type Day,
  type FoodRequestWithId,
  type MealType,
  type PlannerWithId,
  type Role,
} from '../data/types'
import { allowedOn, preparedFor } from '../foods/limits'
import { he } from '../i18n/he'
import { writeOrQueue } from '../net/offline'
import { fulfilledAt } from '../requests/requests'
import { requesterName, requestWhen } from '../requests/labels'
import { CATEGORY_ICONS, matchScore, normalizeText } from '../search/foodSearch'
import type { ISODate } from '../week/dates'
import { formatShort, weekdayName } from '../week/format'
import { Modal } from './Modal'
import { isAvailable, type AvailableMeat } from '../meat/meat'

type Props = {
  planner: PlannerWithId
  uid: string
  role: Role
  /** תחילת השבוע המוצג, שנשמרת בבקשה */
  start: ISODate
  dates: ISODate[]
  days: Record<ISODate, Day | undefined>
  foods: FoodWithId[]
  mealTypes: readonly MealType[]
  /** הבקשות של השבוע (requestsOfWeek) */
  requests: FoodRequestWithId[]
  /** v2.21.0: הבשר שזמין השבוע (DESIGN §5.15) */
  availableMeat: AvailableMeat
}

/**
 * v2.13.0: "בקשות לשבוע" במסך השבוע (DESIGN §5.12). מבקש, עורך ובעלים מוסיפים
 * בקשה למאכל מהמאגר, ואפשר לציין יום וארוחה. כל אחד מוחק בקשות שלו, ועורך ובעלים
 * כל בקשה. ליד בקשה שכבר בתפריט כתוב איפה.
 */
export function WeekRequests({
  planner,
  uid,
  role,
  start,
  dates,
  days,
  foods,
  mealTypes,
  requests,
  availableMeat,
}: Props) {
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState(false)
  const byId = useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods])
  const canRequest = canRequestRole(role)

  const remove = async (id: string) => {
    setError(false)
    try {
      await writeOrQueue(removeRequest(planner.id, id))
    } catch (e) {
      console.error(e)
      setError(true)
    }
  }

  if (!canRequest && requests.length === 0) return null

  return (
    <section className="week-requests card" aria-labelledby="week-requests-title">
      <div className="week-requests-header">
        <h3 id="week-requests-title">
          {he.requests.title}
          {requests.length > 0 && (
            <span className="muted small"> · {he.requests.count(requests.length)}</span>
          )}
        </h3>
        {canRequest && (
          <button
            type="button"
            className="button-secondary small push-end"
            onClick={() => setAdding(true)}
          >
            + {he.requests.add}
          </button>
        )}
      </div>
      <p className="muted small">{he.requests.hint}</p>
      {requests.length === 0 ? (
        <p className="muted">{he.requests.empty}</p>
      ) : (
        <ul className="request-list">
          {requests.map((r) => {
            const food = byId.get(r.foodId)
            const name = food && !food.archived ? food.name : he.requests.missingFood
            const when = requestWhen(r)
            const at = fulfilledAt(r, days, dates)
            const mine = r.requestedBy === uid
            return (
              <li key={r.id} className={at ? 'request fulfilled' : 'request'}>
                <span className="request-food">
                  <span aria-hidden="true">{CATEGORY_ICONS[food?.categories[0] ?? 'other']} </span>
                  {name}
                </span>
                {when && <span className="tag">{when}</span>}
                {food && !at && !isAvailable(food, availableMeat) && (
                  <span className="tag">{he.meat.unavailable}</span>
                )}
                <span className="muted small">
                  {he.requests.by(requesterName(planner, r.requestedBy))}
                </span>
                {at && (
                  <span className="request-in-menu small">
                    ✓ {he.requests.inMenu(requestWhen(at))}
                  </span>
                )}
                {(mine ? canRequest : canEditRole(role)) && (
                  <button
                    type="button"
                    className="icon-button push-end"
                    aria-label={he.requests.remove(name)}
                    title={he.requests.remove(name)}
                    onClick={() => void remove(r.id)}
                  >
                    ✕
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {error && (
        <p className="error small" role="alert">
          {he.requests.removeError}
        </p>
      )}
      {adding && (
        <RequestDialog
          plannerId={planner.id}
          uid={uid}
          start={start}
          dates={dates}
          foods={foods}
          mealTypes={mealTypes}
          onClose={() => setAdding(false)}
        />
      )}
    </section>
  )
}

type DialogProps = {
  plannerId: string
  uid: string
  start: ISODate
  dates: ISODate[]
  foods: FoodWithId[]
  mealTypes: readonly MealType[]
  onClose: () => void
}

/** חיפוש מאכל במאגר לפי שם, כמו בעורך הארוחה (סלחני), בלי הקשר של ארוחה */
function findFoods(foods: FoodWithId[], search: string, limit = 8): FoodWithId[] {
  const typed = normalizeText(search).length > 0
  return foods
    .filter((f) => !f.archived)
    .map((food) => ({ food, score: typed ? matchScore(food.name, search) : food.favorite ? 1 : 0 }))
    .filter((r) => (typed ? r.score > 0 : true))
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name, 'he'))
    .slice(0, limit)
    .map((r) => r.food)
}

function RequestDialog({ plannerId, uid, start, dates, foods, mealTypes, onClose }: DialogProps) {
  const [search, setSearch] = useState('')
  const [food, setFood] = useState<FoodWithId>()
  const [date, setDate] = useState<ISODate | ''>('')
  const [mealType, setMealType] = useState<MealType | ''>('')
  const [status, setStatus] = useState<'idle' | 'saving' | 'error' | 'invalid'>('idle')
  const results = useMemo(() => findFoods(foods, search), [foods, search])
  // ארוחות שהמאכל מתאים להן, מתוך הארוחות בלוח. מאכל בלי אף אחת: כל הארוחות בלוח
  const meals = useMemo(() => {
    const fits = mealTypes.filter(
      (m) => !food || (food.mealTypes.includes(m) && preparedFor(food, m)),
    )
    return fits.length > 0 ? fits : mealTypes
  }, [food, mealTypes])

  // v2.20.0: רק ימים שמותר להכין בהם את המאכל. בשבוע תמיד יש יום כזה
  const allowedDates = dates.filter((d) => !food || allowedOn(food, d))

  const save = async () => {
    if (!food) {
      setStatus('invalid')
      return
    }
    setStatus('saving')
    try {
      await writeOrQueue(
        addRequest(plannerId, uid, {
          foodId: food.id,
          week: start,
          ...(date && allowedDates.includes(date) ? { date } : {}),
          ...(mealType && meals.includes(mealType) ? { mealType } : {}),
        }),
      )
      onClose()
    } catch (e) {
      console.error(e)
      setStatus('error')
    }
  }

  return (
    <Modal
      open
      title={he.requests.addTitle}
      onClose={onClose}
      width={30}
      footer={
        <>
          <button
            type="button"
            className="button-primary"
            disabled={status === 'saving'}
            onClick={save}
          >
            {status === 'saving' ? he.requests.saving : he.requests.save}
          </button>
          <button type="button" className="button-secondary" onClick={onClose}>
            {he.modal.cancel}
          </button>
        </>
      }
    >
      {food ? (
        <p className="request-chosen">
          <strong>{he.requests.chosen(food.name)}</strong>{' '}
          <button
            type="button"
            className="button-secondary small"
            onClick={() => {
              setFood(undefined)
              setSearch('')
            }}
          >
            {he.requests.change}
          </button>
        </p>
      ) : (
        <div className="field combobox">
          <input
            type="search"
            value={search}
            placeholder={he.requests.search}
            aria-label={he.requests.search}
            data-autofocus
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results[0]) {
                e.preventDefault()
                setFood(results[0])
              }
            }}
          />
          {results.length > 0 ? (
            <ul className="suggestions" aria-label={he.search.results}>
              {results.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setFood(f)
                      setStatus('idle')
                    }}
                  >
                    <span className="food-icon" aria-hidden>
                      {CATEGORY_ICONS[f.categories[0] ?? 'other']}
                    </span>
                    <span className="suggestion-text">
                      <span className="suggestion-name">
                        {f.favorite && <span aria-hidden>★ </span>}
                        {f.name}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            search.trim() && <p className="muted small">{he.requests.noResults}</p>
          )}
        </div>
      )}
      <div className="request-when">
        <label className="field">
          <span>{he.requests.day}</span>
          <select
            value={allowedDates.includes(date) ? date : ''}
            onChange={(e) => setDate(e.target.value)}
          >
            <option value="">{he.requests.anyDay}</option>
            {allowedDates.map((d) => (
              <option key={d} value={d}>
                {weekdayName(d)} {formatShort(d)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{he.requests.meal}</span>
          <select value={mealType} onChange={(e) => setMealType(e.target.value as MealType | '')}>
            <option value="">{he.requests.anyMeal}</option>
            {meals.map((m) => (
              <option key={m} value={m}>
                {he.mealTypes[m]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {status === 'invalid' && <p className="error small">{he.requests.chooseFood}</p>}
      {status === 'error' && (
        <p className="error" role="alert">
          {he.requests.error}
        </p>
      )}
    </Modal>
  )
}
