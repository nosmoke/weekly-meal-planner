import { he } from '../i18n/he'
import { Modal } from './Modal'

type Props = { open: boolean; onClose: () => void }

/** מדריך קצר למשתמש, נפתח מתחתית העמוד. */
export function GuideDialog({ open, onClose }: Props) {
  return (
    <Modal open={open} title={he.guide.title} onClose={onClose}>
      <div className="guide">
        {he.guide.sections.map((section) => (
          <section key={section.title}>
            <h3>{section.title}</h3>
            <ul>
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  )
}
