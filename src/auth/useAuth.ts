import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth'
import { useEffect, useState } from 'react'
import { getFirebaseAuth, isFirebaseConfigured } from '../firebase/app'

export type AuthState =
  | { status: 'unconfigured' }
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: User }

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
])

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
    try {
      await signInWithPopup(auth, provider)
    } catch (error) {
      const code = (error as { code?: string }).code
      if (code && POPUP_FALLBACK_CODES.has(code)) {
        await signInWithRedirect(auth, provider)
        return
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
      throw error
    }
  }

  const signOut = () => firebaseSignOut(getFirebaseAuth())

  return { state, signIn, signOut }
}
