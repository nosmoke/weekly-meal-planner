import { he } from '../i18n/he'
import { THEME_PREFERENCES } from '../theme/theme'
import { useTheme } from '../theme/useTheme'

export function ThemeToggle() {
  const { preference, setPreference } = useTheme()

  return (
    <div className="theme-toggle" role="radiogroup" aria-label={he.theme.label}>
      {THEME_PREFERENCES.map((pref) => (
        <button
          key={pref}
          type="button"
          role="radio"
          aria-checked={preference === pref}
          className={preference === pref ? 'active' : undefined}
          onClick={() => setPreference(pref)}
        >
          {he.theme[pref]}
        </button>
      ))}
    </div>
  )
}
