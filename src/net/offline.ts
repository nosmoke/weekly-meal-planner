import { useEffect, useState } from 'react'

/**
 * בלי רשת, Firestore שומר את השינוי במטמון המקומי ומציג אותו מיד, אבל ההבטחה של
 * הכתיבה מתממשת רק כשהשרת מאשר. כדי שחלונית לא תיתקע על "שומר…", בלי רשת לא מחכים
 * לאישור. אם השרת ידחה את השינוי אחר כך, מוצגת הודעה כללית (WriteErrorBanner).
 */
export async function writeOrQueue(write: Promise<unknown>): Promise<void> {
  if (navigator.onLine) {
    await write
    return
  }
  write.catch((error: unknown) => {
    console.error(error)
    reportWriteError()
  })
}

const listeners = new Set<() => void>()

export function reportWriteError(): void {
  listeners.forEach((l) => l())
}

export function useWriteErrors(): [boolean, () => void] {
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const listener = () => setFailed(true)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])
  return [failed, () => setFailed(false)]
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}
