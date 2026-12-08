import type { User } from 'firebase/auth'
import { he } from '../i18n/he'

type Props = {
  user: User
}

export function HomeScreen({ user }: Props) {
  return (
    <section className="card">
      <h2>{he.home.greeting(user.displayName ?? user.email ?? '')}</h2>
      <p>{he.home.comingSoon}</p>
    </section>
  )
}
