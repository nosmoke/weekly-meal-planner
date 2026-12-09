import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { he } from '../i18n/he'

export type DayAction = {
  key: string
  label: string
  onSelect: () => void
  /** מעט זמן: פעולה שמסמנת מצב */
  checked?: boolean
  disabled?: boolean
  hint?: string
  danger?: boolean
}

type Props = {
  /** מה שמוצג על הכפתור: שם היום והתאריך */
  children: ReactNode
  /** השם המלא של היום, לקוראי מסך */
  title: string
  actions: DayAction[]
  className?: string
  /** v2.7.1: שם התפריט לקוראי מסך, כשהוא לא תפריט של יום (למשל החלפת לוח) */
  label?: string
}

/**
 * v2.6.0: תפריט קטן ליום. לחיצה על כותרת היום פותחת את הפעולות היומיות (מעט זמן,
 * המלצה, העתקה וניקוי), במקום כפתורים בכותרת. הצבעים, הפינות והצל לפי הסגנון.
 */
export function DayMenu({ children, title, actions, className, label }: Props) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const first = root.current?.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')
    first?.focus()
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [open])

  const close = (focusTrigger: boolean) => {
    setOpen(false)
    if (focusTrigger) trigger.current?.focus()
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open) return
    const items = [
      ...(root.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? []),
    ]
    const index = items.indexOf(document.activeElement as HTMLElement)
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close(true)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      items[(index + 1) % items.length]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      items[(index - 1 + items.length) % items.length]?.focus()
    } else if (event.key === 'Tab') {
      close(false)
    }
  }

  return (
    // span ולא div: התפריט יושב בתוך כותרת היום (h3)
    <span
      ref={root}
      className={['day-menu-root', className].filter(Boolean).join(' ')}
      onKeyDown={onKeyDown}
    >
      <button
        ref={trigger}
        type="button"
        className="day-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        {children}
        <span className="day-menu-chevron" aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <span
          id={menuId}
          className="day-menu"
          role="menu"
          aria-label={label ?? he.dayMenu.label(title)}
        >
          {actions.map((a) => (
            <button
              key={a.key}
              type="button"
              role={a.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
              aria-checked={a.checked}
              className={a.danger ? 'day-menu-item danger' : 'day-menu-item'}
              disabled={a.disabled}
              title={a.hint}
              onClick={() => {
                close(true)
                a.onSelect()
              }}
            >
              <span className="day-menu-check" aria-hidden="true">
                {a.checked ? '✓' : ''}
              </span>
              <span className="day-menu-label">{a.label}</span>
              {a.hint && <small className="muted day-menu-hint">{a.hint}</small>}
            </button>
          ))}
        </span>
      )}
    </span>
  )
}
