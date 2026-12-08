import { he } from '../i18n/he'
import { THEME_PREFERENCES, type ThemePreference } from '../theme/theme'

type Props = {
  value: ThemePreference
  onChange: (pref: ThemePreference) => void
}

export function ThemeToggle({ value, onChange }: Props) {
  return (
    <div className="theme-toggle" role="radiogroup" aria-label={he.theme.label}>
      {THEME_PREFERENCES.map((pref) => (
        <button
          key={pref}
          type="button"
          role="radio"
          aria-checked={value === pref}
          className={value === pref ? 'active' : undefined}
          onClick={() => onChange(pref)}
        >
          {he.theme[pref]}
        </button>
      ))}
    </div>
  )
}
