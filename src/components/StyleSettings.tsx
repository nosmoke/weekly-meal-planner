import { he } from '../i18n/he'
import {
  STYLE_SWATCHES,
  STYLES,
  type LayoutPreference,
  type StylePreference,
} from '../theme/styles'
import { SettingsCard } from './SettingsCard'

type Props = {
  value: StylePreference
  onChange: (pref: StylePreference) => void
  layout: LayoutPreference
  onLayoutChange: (pref: LayoutPreference) => void
}

/** בחירת סגנון עיצוב אישית (DESIGN §7.2). חלה מיד ונשמרת בפרופיל. */
export function StyleSettings({ value, onChange, layout, onLayoutChange }: Props) {
  return (
    <SettingsCard id="style" title={he.style.title}>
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
