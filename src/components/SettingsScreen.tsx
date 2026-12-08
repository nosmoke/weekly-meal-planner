import { useState, type FormEvent } from 'react'
import { updatePlanner } from '../data/planners'
import { LIMITS, type PlannerWithId, type Role, type WeekDay } from '../data/types'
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
  const [status, setStatus] = useState<Status>('idle')

  const trimmed = name.trim()
  const nameValid = trimmed.length > 0 && trimmed.length <= LIMITS.plannerNameMax
  const dinersNumber = Number(diners)
  const dinersValid =
    Number.isInteger(dinersNumber) &&
    dinersNumber >= LIMITS.dinersMin &&
    dinersNumber <= LIMITS.dinersMax

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (readOnly || !nameValid || !dinersValid) return
    setStatus('saving')
    try {
      await updatePlanner(planner.id, {
        name: trimmed,
        settings: {
          ...planner.settings,
          weekStartDay,
          defaultDiners: dinersNumber,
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
                disabled={!nameValid || !dinersValid}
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
