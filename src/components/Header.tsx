import type { User } from 'firebase/auth'
import { he } from '../i18n/he'
import { ThemeToggle } from './ThemeToggle'

type Props = {
  user?: User
  onSignOut: () => void
}

export function Header({ user, onSignOut }: Props) {
  return (
    <header className="app-header">
      <h1 className="app-title">{he.appName}</h1>
      <div className="app-header-actions">
        <ThemeToggle />
        {user && (
          <button type="button" className="button-secondary" onClick={onSignOut}>
            {he.signOut}
          </button>
        )}
      </div>
    </header>
  )
}
