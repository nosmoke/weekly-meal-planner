import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { firebaseConfig } from './config'

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.appId)

let app: FirebaseApp | undefined
let auth: Auth | undefined

export function getFirebaseAuth(): Auth {
  if (!isFirebaseConfigured) throw new Error('Firebase is not configured')
  app ??= initializeApp(firebaseConfig)
  auth ??= getAuth(app)
  return auth
}
