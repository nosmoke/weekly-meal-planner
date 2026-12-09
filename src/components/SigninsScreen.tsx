import { useCallback, useEffect, useState } from 'react'
import { loadSignins, SIGNINS_LIMIT, type SigninCounter } from '../data/signins'
import { he } from '../i18n/he'

const dateTime = new Intl.DateTimeFormat('he-IL', { dateStyle: 'short', timeStyle: 'short' })

type State =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; rows: SigninCounter[] }

/**
 * מסך הכניסות של המנהל (DESIGN §6.1). נטען פעם אחת בפתיחה ובלחיצה על "רענון", ולא
 * מאזין לשינויים, כדי שכל כניסה של משתמש אחר לא תעלה קריאה נוספת.
 */
export function SigninsScreen() {
  const [state, setState] = useState<State>({ status: 'loading' })

  const fetchRows = useCallback(() => {
    loadSignins()
      .then((rows) => setState({ status: 'ready', rows }))
      .catch((error) => {
        console.error(error)
        setState({ status: 'error' })
      })
  }, [])

  useEffect(fetchRows, [fetchRows])

  const load = () => {
    setState({ status: 'loading' })
    fetchRows()
  }

  const total = state.status === 'ready' ? state.rows.reduce((sum, r) => sum + r.count, 0) : 0

  return (
    <section className="signins card">
      <header className="signins-header">
        <h2>{he.signins.title}</h2>
        <button
          type="button"
          className="button-secondary small push-end"
          onClick={load}
          disabled={state.status === 'loading'}
        >
          {he.signins.refresh}
        </button>
      </header>
      <p className="muted small">{he.signins.hint}</p>
      {state.status === 'loading' && <p className="notice">{he.signins.loading}</p>}
      {state.status === 'error' && (
        <p className="error" role="alert">
          {he.signins.error}
        </p>
      )}
      {state.status === 'ready' && state.rows.length === 0 && (
        <p className="notice-inline">{he.signins.empty}</p>
      )}
      {state.status === 'ready' && state.rows.length > 0 && (
        <>
          <p className="signins-summary">{he.signins.summary(state.rows.length, total)}</p>
          <div className="table-wrap">
            <table className="signins-table">
              <thead>
                <tr>
                  <th scope="col">{he.signins.email}</th>
                  <th scope="col">{he.signins.count}</th>
                  <th scope="col">{he.signins.last}</th>
                  <th scope="col">{he.signins.first}</th>
                </tr>
              </thead>
              <tbody>
                {state.rows.map((r) => (
                  <tr key={r.uid}>
                    <td dir="ltr">{r.email}</td>
                    <td>{r.count}</td>
                    <td>{r.lastAt ? dateTime.format(r.lastAt.toDate()) : '—'}</td>
                    <td>{r.firstAt ? dateTime.format(r.firstAt.toDate()) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {state.rows.length >= SIGNINS_LIMIT && (
            <p className="muted small">{he.signins.limit(SIGNINS_LIMIT)}</p>
          )}
        </>
      )}
    </section>
  )
}
