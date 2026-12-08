import { useEffect, useRef, type ReactNode } from 'react'
import { he } from '../i18n/he'

type Props = {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** רוחב מרבי, ב-rem */
  width?: number
}

/** חלונית מודאלית נגישה (<dialog>): Esc ולחיצה על הרקע סוגרות. */
export function Modal({ open, title, onClose, children, footer, width = 36 }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="modal"
      style={{ width: `min(${width}rem, calc(100vw - 2rem))` }}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      {open && (
        <div className="modal-inner">
          <header className="modal-header">
            <h2>{title}</h2>
            <button
              type="button"
              className="icon-button"
              aria-label={he.modal.close}
              onClick={onClose}
            >
              ✕
            </button>
          </header>
          <div className="modal-body">{children}</div>
          {footer && <footer className="modal-footer">{footer}</footer>}
        </div>
      )}
    </dialog>
  )
}
