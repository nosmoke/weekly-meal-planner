import privacyPage from '../../public/privacy.html?raw'
import { he } from '../i18n/he'
import { extractPolicy } from '../privacy/policy'
import { Modal } from './Modal'

/** דף סטטי מתוך public/, נגיש גם בלי התחברות (נדרש לאימות המיתוג ב-Google, DESIGN §9). */
export const PRIVACY_URL = `${import.meta.env.BASE_URL}privacy.html`

// תוכן קבוע שלנו מתוך הריפו, שנכלל ב-build. לא מגיע מהמשתמש או מהרשת.
const policyHtml = extractPolicy(privacyPage)

type Props = {
  open: boolean
  onClose: () => void
}

/** חלונית "מדיניות פרטיות", עם אותו תוכן כמו הדף הנפרד. */
export function PrivacyDialog({ open, onClose }: Props) {
  return (
    <Modal
      open={open}
      title={he.privacy.title}
      onClose={onClose}
      footer={
        <a href={PRIVACY_URL} target="_blank" rel="noreferrer">
          {he.privacy.openAsPage}
        </a>
      }
    >
      <div className="privacy-policy" dangerouslySetInnerHTML={{ __html: policyHtml }} />
    </Modal>
  )
}
