import { useState, type FormEvent } from 'react'
import { DEFAULT_PREP_MINUTES, DEFAULT_REMINDERS } from '../calendar/ics'
import type { ReminderPreferences } from '../data/types'
import { saveRemindersToProfile } from '../data/users'
import { he } from '../i18n/he'
import { SettingsCard } from './SettingsCard'

/** תזכורות ביומן (DESIGN §5.6, v1.8.0). אישי, ונשמר בפרופיל */
export function ReminderSettings({ uid, value }: { uid: string; value?: ReminderPreferences }) {
  const initial = value ?? DEFAULT_REMINDERS
  const [lead, setLead] = useState(String(initial.leadMinutes))
  const [evening, setEvening] = useState(initial.eveningTime)
  const [prep, setPrep] = useState(String(initial.defaultPrepMinutes ?? DEFAULT_PREP_MINUTES))
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const leadNumber = Number(lead)
  const leadValid =
    lead.trim() !== '' && Number.isInteger(leadNumber) && leadNumber >= 0 && leadNumber <= 120
  const eveningValid = /^([01]\d|2[0-3]):[0-5]\d$/.test(evening)
  const prepNumber = Number(prep)
  const prepValid =
    prep.trim() !== '' && Number.isInteger(prepNumber) && prepNumber >= 0 && prepNumber <= 240
  const valid = leadValid && eveningValid && prepValid

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!valid) return
    setStatus('saving')
    try {
      await saveRemindersToProfile(uid, {
        leadMinutes: leadNumber,
        eveningTime: evening,
        defaultPrepMinutes: prepNumber,
      })
      setStatus('saved')
    } catch (error) {
      console.error(error)
      setStatus('error')
    }
  }

  return (
    <SettingsCard id="reminders" title={he.calendar.settingsTitle}>
      <p className="muted small">{he.calendar.settingsHint}</p>
      <form className="form" onSubmit={handleSubmit}>
        <fieldset disabled={status === 'saving'}>
          <label className="field">
            <span>{he.calendar.leadMinutes}</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={120}
              value={lead}
              onChange={(e) => {
                setLead(e.target.value)
                setStatus('idle')
              }}
              aria-invalid={!leadValid}
            />
            {!leadValid && <small className="error">{he.calendar.invalidLead}</small>}
          </label>
          <label className="field">
            <span>{he.calendar.defaultPrep}</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={240}
              value={prep}
              onChange={(e) => {
                setPrep(e.target.value)
                setStatus('idle')
              }}
              aria-invalid={!prepValid}
              aria-describedby="default-prep-hint"
            />
            <small id="default-prep-hint" className="muted">
              {he.calendar.defaultPrepHint}
            </small>
            {!prepValid && <small className="error">{he.calendar.invalidPrep}</small>}
          </label>
          <label className="field">
            <span>{he.calendar.eveningTime}</span>
            <input
              type="time"
              value={evening}
              onChange={(e) => {
                setEvening(e.target.value)
                setStatus('idle')
              }}
              aria-invalid={!eveningValid}
            />
          </label>
          <div className="form-actions">
            <button type="submit" className="button-primary" disabled={!valid}>
              {he.calendar.save}
            </button>
            {status === 'saved' && <span className="success">{he.calendar.saved}</span>}
            {status === 'error' && (
              <span className="error" role="alert">
                {he.calendar.error}
              </span>
            )}
          </div>
        </fieldset>
      </form>
    </SettingsCard>
  )
}
