import { useState, type FormEvent } from 'react'
import { updatePlanner } from '../data/planners'
import {
  LIMITS,
  MEAL_TYPES,
  SNACK_MEAL_TYPES,
  type MealType,
  type PlannerWithId,
  type Role,
  type WeekDay,
} from '../data/types'
import { he } from '../i18n/he'
import { SettingsCard } from './SettingsCard'

type Props = {
  planner: PlannerWithId
  role: Role
}

type Status = 'idle' | 'saving' | 'saved' | 'error'

export function SettingsScreen({ planner, role }: Props) {
  const readOnly = role === 'viewer'
  const [name, setName] = useState(planner.name)
  const [weekStartDay, setWeekStartDay] = useState<WeekDay>(planner.settings.weekStartDay)
  const [diners, setDiners] = useState(String(planner.settings.defaultDiners))
  const [snacksEnabled, setSnacksEnabled] = useState(planner.settings.snacksEnabled)
  const [kosherSeparation, setKosherSeparation] = useState(planner.settings.kosherSeparation)
  const [mealDiners, setMealDiners] = useState<Partial<Record<MealType, string>>>(() =>
    Object.fromEntries(
      Object.entries(planner.settings.mealDiners ?? {}).map(([m, n]) => [m, String(n)]),
    ),
  )
  const [status, setStatus] = useState<Status>('idle')

  const trimmed = name.trim()
  const nameValid = trimmed.length > 0 && trimmed.length <= LIMITS.plannerNameMax
  const dinersNumber = Number(diners)
  const dinersValid =
    Number.isInteger(dinersNumber) &&
    dinersNumber >= LIMITS.dinersMin &&
    dinersNumber <= LIMITS.dinersMax
  const validCount = (text: string | undefined) => {
    if (!text?.trim()) return true
    const n = Number(text)
    return Number.isInteger(n) && n >= LIMITS.dinersMin && n <= LIMITS.dinersMax
  }
  const mealDinersValid = MEAL_TYPES.every((m) => validCount(mealDiners[m]))
  const shownMeals = MEAL_TYPES.filter((m) => snacksEnabled || !SNACK_MEAL_TYPES.includes(m))

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (readOnly || !nameValid || !dinersValid || !mealDinersValid) return
    setStatus('saving')
    try {
      await updatePlanner(planner.id, {
        name: trimmed,
        settings: {
          ...planner.settings,
          weekStartDay,
          defaultDiners: dinersNumber,
          mealDiners: Object.fromEntries(
            MEAL_TYPES.filter((m) => mealDiners[m]?.trim()).map((m) => [m, Number(mealDiners[m])]),
          ),
          snacksEnabled,
          kosherSeparation,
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
      {readOnly && <p className="notice-inline">{he.settings.viewerNotice}</p>}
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

          <label className="field">
            <span>{he.settings.defaultDiners}</span>
            <input
              type="number"
              inputMode="numeric"
              min={LIMITS.dinersMin}
              max={LIMITS.dinersMax}
              value={diners}
              onChange={(e) => {
                setDiners(e.target.value)
                setStatus('idle')
              }}
              aria-invalid={!dinersValid}
            />
            <small className="muted">{he.settings.defaultDinersHint}</small>
            {!dinersValid && (
              <small className="error">
                {he.settings.invalidDiners(LIMITS.dinersMin, LIMITS.dinersMax)}
              </small>
            )}
          </label>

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
                    placeholder={dinersValid ? String(dinersNumber) : ''}
                    value={mealDiners[m] ?? ''}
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

          <label className="checkbox">
            <input
              type="checkbox"
              checked={snacksEnabled}
              onChange={(e) => {
                setSnacksEnabled(e.target.checked)
                setStatus('idle')
              }}
            />
            <span>
              {he.settings.snacks}
              <small className="muted block">{he.settings.snacksHint}</small>
            </span>
          </label>

          <label className="checkbox">
            <input
              type="checkbox"
              checked={kosherSeparation}
              onChange={(e) => {
                setKosherSeparation(e.target.checked)
                setStatus('idle')
              }}
            />
            <span>
              {he.settings.kosher}
              <small className="muted block">{he.settings.kosherHint}</small>
            </span>
          </label>

          {!readOnly && (
            <div className="form-actions">
              <button
                type="submit"
                className="button-primary"
                disabled={!nameValid || !dinersValid || !mealDinersValid}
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
