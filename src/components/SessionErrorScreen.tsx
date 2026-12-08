import { he } from '../i18n/he'

export function SessionErrorScreen({ error }: { error: Error }) {
  const code = (error as { code?: string }).code
  return (
    <section className="card centered" role="alert">
      <h2>{he.sessionError.title}</h2>
      <p>{he.sessionError.body}</p>
      {code && (
        <p className="error-code">
          {he.signIn.errorCode} <code dir="ltr">{code}</code>
        </p>
      )}
      <button type="button" className="button-primary" onClick={() => window.location.reload()}>
        {he.sessionError.retry}
      </button>
    </section>
  )
}
