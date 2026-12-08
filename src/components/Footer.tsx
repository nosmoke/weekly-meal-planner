import { useState } from 'react'
import { CREDIT_NAME } from '../config/credits'
import { APP_VERSION } from '../config/release'
import { he } from '../i18n/he'
import { ReleaseNotesDialog } from './ReleaseNotesDialog'

/** דף סטטי מתוך public/, נגיש גם בלי התחברות (נדרש לאימות המיתוג ב-Google, DESIGN §9). */
const PRIVACY_URL = `${import.meta.env.BASE_URL}privacy.html`

/** קרדיט, מספר גרסה וקישור למדיניות הפרטיות. לחיצה על הקרדיט פותחת את חלונית "מה חדש" (DESIGN §10). */
export function Footer() {
  const [open, setOpen] = useState(false)

  return (
    <footer className="app-footer">
      <button
        type="button"
        className="link-button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {he.footer.builtBy(CREDIT_NAME)} · {he.footer.version(APP_VERSION)}
      </button>
      {' · '}
      <a className="footer-link" href={PRIVACY_URL}>
        {he.footer.privacy}
      </a>
      <ReleaseNotesDialog open={open} currentVersion={APP_VERSION} onClose={() => setOpen(false)} />
    </footer>
  )
}
