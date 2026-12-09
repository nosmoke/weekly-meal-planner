import { he } from '../i18n/he'
import { routeHref, type Route } from '../routing/useHashRoute'
import type { StylePreference } from '../theme/styles'
import { NAV } from './nav'
import { NavIcon } from './NavIcon'

/** סגנונות שהפריסה שלהם בטלפון כוללת סרגל ניווט תחתון (DESIGN §7.3) */
const WITH_BOTTOM_NAV: readonly StylePreference[] = ['night', 'pastel']

type Props = { layout: StylePreference; route: Route }

/** סרגל ניווט תחתון בטלפון, בפריסת לילה ופסטל. תפריט הצד נשאר לכל השאר. */
export function BottomNav({ layout, route }: Props) {
  if (!WITH_BOTTOM_NAV.includes(layout)) return null
  return (
    <nav className="bottom-nav" aria-label={he.menu.bottomNav}>
      <ul>
        {NAV.map((r) => (
          <li key={r}>
            <a href={routeHref(r)} aria-current={route === r ? 'page' : undefined}>
              <NavIcon route={r} />
              <span className="bottom-nav-label">{he.nav[r]}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
