import { he } from '../i18n/he'
import { Modal } from './Modal'

/** רשימת קיצורי המקלדת (DESIGN §8.1), נפתחת ב-? */
export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal open title={he.shortcuts.title} onClose={onClose} width={26}>
      <table className="shortcuts-table">
        <thead>
          <tr>
            <th scope="col">{he.shortcuts.keyHeader}</th>
            <th scope="col">{he.shortcuts.actionHeader}</th>
          </tr>
        </thead>
        <tbody>
          {he.shortcuts.list.map((row) => (
            <tr key={row.action}>
              <td dir="ltr">
                {row.keys.map((k, i) => (
                  <span key={k}>
                    {i > 0 && ' + '}
                    <kbd>{k}</kbd>
                  </span>
                ))}
              </td>
              <td>{row.action}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">{he.shortcuts.hint}</p>
    </Modal>
  )
}
