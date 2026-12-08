import { he } from '../i18n/he'

type Props = {
  email: string
  onSignOut: () => void
}

export function NoAccessScreen({ email, onSignOut }: Props) {
  return (
    <section className="card centered">
      <h2>{he.noAccess.title}</h2>
      <p>{he.noAccess.body(email)}</p>
      <button type="button" className="button-primary" onClick={onSignOut}>
        {he.noAccess.switchAccount}
      </button>
    </section>
  )
}
