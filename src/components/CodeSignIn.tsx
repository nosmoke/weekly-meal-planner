import { useEffect, useState, type FormEvent } from 'react'
import { CodeError, requestCode, signInWithCode } from '../auth/codeSignIn'
import { CODE_LENGTH, RESEND_MS } from '../auth/signinCode'
import { he } from '../i18n/he'

type Props = { onBack: () => void }

const t = he.signIn.code

/** v2.17.0: כניסה עם קוד במייל: קודם מייל, ואז הקוד שנשלח אליו (DESIGN §3.4) */
export function CodeSignIn({ onBack }: Props) {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string>()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState<'send' | 'verify'>()
  const [error, setError] = useState<string>()
  /** מתי אפשר לבקש קוד חדש */
  const [resendAt, setResendAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (resendAt <= now) return
    const id = setTimeout(() => setNow(Date.now()), 1000)
    return () => clearTimeout(id)
  }, [resendAt, now])

  const send = async (to: string) => {
    setBusy('send')
    setError(undefined)
    try {
      await requestCode(to)
      setSentTo(to)
      setCode('')
      setResendAt(Date.now() + RESEND_MS)
      setNow(Date.now())
    } catch (e) {
      const err = e as CodeError
      setError(err.message)
      if (err.retryAfterSec) {
        setResendAt(Date.now() + err.retryAfterSec * 1000)
        setNow(Date.now())
      }
    } finally {
      setBusy(undefined)
    }
  }

  const verify = async (e: FormEvent) => {
    e.preventDefault()
    if (!sentTo) return
    setBusy('verify')
    setError(undefined)
    try {
      // בהצלחה האפליקציה עוברת למסך הראשי בעצמה
      await signInWithCode(sentTo, code)
    } catch (err) {
      setError((err as Error).message)
      setBusy(undefined)
    }
  }

  const waitSec = Math.max(0, Math.ceil((resendAt - now) / 1000))
  const errorBox = error && (
    <p className="error" role="alert">
      {error}
    </p>
  )

  if (!sentTo) {
    return (
      <form
        className="sign-in-email"
        onSubmit={(e) => {
          e.preventDefault()
          void send(email.trim())
        }}
      >
        <label className="field">
          <span>{t.emailLabel}</span>
          <input
            type="email"
            dir="ltr"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {errorBox}
        <div className="sign-in-buttons">
          <button type="submit" className="button-primary" disabled={busy !== undefined}>
            {busy === 'send' ? t.sending : t.send}
          </button>
          <button type="button" className="link-button" onClick={onBack}>
            {t.back}
          </button>
        </div>
      </form>
    )
  }

  return (
    <form className="sign-in-email" onSubmit={verify}>
      <p role="status" className="sign-in-link">
        {t.sent(sentTo)}
      </p>
      <label className="field">
        <span>{t.codeLabel}</span>
        <input
          className="sign-in-code"
          dir="ltr"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern={`\\d{${CODE_LENGTH}}`}
          maxLength={CODE_LENGTH}
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
        />
      </label>
      {errorBox}
      <div className="sign-in-buttons">
        <button
          type="submit"
          className="button-primary"
          disabled={busy !== undefined || code.length !== CODE_LENGTH}
        >
          {busy === 'verify' ? t.verifying : t.verify}
        </button>
        <button
          type="button"
          className="button-secondary"
          disabled={busy !== undefined || waitSec > 0}
          onClick={() => void send(sentTo)}
        >
          {busy === 'send' ? t.sending : t.resend}
        </button>
        {waitSec > 0 && <p className="muted small">{t.resendIn(waitSec)}</p>}
        <button
          type="button"
          className="link-button"
          onClick={() => {
            setSentTo(undefined)
            setError(undefined)
          }}
        >
          {t.otherEmail}
        </button>
      </div>
    </form>
  )
}
