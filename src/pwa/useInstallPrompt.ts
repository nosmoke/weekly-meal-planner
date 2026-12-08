import { useEffect, useState } from 'react'

/** האירוע של Chrome ו-Edge להתקנת PWA (לא חלק מ-lib.dom) */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallState =
  /** הדפדפן מציע התקנה בלחיצה */
  | { kind: 'prompt'; install: () => Promise<void> }
  /** אייפון ואייפד: מתקינים דרך "שיתוף" ← "הוספה למסך הבית" */
  | { kind: 'ios' }
  /** כבר מותקנת, או שאין דרך להתקין */
  | { kind: 'none' }

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

// האירוע מגיע פעם אחת, מוקדם, לפעמים לפני שמסך ההגדרות נפתח. לכן מאזינים כבר בטעינה.
let deferred: BeforeInstallPromptEvent | undefined
let installedNow = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

export function listenForInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    installedNow = true
    deferred = undefined
    notify()
  })
}

export function useInstallPrompt(): InstallState {
  const [, rerender] = useState(0)

  useEffect(() => {
    const listener = () => rerender((n) => n + 1)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])

  if (installedNow || isStandalone()) return { kind: 'none' }
  const event = deferred
  if (event) {
    return {
      kind: 'prompt',
      install: async () => {
        await event.prompt()
        const { outcome } = await event.userChoice
        if (outcome === 'accepted') installedNow = true
        deferred = undefined
        notify()
      },
    }
  }
  return isIos() ? { kind: 'ios' } : { kind: 'none' }
}
