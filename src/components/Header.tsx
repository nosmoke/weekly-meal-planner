import type { ReactNode } from 'react'
import { he } from '../i18n/he'
import type { ThemePreference } from '../theme/theme'
import { ThemeToggle } from './ThemeToggle'

type Props = {
  theme: ThemePreference
  onThemeChange: (pref: ThemePreference) => void
  onSignOut?: () => void
  /** ניווט ובורר לוחות, כשהמשתמש מחובר ומורשה */
  children?: ReactNode
}

export function Header({ theme, onThemeChange, onSignOut, children }: Props) {
  return (
    <header className="app-header">
      <div className="app-header-row">
        <h1 className="app-title">
          <a href="#/">{he.appName}</a>
        </h1>
        <div className="app-header-actions">
          <ThemeToggle value={theme} onChange={onThemeChange} />
          {onSignOut && (
            <button type="button" className="button-secondary" onClick={onSignOut}>
              {he.signOut}
            </button>
          )}
        </div>
      </div>
      {children}
    </header>
  )
}
