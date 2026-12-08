import { he } from '../i18n/he'
import { useInstallPrompt } from '../pwa/useInstallPrompt'
import { SettingsCard } from './SettingsCard'

/** הצעה להתקין את האפליקציה למסך הבית. לא מוצגת כשהיא כבר מותקנת. */
export function InstallCard() {
  const state = useInstallPrompt()
  if (state.kind === 'none') return null
  return (
    <SettingsCard id="install" title={he.install.title}>
      <p className="muted">{he.install.description}</p>
      {state.kind === 'prompt' ? (
        <div className="form-actions">
          <button
            type="button"
            className="button-primary"
            onClick={() => state.install().catch(console.error)}
          >
            {he.install.button}
          </button>
        </div>
      ) : (
        <p>{he.install.ios}</p>
      )}
    </SettingsCard>
  )
}
