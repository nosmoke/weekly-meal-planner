import { useCallback, useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import {
  applyUpdate,
  CHECK_EVERY_MS,
  cleanUrl,
  fetchRemoteVersion,
  isUpdateAvailable,
} from './update'

let registration: ServiceWorkerRegistration | undefined
const listeners = new Set<() => void>()
let needRefresh = false

/** נרשם פעם אחת, בטעינת האפליקציה */
export function registerServiceWorker(): void {
  registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefresh = true
      listeners.forEach((l) => l())
    },
    onRegisteredSW(_url, reg) {
      registration = reg
    },
  })
}

/**
 * האם יש גרסה חדשה (v2.2.0). בודק בטעינה, כשהאפליקציה חוזרת מהרקע, ופעם ברבע שעה
 * כשהיא מוצגת. גם ה-service worker מודיע כשגרסה חדשה מוכנה.
 */
export function useUpdate() {
  const [available, setAvailable] = useState(needRefresh)
  const [updating, setUpdating] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    // אחרי עדכון בכוח: מסירים מהכתובת את הפרמטר שעקף את המטמון
    const clean = cleanUrl(window.location.href)
    if (clean) window.history.replaceState(window.history.state, '', clean)

    const onNeedRefresh = () => setAvailable(true)
    listeners.add(onNeedRefresh)

    let stopped = false
    const check = async () => {
      if (document.visibilityState !== 'visible') return
      registration?.update().catch(() => undefined)
      const remote = await fetchRemoteVersion(import.meta.env.BASE_URL)
      if (!stopped && isUpdateAvailable(remote, __APP_VERSION__)) {
        setAvailable(true)
        // הודעה שנסגרה חוזרת בבדיקה הבאה, כשהאפליקציה חוזרת מהרקע
        setDismissed(false)
      }
    }
    void check()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    const timer = window.setInterval(() => void check(), CHECK_EVERY_MS)
    return () => {
      stopped = true
      listeners.delete(onNeedRefresh)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
      window.clearInterval(timer)
    }
  }, [])

  const update = useCallback(() => {
    setUpdating(true)
    void applyUpdate()
  }, [])

  return {
    visible: available && !dismissed,
    updating,
    update,
    dismiss: () => setDismissed(true),
  }
}
