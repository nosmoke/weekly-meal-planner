import { useState, type FormEvent } from 'react'
import { updatePlanner } from '../data/planners'
import {
  LIMITS,
  MEAL_TYPES,
  SNACK_MEAL_TYPES,
  dinersFor,
  type MealType,
  type PlannerWithId,
  type Role,
  type WeekDay,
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
  const readOnly = role === 'viewer'
  const [name, setName] = useState(planner.name)
  const [weekStartDay, setWeekStartDay] = useState<WeekDay>(planner.settings.weekStartDay)
  const [snacksEnabled, setSnacksEnabled] = useState(planner.settings.snacksEnabled)
  const [kosherSeparation, setKosherSeparation] = useState(planner.settings.kosherSeparation)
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
  // v1.10.0: מי מבשל בכל יום (DESIGN §5.8)
  const [dayCooks, setDayCooks] = useState<string[]>(() =>
    he.weekDays.map((_, i) => planner.settings.dayCooks?.[`${i as WeekDay}`] ?? ''),
  )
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
  const shownMeals = MEAL_TYPES.filter((m) => snacksEnabled || !SNACK_MEAL_TYPES.includes(m))

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (readOnly || !nameValid || !mealDinersValid || !quickMaxValid) return
    setStatus('saving')
    try {
      const { dayCooks: _old, ...rest } = planner.settings
      const chosenCooks = Object.fromEntries(
        dayCooks.flatMap((cook, day) => (cook ? [[String(day), cook]] : [])),
      )
      await updatePlanner(planner.id, {
        name: trimmed,
        settings: {
          ...rest,
          ...(Object.keys(chosenCooks).length > 0 ? { dayCooks: chosenCooks } : {}),
          weekStartDay,
          mealDiners: Object.fromEntries(MEAL_TYPES.map((m) => [m, Number(mealDiners[m])])),
          snacksEnabled,
          kosherSeparation,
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
            <fieldset className="field day-cooks">
              <legend>{he.cooks.settingsTitle}</legend>
              <small className="muted">{he.cooks.settingsHint}</small>
              <div className="day-cooks-grid">
                {he.weekDays.map((day, i) => (
                  <label key={i} className="field">
                    <span>{day}</span>
                    <select
                      value={dayCooks[i]}
                      onChange={(e) => {
                        const value = e.target.value
                        setDayCooks((list) => list.map((c, k) => (k === i ? value : c)))
                        setStatus('idle')
                      }}
                    >
                      <option value="">{he.cooks.nobody}</option>
                      {cooks.map((c) => (
                        <option key={c.uid} value={c.uid}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {!readOnly && (
            <div className="form-actions">
              <button
                type="submit"
                className="button-primary"
                disabled={!nameValid || !mealDinersValid || !quickMaxValid}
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
