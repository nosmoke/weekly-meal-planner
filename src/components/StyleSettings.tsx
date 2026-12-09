import { he } from '../i18n/he'
import {
  STYLE_SWATCHES,
  STYLES,
  type LayoutPreference,
  type StylePreference,
} from '../theme/styles'
import type { ThemePreference } from '../theme/theme'
import { SettingsCard } from './SettingsCard'
import { ThemeToggle } from './ThemeToggle'

type Props = {
  value: StylePreference
  onChange: (pref: StylePreference) => void
  layout: LayoutPreference
  onLayoutChange: (pref: LayoutPreference) => void
  /** v2.6.0: בהיר, כהה או לפי הסגנון. עבר לכאן מסרגל הצד */
  theme: ThemePreference
  onThemeChange: (pref: ThemePreference) => void
}

/**
 * מראה (DESIGN §7.2): סגנון, בהיר או כהה, ופריסה. חל מיד ונשמר בפרופיל. v2.6.0: התצוגה
 * הבהירה או הכהה עברה לכאן מסרגל הצד, עם תצוגה מקדימה קטנה.
 */
export function StyleSettings({
  value,
  onChange,
  layout,
  onLayoutChange,
  theme,
  onThemeChange,
}: Props) {
  return (
    <SettingsCard id="style" title={he.style.title} className="appearance">
      <div className="appearance-preview" aria-hidden="true">
        <span className="appearance-preview-title">{he.style.previewTitle}</span>
        <span className="appearance-preview-line" />
        <span className="appearance-preview-line short" />
        <span className="appearance-preview-chip">{he.style.previewChip}</span>
      </div>
      <fieldset className="style-options">
        <legend className="muted small">{he.style.hint}</legend>
        {STYLES.map((id) => (
          <label key={id} className={value === id ? 'style-option selected' : 'style-option'}>
            <input
              type="radio"
              name="style"
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
            />
            <span className="style-swatches" aria-hidden="true">
              {STYLE_SWATCHES[id].map((color) => (
                <span key={color} style={{ background: color }} />
              ))}
            </span>
            <span className="style-name">{he.style.names[id]}</span>
          </label>
        ))}
      </fieldset>
      <div className="field appearance-theme">
        <span className="muted small">{he.style.themeHint}</span>
        <ThemeToggle value={theme} onChange={onThemeChange} />
      </div>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={layout === 'style'}
          onChange={(e) => onLayoutChange(e.target.checked ? 'style' : 'standard')}
        />
        <span>{he.style.layout}</span>
      </label>
      <small className="muted">{he.style.layoutHint}</small>
    </SettingsCard>
  )
}
