import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth'
import { useEffect, useState } from 'react'
import { getFirebaseAuth, isFirebaseConfigured } from '../firebase/app'
import { authErrorCode } from './authErrors'

export type AuthState =
  | { status: 'unconfigured' }
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: User }

export function useAuth() {
  const [state, setState] = useState<AuthState>(() =>
    isFirebaseConfigured ? { status: 'loading' } : { status: 'unconfigured' },
  )

  useEffect(() => {
    if (!isFirebaseConfigured) return
    return onAuthStateChanged(getFirebaseAuth(), (user) => {
      setState(user ? { status: 'signedIn', user } : { status: 'signedOut' })
    })
  }, [])

  const signIn = async () => {
    const auth = getFirebaseAuth()
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    // רק popup: redirect לא עובד בדפדפנים שחוסמים אחסון צד שלישי (Safari) כשהאתר לא מתארח ב-Firebase.
    try {
      await signInWithPopup(auth, provider)
    } catch (error) {
      const code = authErrorCode(error)
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
      throw error
    }
  }

  const signOut = () => firebaseSignOut(getFirebaseAuth())

  return { state, signIn, signOut }
}
