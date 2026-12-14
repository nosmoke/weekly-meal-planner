import {
  GoogleAuthProvider,
  linkWithCredential,
  OAuthCredential,
  OAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signOut as firebaseSignOut,
  type User,
  type UserCredential,
} from 'firebase/auth'
import { useEffect, useState } from 'react'
import {
  getFirebaseAuth,
  isFirebaseConfigured,
  pendingRedirectResult,
  providerSignIn,
  type SignInMode,
} from '../firebase/app'
import { authErrorCode } from './authErrors'

export type AuthProviderKind = 'google' | 'microsoft'

export type AuthState =
  | { status: 'unconfigured' }
  | { status: 'loading' }
  | { status: 'signedOut' }
  // v2.12.0: חשבון (בדרך כלל של מיקרוסופט) שהמייל שלו עוד לא אומת. הכללים דורשים מייל מאומת.
  | { status: 'unverified'; user: User }
  | { status: 'signedIn'; user: User }

/**
 * v2.12.0: ניסיון כניסה שנעצר כי המייל כבר שייך לחשבון שנכנס עם הספק השני.
 * אחרי כניסה עם הספק השני, הפרטים של הראשון מחוברים לאותו חשבון.
 */
export type PendingLink = { from: AuthProviderKind; credential: OAuthCredential }

// v2.14.0: בהעברת עמוד הדף נטען מחדש, ולכן מה שצריך אחרי החזרה נשמר ב-sessionStorage
const PENDING_LINK_KEY = 'authPendingLink'
const REDIRECT_KIND_KEY = 'authRedirectKind'

function createProvider(kind: AuthProviderKind) {
  if (kind === 'microsoft') {
    const provider = new OAuthProvider('microsoft.com')
    // חשבונות אישיים (outlook, hotmail, live) וגם חשבונות עבודה או לימודים
    provider.setCustomParameters({ prompt: 'select_account', tenant: 'common' })
    return provider
  }
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  return provider
}

function credentialFromError(kind: AuthProviderKind, error: unknown): OAuthCredential | null {
  const e = error as Parameters<typeof OAuthProvider.credentialFromError>[0]
  return kind === 'microsoft'
    ? OAuthProvider.credentialFromError(e)
    : GoogleAuthProvider.credentialFromError(e)
}

function stateFor(user: User | null): AuthState {
  if (!user) return { status: 'signedOut' }
  return user.emailVerified ? { status: 'signedIn', user } : { status: 'unverified', user }
}

/**
 * v2.14.0: אפליקציה שנפתחת מאייקון במסך הבית (במיוחד באייפון) לא יכולה לפתוח חלון קופץ,
 * ולכן שם נכנסים בהעברת עמוד. בדפדפן רגיל נשארים עם חלון, שלא מאבד את המסך הנוכחי.
 */
function preferredMode(): SignInMode {
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  return standalone ? 'redirect' : 'popup'
}

function savePendingLink(link: PendingLink | undefined) {
  try {
    if (link) {
      sessionStorage.setItem(
        PENDING_LINK_KEY,
        JSON.stringify({ from: link.from, credential: link.credential.toJSON() }),
      )
    } else sessionStorage.removeItem(PENDING_LINK_KEY)
  } catch {
    // sessionStorage לא זמין: החיבור פשוט לא ישרוד העברת עמוד
  }
}

function loadPendingLink(): PendingLink | undefined {
  try {
    const saved = sessionStorage.getItem(PENDING_LINK_KEY)
    if (!saved) return undefined
    const { from, credential } = JSON.parse(saved) as { from: AuthProviderKind; credential: object }
    const restored = OAuthCredential.fromJSON(credential)
    return restored ? { from, credential: restored } : undefined
  } catch {
    return undefined
  }
}

function takeRedirectKind(): AuthProviderKind | undefined {
  try {
    const kind = sessionStorage.getItem(REDIRECT_KIND_KEY)
    sessionStorage.removeItem(REDIRECT_KIND_KEY)
    return kind === 'google' || kind === 'microsoft' ? kind : undefined
  } catch {
    return undefined
  }
}

const isCancel = (code: string | undefined) =>
  code === 'auth/popup-closed-by-user' ||
  code === 'auth/cancelled-popup-request' ||
  code === 'auth/redirect-cancelled-by-user'

