import { useState } from 'react'
import { authErrorCode, authErrorMessage } from '../auth/authErrors'
import { he } from '../i18n/he'

type Props = {
  onSignIn: () => Promise<void>
}

type Failure = { message: string; code?: string }

export function SignInScreen({ onSignIn }: Props) {
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Failure>()

  const handleClick = async () => {
    setBusy(true)
    setFailure(undefined)
    try {
      await onSignIn()
    } catch (error) {
      console.error(error)
      const code = authErrorCode(error)
      setFailure({ message: authErrorMessage(code), code })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card sign-in">
      <h2>{he.signIn.title}</h2>
      <p>{he.signIn.subtitle}</p>
      <p className="sign-in-about">{he.signIn.about}</p>
      <button type="button" className="button-primary" onClick={handleClick} disabled={busy}>
        {busy ? he.signIn.inProgress : he.signIn.button}
      </button>
      {failure && (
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
