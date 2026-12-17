/**
 * v2.17.0: כניסה עם קוד במייל (DESIGN §3.4). שתי פונקציות שהאפליקציה קוראת להן:
 * requestSigninCode שולחת קוד בן 6 ספרות, ו-verifySigninCode בודקת אותו ומחזירה
 * custom token לכניסה ל-Firebase. המצב נשמר ב-signinCodes/{email}, שרק השרת ניגש אליו.
 */
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { logger } from 'firebase-functions'
import { HttpsError, onCall, type CallableOptions } from 'firebase-functions/https'
import type { SecretParam } from 'firebase-functions/params'
import nodemailer, { type Transporter } from 'nodemailer'
import { he } from '../../src/i18n/he'
import {
  CODE_LENGTH,
  CODE_TTL_MS,
  decideRequest,
  decideVerify,
  isCodeShaped,
  normalizeEmail,
  type CodeState,
} from '../../src/auth/signinCode'

const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true'

const hashCode = (salt: string, code: string) =>
  createHash('sha256').update(`${salt}:${code}`).digest('hex')

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, 'hex')
  const y = Buffer.from(b, 'hex')
  return x.length === y.length && timingSafeEqual(x, y)
}

type Smtp = { user?: SecretParam; pass?: SecretParam }

export function signinCodeFunctions(smtp: Smtp) {
  const options: CallableOptions = {
    region: 'europe-west1',
    memory: '256MiB',
    cpu: 'gcf_gen1',
    concurrency: 1,
    maxInstances: 3,
    secrets: smtp.user && smtp.pass ? [smtp.user, smtp.pass] : [],
  }
  let transport: Transporter | undefined

  async function sendCode(to: string, code: string) {
    const user = smtp.user?.value()
    const pass = smtp.pass?.value()
    if (!user || !pass)
      throw new HttpsError('unavailable', 'email is not configured', { reason: 'unavailable' })
    transport ??= nodemailer.createTransport({ service: 'gmail', auth: { user, pass } })
    const t = he.signIn.code
    await transport.sendMail({
      from: { name: he.appName, address: user },
      to,
      subject: t.emailSubject(code),
      text: `${t.emailBody(code)}\n\n${t.emailFooter}`,
      html: `<div dir="rtl" style="font-family:sans-serif">
<p>${t.emailBody('')}</p>
<p style="font-size:32px;letter-spacing:6px;font-weight:bold" dir="ltr">${code}</p>
<p style="color:#888;font-size:12px">${t.emailFooter}</p>
</div>`,
    })
  }

  const requestSigninCode = onCall(options, async (request) => {
    const email = normalizeEmail((request.data as { email?: unknown } | null)?.email)
    if (!email) throw new HttpsError('invalid-argument', 'bad email', { reason: 'bad-email' })
    const db = getFirestore()
    // רק מי שמורשה לאפליקציה. כך אי אפשר לשלוח מה-Gmail של האפליקציה מיילים לכל כתובת
    const allowed = await db.doc(`allowedUsers/${email}`).get()
    if (!allowed.exists) {
      throw new HttpsError('permission-denied', 'not allowed', { reason: 'not-allowed' })
    }
    const ref = db.doc(`signinCodes/${email}`)
    const now = Date.now()
    const code = String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, '0')
    const salt = randomBytes(16).toString('hex')
    const decision = await db.runTransaction(async (tx) => {
      const prev = (await tx.get(ref)).data() as CodeState | undefined
      const d = decideRequest(prev, now)
      if (!d.ok) return d
      const next: CodeState & { debugCode?: string } = {
        codeHash: hashCode(salt, code),
        salt,
        expiresAt: now + CODE_TTL_MS,
        attempts: 0,
        lastSentAt: now,
        day: d.day,
        dayCount: d.dayCount,
      }
      // באמולטור בלבד: הבדיקות קוראות את הקוד מכאן במקום מהמייל
      if (isEmulator) next.debugCode = code
      tx.set(ref, next)
      return d
    })
    if (!decision.ok) {
      throw new HttpsError('resource-exhausted', decision.reason, decision)
    }
    if (isEmulator && !smtp.user) return { sent: true }
    try {
      await sendCode(email, code)
    } catch (error) {
      logger.error('signin code email failed', { error: String(error) })
      throw error instanceof HttpsError
        ? error
        : new HttpsError('internal', 'send failed', { reason: 'send-failed' })
    }
    return { sent: true }
  })

  const verifySigninCode = onCall(options, async (request) => {
    const data = request.data as { email?: unknown; code?: unknown } | null
    const email = normalizeEmail(data?.email)
    const code = data?.code
    if (!email || !isCodeShaped(code)) {
      throw new HttpsError('invalid-argument', 'bad input', { reason: 'bad-code' })
    }
    const db = getFirestore()
    const ref = db.doc(`signinCodes/${email}`)
    const now = Date.now()
    const clearCode = {
      codeHash: FieldValue.delete(),
      salt: FieldValue.delete(),
      expiresAt: FieldValue.delete(),
      attempts: FieldValue.delete(),
      debugCode: FieldValue.delete(),
      debugFailToken: FieldValue.delete(),
    }
    const checked = await db.runTransaction(async (tx) => {
      const state = (await tx.get(ref)).data() as
        (CodeState & { debugFailToken?: boolean }) | undefined
      const matches =
        !!state?.codeHash && !!state.salt && sameHash(hashCode(state.salt, code), state.codeHash)
      const d = decideVerify(state, matches, now)
      // קוד שפג או נכשל 6 פעמים נמחק. היום והמונה נשארים, בשביל התקרה היומית.
      // קוד נכון נמחק רק אחרי שהכניסה הצליחה (למטה), כדי שתקלה בשרת לא תשרוף אותו
      if (d.result === 'expired' || d.result === 'too-many') {
        tx.update(ref, clearCode)
      } else if (d.result === 'wrong') {
        tx.update(ref, { attempts: FieldValue.increment(1) })
      }
      return { d, codeHash: state?.codeHash, failToken: isEmulator && !!state?.debugFailToken }
    })
    const decision = checked.d
    if (decision.result !== 'ok') {
      throw new HttpsError('failed-precondition', decision.result, decision)
    }
    let token: string
    try {
      // באמולטור בלבד: הבדיקות מדמות תקלה ביצירת הכניסה
      if (checked.failToken) throw new Error('simulated token failure')
      token = await customTokenFor(email)
    } catch (error) {
      // למשל חסרה הרשאת Service Account Token Creator (DESIGN §9)
      logger.error('signin code token failed', { error: String(error) })
      throw new HttpsError('internal', 'token failed', { reason: 'server' })
    }
    // הקוד נוצל. מוחקים אותו רק אם לא נשלח בינתיים קוד חדש
    await db.runTransaction(async (tx) => {
      const state = (await tx.get(ref)).data() as CodeState | undefined
      if (state?.codeHash === checked.codeHash) tx.update(ref, clearCode)
    })
    return { token }
  })

  /** אותו מייל = אותו חשבון, גם אם נכנס קודם עם Google או Microsoft */
  async function customTokenFor(email: string): Promise<string> {
    const auth = getAuth()
    let uid: string
    try {
      const user = await auth.getUserByEmail(email)
      uid = user.uid
      // הקוד הוכיח שהמייל שלו
      if (!user.emailVerified) await auth.updateUser(uid, { emailVerified: true })
    } catch (error) {
      if ((error as { code?: string }).code !== 'auth/user-not-found') throw error
      uid = (await auth.createUser({ email, emailVerified: true })).uid
    }
    return auth.createCustomToken(uid)
  }

  return { requestSigninCode, verifySigninCode }
}
