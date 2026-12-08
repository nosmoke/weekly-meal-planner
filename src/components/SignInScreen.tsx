import { useState } from 'react'
import { he } from '../i18n/he'

type Props = {
  onSignIn: () => Promise<void>
}

export function SignInScreen({ onSignIn }: Props) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const handleClick = async () => {
    setBusy(true)
    setFailed(false)
    try {
      await onSignIn()
    } catch (error) {
      console.error(error)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card sign-in">
      <h2>{he.signIn.title}</h2>
      <p>{he.signIn.subtitle}</p>
      <button type="button" className="button-primary" onClick={handleClick} disabled={busy}>
        {busy ? he.signIn.inProgress : he.signIn.button}
      </button>
      {failed && (
        <p className="error" role="alert">
          {he.signIn.error}
        </p>
      )}
    </section>
  )
}
