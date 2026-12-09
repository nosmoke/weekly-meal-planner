import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  signInWithCredential,
  type Auth,
} from 'firebase/auth'
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { appCheckSiteKey, firebaseConfig } from './config'

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.appId)

/** בפיתוח מקומי: VITE_USE_EMULATORS=true npm run dev, יחד עם npm run emulators. */
export const useEmulators = import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true'

let app: FirebaseApp | undefined
let auth: Auth | undefined
let db: Firestore | undefined

export function getApp(): FirebaseApp {
  if (!isFirebaseConfigured) throw new Error('Firebase is not configured')
  if (!app) {
    app = initializeApp(
      useEmulators ? { ...firebaseConfig, projectId: 'demo-weekly-meal-planner' } : firebaseConfig,
    )
    // App Check: רק בקשות מהאתר עצמו מגיעות ל-Firestore. לא באמולטור, ולא כל עוד אין מפתח.
    if (appCheckSiteKey && !useEmulators) {
      initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      })
    }
  }
  return app
}

export function getFirebaseAuth(): Auth {
  if (!auth) {
    auth = getAuth(getApp())
    if (useEmulators) {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
      exposeEmulatorSignIn(auth)
    }
  }
  return auth
}

export function getDb(): Firestore {
  if (!db) {
    // מטמון מקומי: עבודה בלי רשת וסנכרון כשהרשת חוזרת, גם בכמה לשוניות
    db = initializeFirestore(getApp(), {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
    if (useEmulators) connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
  return db
}

/**
 * פיתוח מקומי בלבד: התחברות לאמולטור בלי חלון של Google, לבדיקות מקצה לקצה.
 * לא קיים בבנייה לייצור (useEmulators תמיד false שם).
 */
function exposeEmulatorSignIn(auth: Auth) {
  Object.assign(window, {
    __emulatorSignIn: (email: string, displayName = email) =>
      signInWithCredential(
        auth,
        GoogleAuthProvider.credential(
          JSON.stringify({ sub: email, email, email_verified: true, name: displayName }),
        ),
      ),
  })
}
