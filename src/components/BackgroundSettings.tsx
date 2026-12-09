import { he } from '../i18n/he'
import {
  AUTO_BACKGROUND,
  BACKGROUNDS,
  NO_BACKGROUND,
  type BackgroundPreference,
} from '../theme/backgrounds'
import { RECOMMENDED_BACKGROUND, type StylePreference } from '../theme/styles'
import { SettingsCard } from './SettingsCard'

type Props = {
  value: BackgroundPreference
  /** הסגנון הנוכחי, כדי לסמן את הרקע שמומלץ לו */
  style: StylePreference
  onChange: (pref: BackgroundPreference) => void
}

/** בחירת רקע אישית (DESIGN §7.1). חלה מיד ונשמרת בפרופיל. */
export function BackgroundSettings({ value, style, onChange }: Props) {
  const recommended = RECOMMENDED_BACKGROUND[style]
  const options = [
    { id: AUTO_BACKGROUND, label: he.background.auto },
    ...BACKGROUNDS.map((b) => ({ id: b.id, label: he.background.names[b.id] ?? b.id })),
    { id: NO_BACKGROUND, label: he.background.none },
  ]
  return (
    <SettingsCard id="background" title={he.background.title}>
      <fieldset className="chips">
        <legend className="muted small">{he.background.hint}</legend>
        {options.map((option) => (
          <label key={option.id} className={value === option.id ? 'chip selected' : 'chip'}>
            <input
              type="radio"
              name="background"
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
            />
            {option.label}
            {option.id === recommended && (
              <span className="recommended"> · {he.background.recommended}</span>
            )}
          </label>
        ))}
      </fieldset>
    </SettingsCard>
  )
}
