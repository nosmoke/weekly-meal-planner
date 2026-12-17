import { useState } from 'react'
import { authErrorCode, authErrorMessage } from '../auth/authErrors'
import type { AuthProviderKind, PendingLink } from '../auth/useAuth'
import { he } from '../i18n/he'
import { CodeSignIn } from './CodeSignIn'

type Props = {
  onSignIn: (kind: AuthProviderKind) => Promise<void>
  /** v2.12.0: המייל כבר שייך לחשבון של הספק השני, וצריך להיכנס איתו כדי לחבר */
  pendingLink?: PendingLink
  onCancelLink?: () => void
  /** v2.14.0: שגיאה בכניסה בהעברת עמוד, שהגיעה אחרי החזרה מהספק */
  redirectError?: unknown
}

type Failure = { message: string; code?: string }

const OTHER: Record<AuthProviderKind, AuthProviderKind> = {
  google: 'microsoft',
  microsoft: 'google',
}

export function SignInScreen({ onSignIn, pendingLink, onCancelLink, redirectError }: Props) {
  const [busy, setBusy] = useState<AuthProviderKind>()
  const [clickFailure, setFailure] = useState<Failure>()
  const [withCode, setWithCode] = useState(false)
  const redirectCode = redirectError ? authErrorCode(redirectError) : undefined
  const failure =
    clickFailure ??
    (redirectError ? { message: authErrorMessage(redirectCode), code: redirectCode } : undefined)

  const handleClick = async (kind: AuthProviderKind) => {
    setBusy(kind)
    setFailure(undefined)
    try {
      await onSignIn(kind)
    } catch (error) {
      console.error(error)
      const code = authErrorCode(error)
      setFailure({ message: authErrorMessage(code), code })
    } finally {
      setBusy(undefined)
    }
  }

  const existing = pendingLink && OTHER[pendingLink.from]
  const buttons: { kind: AuthProviderKind; label: string }[] = [
    { kind: 'google', label: he.signIn.button },
    { kind: 'microsoft', label: he.signIn.microsoftButton },
  ]

  return (
    <section className="card sign-in">
      <h2>{he.signIn.title}</h2>
      <p>{he.signIn.subtitle}</p>
      <p className="sign-in-about">{he.signIn.about}</p>
      {pendingLink && existing && (
        <div className="sign-in-link" role="status">
          <p>
            {he.signIn.linkNeeded(
              he.signIn.providerName[existing],
              he.signIn.providerName[pendingLink.from],
            )}
          </p>
          <button type="button" className="link-button" onClick={onCancelLink}>
            {he.signIn.cancelLink}
          </button>
        </div>
      )}
      {withCode ? (
        <CodeSignIn onBack={() => setWithCode(false)} />
      ) : (
        <div className="sign-in-buttons">
          {buttons
            .filter((b) => !existing || b.kind === existing)
            .map((b) => (
              <button
                key={b.kind}
                type="button"
                className="button-primary"
                onClick={() => handleClick(b.kind)}
                disabled={busy !== undefined}
              >
                {busy === b.kind ? he.signIn.inProgress : b.label}
              </button>
            ))}
          {!existing && (
            <button
              type="button"
              className="button-secondary"
              onClick={() => {
                setFailure(undefined)
                setWithCode(true)
              }}
              disabled={busy !== undefined}
            >
              {he.signIn.code.button}
            </button>
          )}
        </div>
      )}
      {!withCode && failure && (
        <div className="error" role="alert">
          <p>{failure.message}</p>
          {failure.code && (
            <p className="error-code">
              {he.signIn.errorCode} <code dir="ltr">{failure.code}</code>
            </p>
          )}
        </div>
      )}
    </section>
  )
}
