import { useState } from 'react'
import { CREDIT_NAME } from '../config/credits'
import { APP_VERSION } from '../config/release'
import { he } from '../i18n/he'
import { GuideDialog } from './GuideDialog'
import { PrivacyDialog, PRIVACY_URL } from './PrivacyDialog'
import { ReleaseNotesDialog } from './ReleaseNotesDialog'

/**
 * קרדיט, מספר גרסה ומדיניות הפרטיות. לחיצה על הקרדיט פותחת את חלונית "מה חדש" (DESIGN §10).
 * מדיניות הפרטיות נפתחת בחלונית, אבל נשארת קישור אמיתי לדף הנפרד, כדי ש-Google ימצא אותה בדף הבית.
 */
export function Footer() {
  const [open, setOpen] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)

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
      <a
        className="footer-link"
        href={PRIVACY_URL}
        aria-haspopup="dialog"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
          event.preventDefault()
          setPrivacyOpen(true)
        }}
      >
        {he.footer.privacy}
      </a>
      {' · '}
      <button
        type="button"
        className="link-button"
        aria-haspopup="dialog"
        onClick={() => setGuideOpen(true)}
      >
        {he.footer.guide}
      </button>
      <GuideDialog open={guideOpen} onClose={() => setGuideOpen(false)} />
      <PrivacyDialog open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      <ReleaseNotesDialog open={open} currentVersion={APP_VERSION} onClose={() => setOpen(false)} />
    </footer>
  )
}
