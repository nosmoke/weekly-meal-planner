import { useEffect, useRef, useState, type ReactNode } from 'react'
import { he } from '../i18n/he'

type Props = {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** רוחב מרבי, ב-rem */
  width?: number
  /** v1.9.0: 'sheet' בטלפון: חלונית שעולה מלמטה */
  variant?: 'sheet'
}

/** חלונית מודאלית נגישה (<dialog>): Esc ולחיצה על הרקע (לחיצה ושחרור) סוגרות. */
export function Modal({ open, title, onClose, children, footer, width = 36, variant }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const pressedBackdrop = useRef(false)

  // החלונית בדרך כלל יורדת מהמסך יחד עם הרכיב שלה, ואז הדפדפן לא מחזיר את הפוקוס.
  // מחזירים אותו בעצמנו לאלמנט שפתח אותה.
  // נשמר ברינדור הראשון, לפני ש-showModal מעביר את הפוקוס לתוך החלונית
  const [opener] = useState(() => document.activeElement)
  useEffect(() => {
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [opener])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      // showModal מעביר את הפוקוס לכפתור הסגירה. שדה שסומן data-autofocus מקבל אותו במקום.
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={variant ? `modal ${variant}` : 'modal'}
      style={{ width: `min(${width}rem, calc(100vw - 2rem))` }}
      aria-label={title}
      onClose={onClose}
      // v2.6.0: סוגרים רק כשגם הלחיצה וגם השחרור על הרקע. לחיצה בפנים ושחרור בחוץ
      // (למשל בבחירת טקסט) לא סוגרת
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        const fromBackdrop = pressedBackdrop.current
        pressedBackdrop.current = false
        if (fromBackdrop && event.target === event.currentTarget) onClose()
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
