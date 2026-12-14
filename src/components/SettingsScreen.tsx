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
  canEditRole,
} from '../data/types'
import { he } from '../i18n/he'
import { SettingsCard } from './SettingsCard'
import { ChipGroup } from './ChipGroup'
import { DEFAULT_QUICK_MAX_MINUTES } from '../prep/prep'
import { cookOptions } from '../cooks/cooks'

type Props = {
  planner: PlannerWithId
  role: Role
}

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
  const [mealDiners, setMealDiners] = useState<Record<MealType, string>>(
    () =>
      Object.fromEntries(
        MEAL_TYPES.map((m) => [m, String(dinersFor(planner.settings, m))]),
      ) as Record<MealType, string>,
  )
  // v1.7.0: ימים קבועים עם מעט זמן (DESIGN §5.5)
  const [quickDays, setQuickDays] = useState<string[]>(
    (planner.settings.quickDays ?? []).map(String),
  )
  const [quickMax, setQuickMax] = useState(
    String(planner.settings.quickMaxMinutes ?? DEFAULT_QUICK_MAX_MINUTES),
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
  const mealDinersValid = MEAL_TYPES.every((m) => validCount(mealDiners[m]))
  const quickMaxNumber = Number(quickMax)
  const quickMaxValid =
    Number.isInteger(quickMaxNumber) && quickMaxNumber >= 5 && quickMaxNumber <= 240
  const shownMeals = MEAL_TYPES.filter((m) => chosenMeals.includes(m))
  const shownMealsValid = shownMeals.length > 0

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (readOnly || !nameValid || !mealDinersValid || !quickMaxValid || !shownMealsValid) return
    setStatus('saving')
    try {
      const {
        dayCooks: _legacy,
        mealCooks: _old,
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
          weekStartDay,
          mealDiners: Object.fromEntries(MEAL_TYPES.map((m) => [m, Number(mealDiners[m])])),
          shownMeals,
          // גרסאות ישנות מציגות ארוחות ביניים לפי השדה הזה
          snacksEnabled: shownMeals.some((m) => SNACK_MEAL_TYPES.includes(m)),
          quickDays: quickDays.map(Number).sort() as WeekDay[],
          quickMaxMinutes: quickMaxNumber,
        },
      })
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

          <fieldset className="field meal-diners">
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
                    required
                    value={mealDiners[m]}
                    onChange={(e) => {
                      setMealDiners((d) => ({ ...d, [m]: e.target.value }))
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
            <ChipGroup
              label={he.quick.settingsTitle}
              options={he.weekDays.map((d, i) => ({ value: String(i), label: d }))}
              selected={quickDays}
              onChange={(next) => {
                setQuickDays(next)
                setStatus('idle')
              }}
            />
            <small className="muted">{he.quick.settingsHint}</small>
            <label className="field">
              <span>{he.quick.maxMinutes}</span>
              <input
                type="number"
                inputMode="numeric"
                min={5}
                max={240}
                value={quickMax}
                onChange={(e) => {
                  setQuickMax(e.target.value)
                  setStatus('idle')
                }}
                aria-invalid={!quickMaxValid}
              />
              {!quickMaxValid && <small className="error">{he.quick.invalidMax}</small>}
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
                disabled={!nameValid || !mealDinersValid || !quickMaxValid || !shownMealsValid}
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
