import { CREDIT_NAME } from '../config/credits'
import { APP_VERSION, releaseUrl } from '../config/release'
import { he } from '../i18n/he'

/** קרדיט ומספר גרסה, עם קישור ל-release notes של הגרסה (DESIGN §10). */
export function Footer() {
  return (
    <footer className="app-footer">
      <a href={releaseUrl(APP_VERSION)} target="_blank" rel="noreferrer">
        {he.footer.builtBy(CREDIT_NAME)} · {he.footer.version(APP_VERSION)}
      </a>
    </footer>
  )
}
