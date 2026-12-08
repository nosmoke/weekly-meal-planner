import { useId, useState, type ReactNode } from 'react'

type Props = {
  /** מזהה קבוע, לשמירת מצב הקיפול (localStorage) */
  id: string
  title: string
  className?: string
  children: ReactNode
}

const STORAGE_KEY = 'collapsedSettings'

function loadCollapsed(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

function saveCollapsed(id: string, collapsed: boolean): void {
  try {
    const set = loadCollapsed()
    if (collapsed) set.add(id)
    else set.delete(id)
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]))
  } catch {
    // localStorage לא זמין
  }
}

/** כרטיס הגדרות מתקפל. הכותרת היא כפתור, והמצב נשמר במכשיר. */
export function SettingsCard({ id, title, className, children }: Props) {
  const [open, setOpen] = useState(() => !loadCollapsed().has(id))
  const bodyId = useId()
  return (
    <section className={['card', 'settings-card', className].filter(Boolean).join(' ')}>
      <h3 className="settings-card-title">
        <button
          type="button"
          className="settings-card-toggle"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => {
            saveCollapsed(id, open)
            setOpen(!open)
          }}
        >
          <span>{title}</span>
          <span className="settings-card-chevron" aria-hidden="true">
            ▾
          </span>
        </button>
      </h3>
      <div id={bodyId} hidden={!open}>
        {children}
      </div>
    </section>
  )
}
