import type { User } from 'firebase/auth'
import type { PlannerWithId } from '../data/types'
import { he } from '../i18n/he'

type Props = {
  user: User
  planner: PlannerWithId
}

export function HomeScreen({ user, planner }: Props) {
  return (
    <section className="card">
      <h2>{he.home.greeting(user.displayName ?? user.email ?? '')}</h2>
      <p>{he.home.currentPlanner(planner.name)}</p>
      <p className="muted">{he.home.comingSoon}</p>
    </section>
  )
}
