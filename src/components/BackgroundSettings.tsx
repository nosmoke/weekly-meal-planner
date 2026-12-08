import { he } from '../i18n/he'
import { BACKGROUNDS, NO_BACKGROUND, type BackgroundPreference } from '../theme/backgrounds'
import { SettingsCard } from './SettingsCard'

type Props = {
  value: BackgroundPreference
  onChange: (pref: BackgroundPreference) => void
}

/** בחירת רקע אישית (DESIGN §7.1). חלה מיד ונשמרת בפרופיל. */
export function BackgroundSettings({ value, onChange }: Props) {
  const options = [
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
          </label>
        ))}
      </fieldset>
    </SettingsCard>
  )
}
