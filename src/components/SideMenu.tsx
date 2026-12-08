import { useEffect, useRef } from 'react'
import type { PlannerWithId } from '../data/types'
import { he } from '../i18n/he'
import { routeHref, type Route } from '../routing/useHashRoute'
import type { ThemePreference } from '../theme/theme'
import { ThemeToggle } from './ThemeToggle'

type Props = {
  id: string
  /** מסך רחב: התפריט קבוע בצד. מסך צר: מגירה שנפתחת מעל התוכן. */
  docked: boolean
  open: boolean
  onClose: () => void
  route: Route
  /** הלוחות, כשיש לוח פתוח */
  planners?: { list: PlannerWithId[]; currentId: string; onSelect: (id: string) => void }
  theme: ThemePreference
  onThemeChange: (pref: ThemePreference) => void
  onSignOut: () => void
}

const NAV = ['home', 'foods', 'planners', 'settings'] as const satisfies readonly Route[]

/** תפריט הצד (DESIGN §8): ניווט, בחירת לוח, תצוגה והתנתקות. */
export function SideMenu(props: Props) {
  const { id, docked, open, onClose, route, planners, theme, onThemeChange, onSignOut } = props
  const ref = useRef<HTMLElement>(null)
  const drawer = !docked

  // במגירה: Esc סוגר, והפוקוס עובר לתפריט כשהוא נפתח
  useEffect(() => {
    if (!drawer || !open) return
    ref.current?.querySelector<HTMLElement>('select, a, button')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const menu = ref.current
    return () => {
      window.removeEventListener('keydown', onKey)
      // הפוקוס חוזר לכפתור התפריט, אם הוא היה בתוך התפריט
      if (menu?.contains(document.activeElement)) {
        document.querySelector<HTMLElement>(`[aria-controls="${id}"]`)?.focus()
      }
    }
  }, [drawer, open, onClose, id])

  const closeIfDrawer = () => {
    if (drawer) onClose()
  }

  return (
    <>
      {drawer && open && <div className="side-menu-backdrop" onClick={onClose} />}
      <aside
        id={id}
        ref={ref}
        className={['side-menu', drawer ? 'drawer' : 'docked', open ? 'open' : 'closed'].join(' ')}
        aria-label={he.menu.label}
        inert={!open}
      >
        {planners && (
          <label className="planner-select field">
            <span className="muted small">{he.nav.currentPlanner}</span>
            <select
              value={planners.currentId}
              onChange={(e) => {
                planners.onSelect(e.target.value)
                closeIfDrawer()
              }}
            >
              {planners.list.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {planners && (
          <nav className="app-nav">
            <ul className="app-nav-links">
              {NAV.map((r) => (
                <li key={r}>
                  <a
                    href={routeHref(r)}
                    aria-current={route === r ? 'page' : undefined}
                    onClick={closeIfDrawer}
                  >
                    {he.nav[r]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="side-menu-footer">
          <ThemeToggle value={theme} onChange={onThemeChange} />
          <button type="button" className="button-secondary" onClick={onSignOut}>
            {he.signOut}
          </button>
        </div>
      </aside>
    </>
  )
}
