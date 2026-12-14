import { useState } from 'react'
import { he } from '../i18n/he'

type Props = {
  email: string | null
  onSend: () => Promise<void>
  /** מחזיר true אם המייל אומת (ואז האפליקציה ממשיכה בעצמה) */
  onCheck: () => Promise<boolean>
  onSignOut: () => void
}

/**
 * v2.12.0: חשבון שהמייל שלו לא מאומת (בדרך כלל כניסה ראשונה עם Microsoft).
 * כללי האבטחה דורשים מייל מאומת (DESIGN §6), ולכן קודם מאמתים אותו.
 */
export function VerifyEmailScreen({ email, onSend, onCheck, onSignOut }: Props) {
  const [busy, setBusy] = useState<'send' | 'check'>()
  const [message, setMessage] = useState<{ text: string; error?: boolean }>()

  if (!email) {
    return (
      <section className="card centered">
        <h2>{he.verifyEmail.title}</h2>
        <p>{he.verifyEmail.noEmail}</p>
        <button type="button" className="button-primary" onClick={onSignOut}>
          {he.noAccess.switchAccount}
        </button>
      </section>
    )
  }

  const run = async (kind: 'send' | 'check') => {
    setBusy(kind)
    setMessage(undefined)
    try {
      if (kind === 'send') {
        await onSend()
        setMessage({ text: he.verifyEmail.sent(email) })
      } else if (!(await onCheck())) {
        setMessage({ text: he.verifyEmail.notYet, error: true })
      }
    } catch (error) {
      console.error(error)
      setMessage({ text: he.verifyEmail.error, error: true })
    } finally {
      setBusy(undefined)
    }
  }

  return (
    <section className="card centered verify-email">
      <h2>{he.verifyEmail.title}</h2>
      <p>{he.verifyEmail.body(email)}</p>
      <div className="sign-in-buttons">
        <button
          type="button"
          className="button-primary"
          onClick={() => run('send')}
          disabled={busy !== undefined}
        >
          {busy === 'send' ? he.verifyEmail.sending : he.verifyEmail.send}
        </button>
        <button
          type="button"
          className="button-secondary"
          onClick={() => run('check')}
          disabled={busy !== undefined}
        >
          {busy === 'check' ? he.verifyEmail.checking : he.verifyEmail.check}
        </button>
      </div>
      {message && (
        <p className={message.error ? 'error' : 'notice'} role={message.error ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}
      <button type="button" className="link-button" onClick={onSignOut}>
        {he.noAccess.switchAccount}
      </button>
    </section>
  )
}