export function useAuth() {
  const [state, setState] = useState<AuthState>(() =>
    isFirebaseConfigured ? { status: 'loading' } : { status: 'unconfigured' },
  )
  const [pendingLink, setPendingLinkState] = useState<PendingLink | undefined>(() =>
    isFirebaseConfigured ? loadPendingLink() : undefined,
  )
  /** v2.14.0: שגיאה בכניסה בהעברת עמוד, שמוצגת במסך הכניסה אחרי החזרה */
  const [redirectError, setRedirectError] = useState<unknown>()

  const setPendingLink = (link: PendingLink | undefined) => {
    savePendingLink(link)
    setPendingLinkState(link)
  }

  /** אחרי כניסה מוצלחת: מחבר את הספק הראשון, אם חיכה לחיבור */
  const completeLink = async (result: UserCredential, kind: AuthProviderKind) => {
    const link = loadPendingLink()
    if (!link || link.from === kind) return
    setPendingLink(undefined)
    try {
      await linkWithCredential(result.user, link.credential)
    } catch (error) {
      // הכניסה עצמה הצליחה. החיבור ינוסה שוב בפעם הבאה שהמשתמש ייכנס עם הספק השני.
      console.error(error)
    }
  }

  /** כניסה שנכשלה כי המייל שייך לספק השני: שומרים את הפרטים לחיבור. אחרת: false */
  const holdForLink = (kind: AuthProviderKind, error: unknown): boolean => {
    if (authErrorCode(error) !== 'auth/account-exists-with-different-credential') return false
    const credential = credentialFromError(kind, error)
    if (!credential) return false
    setPendingLink({ from: kind, credential })
    return true
  }

  useEffect(() => {
    if (!isFirebaseConfigured) return
    const auth = getFirebaseAuth()
    const kind = takeRedirectKind()
    if (kind) {
      pendingRedirectResult(auth)
        .then((result) => (result ? completeLink(result, kind) : undefined))
        .catch((error: unknown) => {
          if (isCancel(authErrorCode(error)) || holdForLink(kind, error)) return
          console.error(error)
          setRedirectError(error)
        })
    }
    return onAuthStateChanged(auth, (user) => setState(stateFor(user)))
    // פעם אחת בטעינה
  }, [])

  const redirectSignIn = async (kind: AuthProviderKind) => {
    try {
      sessionStorage.setItem(REDIRECT_KIND_KEY, kind)
    } catch {
      // בלי sessionStorage עדיין נכנסים. רק חיבור החשבונות לא יעבוד
    }
    await providerSignIn(getFirebaseAuth(), createProvider(kind), kind, 'redirect')
  }

  const signIn = async (kind: AuthProviderKind = 'google') => {
    setRedirectError(undefined)
    if (preferredMode() === 'redirect') return redirectSignIn(kind)
    try {
      const result = await providerSignIn(getFirebaseAuth(), createProvider(kind), kind, 'popup')
      if (result) await completeLink(result, kind)
    } catch (error) {
      const code = authErrorCode(error)
      if (isCancel(code) || holdForLink(kind, error)) return
      // החלון נחסם (הגדרות הדפדפן, או הגבלות במכשיר): עוברים להעברת עמוד
      if (code === 'auth/popup-blocked') return redirectSignIn(kind)
      throw error
    }
  }

  /** שולח מייל אימות לחשבון שהמייל שלו עוד לא אומת */
  const sendVerification = async () => {
    if (state.status !== 'unverified') return
    await sendEmailVerification(state.user)
  }

  /** בודק שוב אם המייל אומת. אם כן, מרענן את הטוקן (שהכללים יראו את האימות) ונכנס. */
  const checkVerified = async (): Promise<boolean> => {
    if (state.status !== 'unverified') return true
    const { user } = state
    await user.reload()
    if (!user.emailVerified) return false
    await user.getIdToken(true)
    setState({ status: 'signedIn', user })
    return true
  }

  const signOut = () => {
    setPendingLink(undefined)
    return firebaseSignOut(getFirebaseAuth())
  }

  const cancelLink = () => setPendingLink(undefined)

  return {
    state,
    signIn,
    signOut,
    pendingLink,
    cancelLink,
    redirectError,
    sendVerification,
    checkVerified,
  }
}
