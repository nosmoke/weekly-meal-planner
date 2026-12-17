import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithCredential,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  type Auth,
  type AuthProvider,
  type UserCredential,
} from 'firebase/auth'
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore'
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { appCheckSiteKey, firebaseConfig } from './config'

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.appId)

/** בפיתוח מקומי: VITE_USE_EMULATORS=true npm run dev, יחד עם npm run emulators. */
export const useEmulators = import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true'

let app: FirebaseApp | undefined
let auth: Auth | undefined
let db: Firestore | undefined
let functions: Functions | undefined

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

/** v2.17.0: הפונקציות בשרת (כניסה עם קוד במייל), באותו אזור כמו functions/src */
export function getFns(): Functions {
  if (!functions) {
    functions = getFunctions(getApp(), 'europe-west1')
    if (useEmulators) connectFunctionsEmulator(functions, '127.0.0.1', 5001)
  }
  return functions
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

type EmulatorAccount = { email: string; name: string; verified: boolean }
type ProviderKind = 'google' | 'microsoft'

function emulatorCredential(provider: ProviderKind, account: EmulatorAccount) {
  const idToken = JSON.stringify({
    sub: provider === 'google' ? account.email : `${provider}:${account.email}`,
    email: account.email,
    email_verified: account.verified,
    name: account.name,
  })
  return provider === 'microsoft'
    ? new OAuthProvider('microsoft.com').credential({ idToken })
    : GoogleAuthProvider.credential(idToken)
}

/** החשבון שה"חלון" הבא של כל ספק יחזיר בבדיקות (רק מול האמולטור) */
const emulatorPopupAccounts: Partial<Record<ProviderKind, EmulatorAccount>> = {}
const EMULATOR_REDIRECT_KEY = 'emulatorRedirect'
/** בבדיקות: החלון הקופץ "נחסם", כמו בדפדפן שחוסם חלונות */
let emulatorPopupsBlocked = false

export type SignInMode = 'popup' | 'redirect'

/**
 * כניסה עם הספק, בחלון קופץ או בהעברת עמוד (v2.14.0). בהעברת עמוד הפונקציה לא חוזרת:
 * הדף עובר לספק, והתוצאה מגיעה ב-pendingRedirectResult אחרי החזרה.
 * מול האמולטור, אם בדיקה קבעה חשבון לספק, נכנסים איתו בלי הספק (החלון של האמולטור טוען
 * סקריפט מ-Google, שלא תמיד זמין בסביבת הבדיקות). בהעברת עמוד הדף נטען מחדש, כמו בחזרה מהספק.
 */
export async function providerSignIn(
  auth: Auth,
  provider: AuthProvider,
  kind: ProviderKind,
  mode: SignInMode,
): Promise<UserCredential | undefined> {
  const account = useEmulators ? emulatorPopupAccounts[kind] : undefined
  if (account && mode === 'redirect') {
    sessionStorage.setItem(EMULATOR_REDIRECT_KEY, JSON.stringify({ kind, account }))
    window.location.reload()
    return new Promise<never>(() => {})
  }
  if (account && emulatorPopupsBlocked) {
    throw Object.assign(new Error('popup blocked'), { code: 'auth/popup-blocked' })
  }
  if (account) return signInWithCredential(auth, emulatorCredential(kind, account))
  if (mode === 'redirect') {
    await signInWithRedirect(auth, provider)
    return new Promise<never>(() => {})
  }
  return signInWithPopup(auth, provider)
}

/** התוצאה של כניסה בהעברת עמוד, אחרי החזרה מהספק. null אם לא הייתה כזו. */
export async function pendingRedirectResult(auth: Auth): Promise<UserCredential | null> {
  const saved = useEmulators ? sessionStorage.getItem(EMULATOR_REDIRECT_KEY) : null
  if (saved) {
    sessionStorage.removeItem(EMULATOR_REDIRECT_KEY)
    const { kind, account } = JSON.parse(saved) as { kind: ProviderKind; account: EmulatorAccount }
    return signInWithCredential(auth, emulatorCredential(kind, account))
  }
  return getRedirectResult(auth)
}

/**
 * פיתוח מקומי בלבד: התחברות לאמולטור בלי חלון של Google או Microsoft, לבדיקות מקצה לקצה.
 * לא קיים בבנייה לייצור (useEmulators תמיד false שם).
 */
function exposeEmulatorSignIn(auth: Auth) {
  Object.assign(window, {
    __emulatorSignIn: (
      email: string,
      name = email,
      provider: ProviderKind = 'google',
      verified = provider === 'google',
    ) => signInWithCredential(auth, emulatorCredential(provider, { email, name, verified })),
    __emulatorPopupAccount: (
      provider: ProviderKind,
      email: string,
      name = email,
      verified = provider === 'google',
    ) => {
      emulatorPopupAccounts[provider] = { email, name, verified }
    },
    __emulatorBlockPopups: () => {
      emulatorPopupsBlocked = true
    },
  })
}
