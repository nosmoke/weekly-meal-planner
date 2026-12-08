import { useState, type FormEvent } from 'react'
import { updateMyMemberInfo } from '../data/sharing'
import type { PlannerWithId, UserProfile } from '../data/types'
import { saveDisplayName } from '../data/users'
import { he } from '../i18n/he'
import { SettingsCard } from './SettingsCard'

type Props = {
  user: { uid: string; email: string }
  profile: UserProfile
  /** הלוחות שלי: השם מתעדכן גם ברשימת החברים שלהם */
  planners: PlannerWithId[]
}

const NAME_MAX = 40
type Status = 'idle' | 'saving' | 'saved' | 'error'

export function ProfileSettings({ user, profile, planners }: Props) {
  const [name, setName] = useState(profile.displayName)
  const [status, setStatus] = useState<Status>('idle')
  const trimmed = name.trim()
  const valid = trimmed.length > 0 && trimmed.length <= NAME_MAX

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!valid) return
    setStatus('saving')
    try {
      await saveDisplayName(user.uid, trimmed)
      await updateMyMemberInfo(user, trimmed, planners)
      setStatus('saved')
    } catch (error) {
      console.error(error)
      setStatus('error')
    }
  }

  return (
    <SettingsCard id="profile" title={he.profile.title}>
      <form className="form" onSubmit={handleSubmit}>
        <fieldset disabled={status === 'saving'}>
          <label className="field">
            <span>{he.profile.displayName}</span>
            <input
              type="text"
              value={name}
              maxLength={NAME_MAX}
              autoComplete="name"
              onChange={(e) => {
                setName(e.target.value)
                setStatus('idle')
              }}
              aria-invalid={!valid}
            />
            <small className="muted">{he.profile.displayNameHint}</small>
            {!valid && <small className="error">{he.profile.invalid(NAME_MAX)}</small>}
          </label>
          <div className="form-actions">
            <button type="submit" className="button-primary" disabled={!valid}>
              {status === 'saving' ? he.settings.saving : he.settings.save}
            </button>
            {status === 'saved' && <span className="success">{he.settings.saved}</span>}
            {status === 'error' && (
              <span className="error" role="alert">
                {he.settings.error}
              </span>
            )}
          </div>
        </fieldset>
      </form>
    </SettingsCard>
  )
}
