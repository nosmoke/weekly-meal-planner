import { useState } from 'react'
import type { NotificationPreferences } from '../data/types'
import { saveNotificationsToProfile } from '../data/users'
import { he } from '../i18n/he'
import { disablePush, enablePush, localPushToken, pushSupport } from '../notify/push'
import { SettingsCard } from './SettingsCard'

type Status = 'idle' | 'saving' | 'saved' | 'error'

function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

/**
 * התראות בטלפון ובמייל (DESIGN §5.9, v2.0.0). אישי, ונשמר בפרופיל. כל שינוי נשמר מיד.
 * פוש: לכל מכשיר בנפרד. מייל: לכתובת של החשבון.
 */
export function NotificationSettings({
  uid,
  email,
  value,
}: {
  uid: string
  email: string
  value?: NotificationPreferences
}) {
  const [prefs, setPrefs] = useState<NotificationPreferences>(
    value ?? { push: false, email: false, weekPlan: false, timeZone: deviceTimeZone() },
  )
  const [thisDevice, setThisDevice] = useState(() => Boolean(localPushToken()))
  const [status, setStatus] = useState<Status>('idle')
  const [pushError, setPushError] = useState<string>()
  const support = pushSupport()

  const save = async (next: NotificationPreferences) => {
    const withZone = { ...next, timeZone: deviceTimeZone() }
    setPrefs(withZone)
    setStatus('saving')
    try {
      await saveNotificationsToProfile(uid, withZone)
      setStatus('saved')
    } catch (error) {
      console.error(error)
      setStatus('error')
    }
  }

  const togglePush = async (on: boolean) => {
    setPushError(undefined)
    if (on) {
      // ההרשאה מתבקשת ישר מהלחיצה (חובה באייפון)
      const result = await enablePush(uid)
      if (result !== 'ok') {
        setPushError(result === 'denied' ? he.notify.pushDenied : he.notify.pushFailed)
        return
      }
      setThisDevice(true)
      await save({ ...prefs, push: true })
    } else {
      try {
        const remaining = await disablePush(uid)
        setThisDevice(false)
        await save({ ...prefs, push: remaining > 0 })
      } catch (error) {
        console.error(error)
        setStatus('error')
      }
    }
  }

  const pushNote =
    support === 'unsupported'
      ? he.notify.pushUnsupported
      : support === 'notConfigured'
        ? he.notify.pushNotConfigured
        : prefs.push && !thisDevice
          ? he.notify.pushOtherDevices
          : undefined

  return (
    <SettingsCard
      id="notifications"
      className="notification-settings"
      title={he.notify.settingsTitle}
    >
      <p className="muted small">{he.notify.settingsHint}</p>
      <div className="form">
        <fieldset disabled={status === 'saving'}>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={thisDevice}
              disabled={support !== 'ok'}
              onChange={(e) => void togglePush(e.target.checked)}
            />
            <span>
              {he.notify.push}
              <small className="muted block">{he.notify.pushHint}</small>
              {pushNote && <small className="muted block">{pushNote}</small>}
              {pushError && (
                <small className="error block" role="alert">
                  {pushError}
                </small>
              )}
            </span>
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={prefs.email}
              onChange={(e) => void save({ ...prefs, email: e.target.checked })}
            />
            <span>
              {he.notify.email}
              <small className="muted block">{he.notify.emailHint(email)}</small>
            </span>
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={Boolean(prefs.weekPlan)}
              onChange={(e) => void save({ ...prefs, weekPlan: e.target.checked })}
            />
            <span>
              {he.notify.weekPlan}
              <small className="muted block">{he.notify.weekPlanHint}</small>
            </span>
          </label>
          <p className="small" aria-live="polite">
            {status === 'saved' && <span className="success">{he.notify.saved}</span>}
            {status === 'error' && (
              <span className="error" role="alert">
                {he.notify.error}
              </span>
            )}
          </p>
        </fieldset>
      </div>
    </SettingsCard>
  )
}
