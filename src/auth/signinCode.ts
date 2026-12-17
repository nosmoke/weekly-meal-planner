/**
 * v2.17.0: כניסה עם קוד במייל (DESIGN §3.4). הכללים כאן משותפים לאפליקציה ולפונקציה
 * בשרת (functions/src/signinCode.ts), כדי שייבדקו בבדיקות יחידה בלי Firestore.
 */

/** כמה זמן קוד תקף */
export const CODE_TTL_MS = 5 * 60 * 1000
/** כמה ניסיונות לכל קוד. אחרי זה הוא נמחק */
export const MAX_ATTEMPTS = 6
/** זמן מינימלי בין שתי בקשות לקוד לאותו מייל */
export const RESEND_MS = 30 * 1000
/** כמה קודים אפשר לבקש לאותו מייל ביום (לפי שעון ישראל) */
export const DAILY_LIMIT = 20
export const CODE_LENGTH = 6

/** המצב שנשמר לכל מייל (signinCodes/{email}). השדות של הקוד נמחקים אחרי שימוש */
export type CodeState = {
  codeHash?: string
  salt?: string
  /** מילישניות */
  expiresAt?: number
  attempts?: number
  lastSentAt?: number
  day?: string
  dayCount?: number
}

export type RequestDecision =
  | { ok: true; day: string; dayCount: number }
  | { ok: false; reason: 'cooldown'; retryAfterSec: number }
  | { ok: false; reason: 'daily-limit' }

export function normalizeEmail(email: unknown): string | undefined {
  if (typeof email !== 'string') return undefined
  const e = email.trim().toLowerCase()
  return e.length <= 254 && /^[^@/\s]+@[^@/\s]+\.[^@/\s]+$/.test(e) ? e : undefined
}

/** היום בישראל, כדי שהתקרה היומית תתאפס בחצות של המשתמשים */
export function israelDay(now: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(now)
}

/** האם אפשר לשלוח קוד חדש עכשיו */
export function decideRequest(prev: CodeState | undefined, now: number): RequestDecision {
  if (prev?.lastSentAt !== undefined && now - prev.lastSentAt < RESEND_MS) {
    return {
      ok: false,
      reason: 'cooldown',
      retryAfterSec: Math.ceil((RESEND_MS - (now - prev.lastSentAt)) / 1000),
    }
  }
  const day = israelDay(now)
  const used = prev?.day === day ? (prev.dayCount ?? 0) : 0
  if (used >= DAILY_LIMIT) return { ok: false, reason: 'daily-limit' }
  return { ok: true, day, dayCount: used + 1 }
}

export type VerifyDecision =
  | { result: 'ok' }
  | { result: 'no-code' }
  | { result: 'expired' }
  | { result: 'wrong'; attemptsLeft: number }
  | { result: 'too-many' }

/** בודק קוד מול המצב השמור. matches: האם ה-hash של הקוד שהוקלד תואם */
export function decideVerify(
  state: CodeState | undefined,
  matches: boolean,
  now: number,
): VerifyDecision {
  if (!state?.codeHash || state.expiresAt === undefined) return { result: 'no-code' }
  if (now > state.expiresAt) return { result: 'expired' }
  if (matches) return { result: 'ok' }
  const attempts = (state.attempts ?? 0) + 1
  if (attempts >= MAX_ATTEMPTS) return { result: 'too-many' }
  return { result: 'wrong', attemptsLeft: MAX_ATTEMPTS - attempts }
}

export const isCodeShaped = (code: unknown): code is string =>
  typeof code === 'string' && new RegExp(`^\\d{${CODE_LENGTH}}$`).test(code)
