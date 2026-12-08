import { he } from '../i18n/he'
import type { ThemePreference } from '../theme/theme'
import { ThemeToggle } from './ThemeToggle'

type Props =
  /** לפני הכניסה: שם האפליקציה ובחירת תצוגה */
  | { kind: 'signedOut'; theme: ThemePreference; onThemeChange: (pref: ThemePreference) => void }
  /** אחרי הכניסה: כפתור התפריט, שם האפליקציה והלוח הנוכחי. כל השאר בתפריט הצד. */
  | {
      kind: 'signedIn'
      plannerName?: string
      menuOpen: boolean
      onToggleMenu: () => void
      menuId: string
    }

export function Header(props: Props) {
  return (
    <header className="app-header">
      <div className="app-header-row">
        {props.kind === 'signedIn' && (
          <button
            type="button"
            className="icon-button menu-button"
            aria-label={he.menu.toggle}
            aria-expanded={props.menuOpen}
            aria-controls={props.menuId}
            onClick={props.onToggleMenu}
          >
            <span aria-hidden="true">☰</span>
          </button>
        )}
        <h1 className="app-title">
          <a href="#/">{he.appName}</a>
          {props.kind === 'signedIn' && props.plannerName && (
            <span className="app-title-planner"> · {props.plannerName}</span>
          )}
        </h1>
        {props.kind === 'signedOut' && (
          <div className="app-header-actions">
            <ThemeToggle value={props.theme} onChange={props.onThemeChange} />
          </div>
        )}
      </div>
    </header>
  )
}
