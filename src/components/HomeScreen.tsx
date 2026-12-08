import type { PlannerWithId } from '../data/types'
import { he } from '../i18n/he'

type Props = {
  name: string
  planner: PlannerWithId
}

export function HomeScreen({ name, planner }: Props) {
  return (
    <section className="card">
      <h2>{he.home.greeting(name)}</h2>
      <p>{he.home.currentPlanner(planner.name)}</p>
      <p>
        <a href="#/foods">{he.home.foodsLink}</a>
      </p>
      <p className="muted">{he.home.comingSoon}</p>
    </section>
  )
}
