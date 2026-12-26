import { useState, type FormEvent } from 'react'
import { updatePlanner } from '../data/planners'
import {
  LIMITS,
  MEAL_TYPES,
  SNACK_MEAL_TYPES,
  dinersFor,
  visibleMealTypes,
  type MealType,
  type PlannerWithId,
  type Role,
  type WeekDay,
  TIME_LEVELS,
  type MealTimes,
  type TimeLevel,
  type WeekMeal,
  canEditRole,
} from '../data/types'
import { defaultNoOven } from '../foods/limits'
import { he } from '../i18n/he'
import { OvenToggle } from './OvenToggle'
import { SettingsCard } from './SettingsCard'
import { ChipGroup } from './ChipGroup'
import {
  DEFAULT_NORMAL_MAX_MINUTES,
  DEFAULT_QUICK_MAX_MINUTES,
  TIME_MINUTES,
  defaultTime,
} from '../prep/prep'
import { cookOptions } from '../cooks/cooks'

type Props = {
  planner: PlannerWithId
  role: Role
}

const WEEK_DAYS: readonly WeekDay[] = [0, 1, 2, 3, 4, 5, 6]

type Status = 'idle' | 'saving' | 'saved' | 'error'

export function SettingsScreen({ planner, role }: Props) {
  const readOnly = !canEditRole(role)
  const [name, setName] = useState(planner.name)
  const [weekStartDay, setWeekStartDay] = useState<WeekDay>(planner.settings.weekStartDay)
  // v2.10.0: אילו ארוחות מוצגות בלוח, כל צירוף של 1 עד 5 (DESIGN §4.2)
  const [chosenMeals, setChosenMeals] = useState<MealType[]>(() =>
    visibleMealTypes(planner.settings),
  )
  // v1.4.0: אין יותר מספר סועדים כללי. כל ארוחה מקבלת מספר משלה, וארוחה שעוד
  // אין לה מתחילה מהמספר הכללי הישן (dinersFor)
  // v2.24.0: בלוח עם רשימת סועדים זה נקבע בכרטיס "סועדים" (DESIGN §5.17)
  const named = Boolean(planner.settings.diners?.length)
  const [dinersEdits, setDinersEdits] = useState<Partial<Record<MealType, string>>>({})
  const mealDiners = Object.fromEntries(
    MEAL_TYPES.map((m) => [m, dinersEdits[m] ?? String(dinersFor(planner.settings, m))]),
  ) as Record<MealType, string>
  // v2.22.0: כמה זמן יש לכל ארוחה, בכל יום בשבוע (DESIGN §5.5). לוח ששמר ימים שלמים
  // עם מעט זמן (v1.7.0) מתחיל מ"מעט" בכל הארוחות של אותם ימים. נשמר רק מה שלא רגיל
  const [mealTimes, setMealTimes] = useState<MealTimes>(() =>
    Object.fromEntries(
      WEEK_DAYS.flatMap((d) =>
        MEAL_TYPES.map((m) => [`${d}-${m}`, defaultTime(planner.settings, d, m)]),
      ).filter(([, level]) => level !== 'normal'),
    ),
  )
  const setMealTime = (day: WeekDay, mealType: MealType, level: TimeLevel) => {
    setMealTimes((all) => {
      const key = `${day}-${mealType}` as const
      const { [key]: _old, ...others } = all
      return level === 'normal' ? others : { ...others, [key]: level }
    })
    setStatus('idle')
  }
  // v2.25.0: ארוחות בלי תנור, לפי יום וארוחה (DESIGN §5.14). לוח ששמר סוגי ארוחה (v2.20.0)
  // מתחיל מאותן ארוחות בכל הימים
  const [noOvenSlots, setNoOvenSlots] = useState<WeekMeal[]>(() =>
    WEEK_DAYS.flatMap((d) =>
      MEAL_TYPES.filter((m) => defaultNoOven(planner.settings, d, m)).map(
        (m): WeekMeal => `${d}-${m}`,
      ),
    ),
  )
  const setNoOven = (slot: WeekMeal, noOven: boolean) => {
    setNoOvenSlots((all) => (noOven ? [...all, slot] : all.filter((s) => s !== slot)))
    setStatus('idle')
  }
  const [quickMax, setQuickMax] = useState(
    String(planner.settings.quickMaxMinutes ?? DEFAULT_QUICK_MAX_MINUTES),
  )
  const [normalMax, setNormalMax] = useState(
    String(planner.settings.normalMaxMinutes ?? DEFAULT_NORMAL_MAX_MINUTES),
  )
  // v1.10.1: מי מבשל בכל ארוחה בכל יום (DESIGN §5.8). ריק: לא משנה.
  // לוח ששמר ב-v1.10.0 מבשל לכל יום מתחיל ממנו בכל הארוחות של אותו יום
  const [mealCooks, setMealCooks] = useState<Record<string, Partial<Record<MealType, string>>>>(
    () =>
      planner.settings.mealCooks ??
      Object.fromEntries(
        Object.entries(planner.settings.dayCooks ?? {}).flatMap(([day, cook]) =>
          cook ? [[day, Object.fromEntries(MEAL_TYPES.map((m) => [m, cook]))]] : [],
        ),
      ),
  )
  const setMealCook = (day: number, mealType: MealType, cook: string) => {
    setMealCooks((all) => {
      const { [mealType]: _old, ...others } = all[day] ?? {}
      return { ...all, [day]: cook ? { ...others, [mealType]: cook } : others }
    })
    setStatus('idle')
  }
  const cooks = cookOptions(planner)
  const [status, setStatus] = useState<Status>('idle')

  const trimmed = name.trim()
  const nameValid = trimmed.length > 0 && trimmed.length <= LIMITS.plannerNameMax
  const validCount = (text: string) => {
    if (!text.trim()) return false
    const n = Number(text)
    return Number.isInteger(n) && n >= LIMITS.dinersMin && n <= LIMITS.dinersMax
  }
  const mealDinersValid = named || MEAL_TYPES.every((m) => validCount(mealDiners[m]))
  const quickMaxNumber = Number(quickMax)
  const normalMaxNumber = Number(normalMax)
  const validMinutes = (n: number) =>
    Number.isInteger(n) && n >= TIME_MINUTES.min && n <= TIME_MINUTES.max
  const quickMaxValid = validMinutes(quickMaxNumber)
  const normalMaxValid = validMinutes(normalMaxNumber) && normalMaxNumber >= quickMaxNumber
  const timesValid = quickMaxValid && normalMaxValid
  const shownMeals = MEAL_TYPES.filter((m) => chosenMeals.includes(m))
  const shownMealsValid = shownMeals.length > 0

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (readOnly || !nameValid || !mealDinersValid || !timesValid || !shownMealsValid) return
    setStatus('saving')
    try {
      const {
        dayCooks: _legacy,
        mealCooks: _old,
        quickDays: _oldQuickDays,
        mealTimes: _oldTimes,
        noOvenMeals: _oldNoOvenMeals,
        noOvenSlots: _oldNoOvenSlots,
        kosherSeparation: _removed,
        ...rest
      } = planner.settings
      const chosenCooks = Object.fromEntries(
        Object.entries(mealCooks).filter(([, meals]) => Object.keys(meals).length > 0),
      )
      await updatePlanner(planner.id, {
        name: trimmed,
        settings: {
          ...rest,
          ...(Object.keys(chosenCooks).length > 0 ? { mealCooks: chosenCooks } : {}),
          ...(Object.keys(mealTimes).length > 0 ? { mealTimes } : {}),
          ...(noOvenSlots.length > 0 ? { noOvenSlots } : {}),
          weekStartDay,
          ...(named
            ? {}
            : {
                mealDiners: Object.fromEntries(MEAL_TYPES.map((m) => [m, Number(mealDiners[m])])),
              }),
          shownMeals,
          // גרסאות ישנות מציגות ארוחות ביניים לפי השדה הזה
          snacksEnabled: shownMeals.some((m) => SNACK_MEAL_TYPES.includes(m)),
          quickMaxMinutes: quickMaxNumber,
          normalMaxMinutes: normalMaxNumber,
        },
      })
      setDinersEdits({})
      setStatus('saved')
    } catch (error) {
      console.error(error)
      setStatus('error')
    }
  }

  return (
    <SettingsCard id="board" title={he.settings.title}>
      {readOnly && (
        <p className="notice-inline">
          {role === 'requester' ? he.settings.requesterNotice : he.settings.viewerNotice}
        </p>
      )}
      <form className="form" onSubmit={handleSubmit}>
        <fieldset disabled={readOnly || status === 'saving'}>
          <label className="field">
            <span>{he.settings.name}</span>
            <input
              type="text"
              value={name}
              maxLength={LIMITS.plannerNameMax}
              onChange={(e) => {
                setName(e.target.value)
                setStatus('idle')
              }}
              aria-invalid={!nameValid}
            />
            {!nameValid && (
              <small className="error">{he.settings.invalidName(LIMITS.plannerNameMax)}</small>
            )}
          </label>

          <label className="field">
            <span>{he.settings.weekStartDay}</span>
            <select
              value={weekStartDay}
              onChange={(e) => {
                setWeekStartDay(Number(e.target.value) as WeekDay)
                setStatus('idle')
              }}
            >
              {he.weekDays.map((day, index) => (
                <option key={index} value={index}>
                  {day}
                </option>
              ))}
            </select>
          </label>

          <div className="field shown-meals">
            <ChipGroup
              label={he.settings.shownMeals}
              options={MEAL_TYPES.map((m) => ({ value: m, label: he.mealTypes[m] }))}
              selected={chosenMeals}
              onChange={(next) => {
                setChosenMeals(next)
                setStatus('idle')
              }}
            />
            <small className="muted">{he.settings.shownMealsHint}</small>
            {!shownMealsValid && <small className="error">{he.settings.pickShownMeal}</small>}
          </div>

          {named && <p className="muted small">{he.diners.inSettings}</p>}
          <fieldset className="field meal-diners" hidden={named}>
            <legend>{he.settings.mealDiners}</legend>
            <div className="meal-diners-row">
              {shownMeals.map((m) => (
                <label key={m}>
                  <span>{he.mealTypes[m]}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={LIMITS.dinersMin}
                    max={LIMITS.dinersMax}
                    required={!named}
                    value={mealDiners[m]}
                    onChange={(e) => {
                      setDinersEdits((d) => ({ ...d, [m]: e.target.value }))
                      setStatus('idle')
                    }}
                    aria-invalid={!validCount(mealDiners[m])}
                  />
                </label>
              ))}
            </div>
            <small className="muted">{he.settings.mealDinersHint}</small>
            {!mealDinersValid && (
              <small className="error">
                {he.settings.invalidDiners(LIMITS.dinersMin, LIMITS.dinersMax)}
              </small>
            )}
          </fieldset>

          <div className="field quick-settings">
            <fieldset className="field meal-cooks">
              <legend>{he.time.settingsTitle}</legend>
              <small className="muted">{he.time.settingsHint}</small>
              <div className="meal-cooks-wrap">
                <table className="meal-cooks-table time-table">
                  <thead>
                    <tr>
                      <th scope="col">
                        <span className="visually-hidden">{he.recommend.dayColumn}</span>
                      </th>
                      {shownMeals.map((m) => (
                        <th key={m} scope="col">
                          {he.mealTypes[m]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {WEEK_DAYS.map((day) => (
                      <tr key={day}>
                        <th scope="row">{he.weekDays[day]}</th>
                        {shownMeals.map((m) => (
                          <td key={m}>
                            <select
                              className="time-select"
                              data-time={mealTimes[`${day}-${m}`] ?? 'normal'}
                              aria-label={he.time.settingsCell(he.mealTypes[m], he.weekDays[day])}
                              value={mealTimes[`${day}-${m}`] ?? 'normal'}
                              onChange={(e) => setMealTime(day, m, e.target.value as TimeLevel)}
                            >
                              {TIME_LEVELS.map((level) => (
                                <option key={level} value={level}>
                                  {he.time.levels[level]}
                                </option>
                              ))}
                            </select>
                            <OvenToggle
                              label={he.limits.noOvenDefault(he.mealTypes[m], he.weekDays[day])}
                              checked={noOvenSlots.includes(`${day}-${m}`)}
                              onChange={(value) => setNoOven(`${day}-${m}`, value)}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </fieldset>
            <label className="field">
              <span>{he.time.littleMax}</span>
              <input
                type="number"
                inputMode="numeric"
                min={TIME_MINUTES.min}
                max={TIME_MINUTES.max}
                value={quickMax}
                onChange={(e) => {
                  setQuickMax(e.target.value)
                  setStatus('idle')
                }}
                aria-invalid={!quickMaxValid}
              />
              {!quickMaxValid && <small className="error">{he.time.invalidMax}</small>}
            </label>
            <label className="field">
              <span>{he.time.normalMax}</span>
              <input
                type="number"
                inputMode="numeric"
                min={TIME_MINUTES.min}
                max={TIME_MINUTES.max}
                value={normalMax}
                onChange={(e) => {
                  setNormalMax(e.target.value)
                  setStatus('idle')
                }}
                aria-invalid={!normalMaxValid}
              />
              {!normalMaxValid && <small className="error">{he.time.invalidNormalMax}</small>}
            </label>
          </div>

          {cooks.length > 1 && (
            <fieldset className="field meal-cooks">
              <legend>{he.cooks.settingsTitle}</legend>
              <small className="muted">{he.cooks.settingsHint}</small>
              <div className="meal-cooks-wrap">
                <table className="meal-cooks-table">
                  <thead>
                    <tr>
                      <th scope="col">
                        <span className="visually-hidden">{he.recommend.dayColumn}</span>
                      </th>
                      {shownMeals.map((m) => (
                        <th key={m} scope="col">
                          {he.mealTypes[m]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {he.weekDays.map((day, i) => (
                      <tr key={i}>
                        <th scope="row">{day}</th>
                        {shownMeals.map((m) => (
                          <td key={m}>
                            <select
                              aria-label={he.cooks.cell(he.mealTypes[m], day)}
                              value={mealCooks[i]?.[m] ?? ''}
                              onChange={(e) => setMealCook(i, m, e.target.value)}
                            >
                              <option value="">{he.cooks.any}</option>
                              {cooks.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </fieldset>
          )}

          {!readOnly && (
            <div className="form-actions">
              <button
                type="submit"
                className="button-primary"
                disabled={!nameValid || !mealDinersValid || !timesValid || !shownMealsValid}
              >
                {status === 'saving' ? he.settings.saving : he.settings.save}
              </button>
              {status === 'saved' && <span className="success">{he.settings.saved}</span>}
              {status === 'error' && (
                <span className="error" role="alert">
                  {he.settings.error}
                </span>
              )}
            </div>
          )}
        </fieldset>
      </form>
    </SettingsCard>
  )
}
