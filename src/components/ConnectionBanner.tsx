import { he } from '../i18n/he'
import { useOnline, useWriteErrors } from '../net/offline'

/** הודעה כשאין רשת, וכששינוי שנעשה בלי רשת לא נשמר בשרת. */
export function ConnectionBanner() {
  const online = useOnline()
  const [failed, dismiss] = useWriteErrors()
  return (
    <>
      {!online && (
        <p className="banner" role="status">
          {he.connection.offline}
        </p>
      )}
      {failed && (
        <p className="banner banner-error" role="alert">
          {he.connection.writeFailed}
          <button type="button" className="link-button small push-end" onClick={dismiss}>
            {he.modal.close}
          </button>
        </p>
      )}
    </>
  )
}
