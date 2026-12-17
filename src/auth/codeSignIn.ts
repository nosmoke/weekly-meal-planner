import { signInWithCustomToken } from 'firebase/auth'
import { httpsCallable } from 'firebase/functions'
import { getFirebaseAuth, getFns } from '../firebase/app'
import { he } from '../i18n/he'

/** v2.17.0: כניסה עם קוד במייל (DESIGN §3.4) */

export class CodeError extends Error {
  /** לשליחת קוד חדש: כמה שניות לחכות */
  readonly retryAfterSec?: number
  constructor(message: string, retryAfterSec?: number) {
    super(message)
    this.retryAfterSec = retryAfterSec
  }
}

type Details = { reason?: string; result?: string; attemptsLeft?: number; retryAfterSec?: number }

function toCodeError(error: unknown): CodeError {
  const e = error as { code?: string; details?: Details }
  const d = e.details ?? {}
  const errors: Record<string, string> = he.signIn.code.errors
  if (d.result === 'wrong' && d.attemptsLeft)
    return new CodeError(he.signIn.code.wrong(d.attemptsLeft))
  const key = d.result ?? d.reason ?? ''
  if (key === 'cooldown') return new CodeError(errors.cooldown, d.retryAfterSec)
  if (errors[key]) return new CodeError(errors[key])
  // בלי תשובה מהשרת (Firebase מחזיר אז internal בלי details): כנראה אין רשת
  if (e.code === 'functions/unavailable' || (e.code === 'functions/internal' && !e.details)) {
    return new CodeError(he.signIn.errors['auth/network-request-failed'])
  }
  return new CodeError(he.signIn.error)
}

export async function requestCode(email: string): Promise<void> {
  try {
    await httpsCallable(getFns(), 'requestSigninCode')({ email })
  } catch (error) {
    console.error(error)
    throw toCodeError(error)
  }
}

export async function signInWithCode(email: string, code: string): Promise<void> {
  let token: string
  try {
    const result = await httpsCallable<unknown, { token: string }>(
      getFns(),
      'verifySigninCode',
    )({ email, code })
    token = result.data.token
  } catch (error) {
    console.error(error)
    throw toCodeError(error)
  }
  await signInWithCustomToken(getFirebaseAuth(), token)
}
