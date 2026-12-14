import {
  GoogleAuthProvider,
  linkWithCredential,
  OAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signOut as firebaseSignOut,
  type AuthCredential,
  type User,
} from 'firebase/auth'
import { useEffect, useState } from 'react'
import { getFirebaseAuth, isFirebaseConfigured, popupSignIn } from '../firebase/app'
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
export type PendingLink = { from: AuthProviderKind; credential: AuthCredential }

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

function credentialFromError(kind: AuthProviderKind, error: unknown): AuthCredential | null {
  const e = error as Parameters<typeof OAuthProvider.credentialFromError>[0]
  return kind === 'microsoft'
    ? OAuthProvider.credentialFromError(e)
    : GoogleAuthProvider.credentialFromError(e)
}

function stateFor(user: User | null): AuthState {
  if (!user) return { status: 'signedOut' }
  return user.emailVerified ? { status: 'signedIn', user } : { status: 'unverified', user }
}

export function useAuth() {
  const [state, setState] = useState<AuthState>(() =>
    isFirebaseConfigured ? { status: 'loading' } : { status: 'unconfigured' },
  )
  const [pendingLink, setPendingLink] = useState<PendingLink>()

  useEffect(() => {
    if (!isFirebaseConfigured) return
    return onAuthStateChanged(getFirebaseAuth(), (user) => setState(stateFor(user)))
  }, [])

  const signIn = async (kind: AuthProviderKind = 'google') => {
    const auth = getFirebaseAuth()
    // רק popup: redirect לא עובד בדפדפנים שחוסמים אחסון צד שלישי (Safari) כשהאתר לא מתארח ב-Firebase.
    try {
      const result = await popupSignIn(auth, createProvider(kind), kind)
      if (pendingLink && pendingLink.from !== kind) {
        setPendingLink(undefined)
        try {
          await linkWithCredential(result.user, pendingLink.credential)
        } catch (error) {
          // הכניסה עצמה הצליחה. החיבור ינוסה שוב בפעם הבאה שהמשתמש ייכנס עם הספק השני.
          console.error(error)
        }
      }
    } catch (error) {
      const code = authErrorCode(error)
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
      if (code === 'auth/account-exists-with-different-credential') {
        const credential = credentialFromError(kind, error)
        if (credential) {
          setPendingLink({ from: kind, credential })
          return
        }
      }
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

  return { state, signIn, signOut, pendingLink, cancelLink, sendVerification, checkVerified }
}
