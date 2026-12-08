import type { PlannerWithId } from '../data/types'
import { he } from '../i18n/he'
import { routeHref, type Route } from '../routing/useHashRoute'

type Props = {
  route: Route
  planners: PlannerWithId[]
  currentPlannerId: string
  onSelectPlanner: (plannerId: string) => void
}

const NAV = ['home', 'foods', 'planners', 'settings'] as const satisfies readonly Route[]

export function AppNav({ route, planners, currentPlannerId, onSelectPlanner }: Props) {
  return (
    <nav className="app-nav">
      <label className="planner-select">
        <span className="visually-hidden">{he.nav.currentPlanner}</span>
        <select value={currentPlannerId} onChange={(e) => onSelectPlanner(e.target.value)}>
          {planners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <ul className="app-nav-links">
        {NAV.map((r) => (
          <li key={r}>
            <a href={routeHref(r)} aria-current={route === r ? 'page' : undefined}>
              {he.nav[r]}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
