import { useState } from 'react'
import { CREDIT_NAME } from '../config/credits'
import { APP_VERSION } from '../config/release'
import { he } from '../i18n/he'
import { ReleaseNotesDialog } from './ReleaseNotesDialog'

/** קרדיט ומספר גרסה. לחיצה פותחת את חלונית "מה חדש" (DESIGN §10). */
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
      <ReleaseNotesDialog open={open} currentVersion={APP_VERSION} onClose={() => setOpen(false)} />
    </footer>
  )
}
