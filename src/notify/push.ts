import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore'
import { getApp, getDb, useEmulators } from '../firebase/app'
import { webPushVapidKey } from '../firebase/config'

/**
 * התראות בטלפון (DESIGN §5.9, v2.0.0): Web Push דרך Firebase Cloud Messaging. כל מכשיר
 * נרשם בנפרד, והאסימון שלו נשמר ב-users/{uid}/pushTokens/{token}. באייפון זה עובד רק
 * באפליקציה שנוספה למסך הבית (iOS 16.4 ומעלה), ובקשת ההרשאה חייבת לבוא מלחיצה.
 */

const LOCAL_KEY = 'pushToken'

export type PushSupport = 'ok' | 'unsupported' | 'notConfigured'

export function pushSupport(): PushSupport {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  )
    return 'unsupported'
  if (!webPushVapidKey || useEmulators) return 'notConfigured'
  return 'ok'
}

/** האסימון של המכשיר הזה, אם נרשם */
export function localPushToken(): string | undefined {
  try {
    return localStorage.getItem(LOCAL_KEY) ?? undefined
  } catch {
    return undefined
  }
}

function tokens(uid: string) {
  return collection(getDb(), 'users', uid, 'pushTokens')
}

export type EnableResult = 'ok' | 'denied' | 'failed'

/** מבקש הרשאה ורושם את המכשיר. לקרוא ישר מלחיצה של המשתמש */
export async function enablePush(uid: string): Promise<EnableResult> {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return 'denied'
  try {
    const { getMessaging, getToken } = await import('firebase/messaging')
    const registration = await navigator.serviceWorker.ready
    const token = await getToken(getMessaging(getApp()), {
      vapidKey: webPushVapidKey,
      serviceWorkerRegistration: registration,
    })
    if (!token) return 'failed'
    await setDoc(doc(tokens(uid), token), {
      token,
      userAgent: navigator.userAgent.slice(0, 300),
      updatedAt: serverTimestamp(),
    })
    localStorage.setItem(LOCAL_KEY, token)
    return 'ok'
  } catch (error) {
    console.error(error)
    return 'failed'
  }
}

/** מבטל את המכשיר הזה. מחזיר כמה מכשירים נשארו רשומים */
export async function disablePush(uid: string): Promise<number> {
  const token = localPushToken()
  if (token) {
    try {
      const { deleteToken, getMessaging } = await import('firebase/messaging')
      await deleteToken(getMessaging(getApp()))
    } catch (error) {
      console.error(error)
    }
    await deleteDoc(doc(tokens(uid), token))
    localStorage.removeItem(LOCAL_KEY)
  }
  return (await getDocs(tokens(uid))).size
}
