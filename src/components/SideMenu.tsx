import { useEffect, useRef, useState } from 'react'
import type { PlannerWithId } from '../data/types'
import { he } from '../i18n/he'
import { routeHref, type Route } from '../routing/useHashRoute'
import type { ThemePreference } from '../theme/theme'
import { ThemeToggle } from './ThemeToggle'
import { NAV } from './nav'
import { NavIcon } from './NavIcon'
import { Modal } from './Modal'

type Props = {
  id: string
  /** מסך רחב: התפריט קבוע בצד. מסך צר (טלפון): מגירה שנפתחת מעל התוכן. */
  docked: boolean
  /** מגירה: פתוחה או סגורה. תפריט קבוע: מלא, או פס צר של אייקונים */
  open: boolean
  onClose: () => void
  route: Route
  /** הלוחות, כשיש לוח פתוח */
  planners?: { list: PlannerWithId[]; currentId: string; onSelect: (id: string) => void }
  /** מנהל: מסך הכניסות מופיע בתפריט (DESIGN §6.1) */
  admin?: boolean
  theme: ThemePreference
  onThemeChange: (pref: ThemePreference) => void
  onSignOut: () => void
}

/** תפריט הצד (DESIGN §8): ניווט, בחירת לוח, תצוגה והתנתקות. */
export function SideMenu(props: Props) {
  const { id, docked, open, onClose, route, planners, admin, theme, onThemeChange, onSignOut } =
    props
  const ref = useRef<HTMLElement>(null)
  const drawer = !docked
  // v2.1.0: התנתקות רק אחרי אישור
  const [confirmingSignOut, setConfirmingSignOut] = useState(false)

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
  // פס האייקונים: תפריט קבוע ומקופל
  const rail = docked && !open

  return (
    <>
      {drawer && (
        <div
          className={open ? 'side-menu-backdrop open' : 'side-menu-backdrop'}
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        id={id}
        ref={ref}
        className={[
          'side-menu',
          drawer ? 'drawer' : 'docked',
          open ? 'open' : 'closed',
          rail ? 'rail' : '',
        ].join(' ')}
        aria-label={he.menu.label}
        inert={drawer && !open}
      >
        {planners && !rail && (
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
              {(admin ? [...NAV, 'signins' as const] : NAV).map((r) => (
                <li key={r}>
                  <a
                    href={routeHref(r)}
                    aria-current={route === r ? 'page' : undefined}
                    title={rail ? he.nav[r] : undefined}
                    onClick={closeIfDrawer}
                  >
                    <NavIcon route={r} />
                    <span className={rail ? 'visually-hidden' : 'nav-label'}>{he.nav[r]}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="side-menu-footer">
          {!rail && <ThemeToggle value={theme} onChange={onThemeChange} />}
          {rail ? (
            <button
              type="button"
              className="icon-button"
              aria-label={he.signOut}
              title={he.signOut}
              onClick={() => setConfirmingSignOut(true)}
            >
              <span aria-hidden="true">⎋</span>
            </button>
          ) : (
            <button
              type="button"
              className="button-secondary"
              onClick={() => setConfirmingSignOut(true)}
            >
              {he.signOut}
            </button>
          )}
        </div>
      </aside>
      {confirmingSignOut && (
        <Modal
          open
          title={he.signOutConfirm.title}
          width={24}
          onClose={() => setConfirmingSignOut(false)}
          footer={
            <>
              <button type="button" className="button-primary" onClick={onSignOut}>
                {he.signOutConfirm.confirm}
              </button>
              <button
                type="button"
                className="button-secondary"
                onClick={() => setConfirmingSignOut(false)}
              >
                {he.modal.cancel}
              </button>
            </>
          }
        >
          <p>{he.signOutConfirm.question}</p>
        </Modal>
      )}
    </>
  )
}
