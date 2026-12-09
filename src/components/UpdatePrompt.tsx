import { he } from '../i18n/he'
import { useUpdate } from '../update/useUpdate'

/** הודעה "יש גרסה חדשה", עם כפתור שמעדכן בוודאות (v2.2.0, DESIGN §3.1). */
export function UpdatePrompt() {
  const { visible, updating, update, dismiss } = useUpdate()
  if (!visible) return null
  return (
    <div className="update-prompt" role="status">
      <span className="update-prompt-text">
        <span aria-hidden="true">✨ </span>
        {he.update.available}
      </span>
      <button type="button" className="button-primary small" disabled={updating} onClick={update}>
        {updating ? he.update.updating : he.update.now}
      </button>
      {!updating && (
        <button
          type="button"
          className="icon-button"
          aria-label={he.update.later}
          title={he.update.later}
          onClick={dismiss}
        >
          ✕
        </button>
      )}
    </div>
  )
}
