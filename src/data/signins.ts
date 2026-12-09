import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore'
import { getDb } from '../firebase/app'

/**
 * מעקב כניסות (DESIGN §6.1, v1.6.0). מסמך אחד לכל משתמש, signins/{uid}, עם מונה.
 * כך המסך של המנהל קורא מסמך אחד לכל משתמש, ולא אירוע לכל כניסה.
 */
export type SigninCounter = {
  uid: string
  email: string
  count: number
  firstAt?: Timestamp
  lastAt?: Timestamp
}

/** הכי הרבה משתמשים שהמסך קורא בפעם אחת */
export const SIGNINS_LIMIT = 200

const SESSION_KEY = 'signinCounted'

/** האם הכניסה כבר נספרה בלשונית הזו. רענון או מעבר מסך לא נספרים שוב. */
export function alreadyCounted(uid: string, storage: Pick<Storage, 'getItem'>): boolean {
  try {
    return storage.getItem(SESSION_KEY) === uid
  } catch {
    return false
  }
}

function markCounted(uid: string): void {
  try {
    sessionStorage.setItem(SESSION_KEY, uid)
  } catch {
    // sessionStorage לא זמין: במקרה הגרוע הכניסה תיספר שוב ברענון
  }
}

/**
 * סופר כניסה, פעם אחת לכל פתיחה של האפליקציה. בלי קריאה: מנסים לעדכן, ורק אם
 * המסמך עוד לא קיים יוצרים אותו.
 */
export async function countSignin(uid: string, email: string): Promise<void> {
  if (alreadyCounted(uid, sessionStorage)) return
  markCounted(uid)
  const ref = doc(getDb(), 'signins', uid)
  try {
    await updateDoc(ref, { email, count: increment(1), lastAt: serverTimestamp() })
  } catch (error) {
    // עדכון של מסמך שלא קיים נדחה: כ-not-found, או כ-permission-denied כשהכללים
    // לא מוצאים מונה קודם. בשני המקרים יוצרים אותו. כשל אמיתי ייכשל גם ביצירה.
    const code = (error as { code?: string }).code
    if (code !== 'not-found' && code !== 'permission-denied') throw error
    await setDoc(ref, {
      email,
      count: 1,
      firstAt: serverTimestamp(),
      lastAt: serverTimestamp(),
    })
  }
}

/** האם המשתמש מנהל (יש לו מסמך ב-admins). קריאה אחת, ושגיאה נחשבת "לא". */
export async function isAdmin(uid: string): Promise<boolean> {
  try {
    return (await getDoc(doc(getDb(), 'admins', uid))).exists()
  } catch {
    return false
  }
}

/** כל המונים, מהכניסה האחרונה. קריאה אחת לכל משתמש, עד SIGNINS_LIMIT. */
export async function loadSignins(): Promise<SigninCounter[]> {
  const snap = await getDocs(
    query(collection(getDb(), 'signins'), orderBy('lastAt', 'desc'), limit(SIGNINS_LIMIT)),
  )
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      uid: d.id,
      email: String(data.email ?? ''),
      count: Number(data.count ?? 0),
      firstAt: data.firstAt as Timestamp | undefined,
      lastAt: data.lastAt as Timestamp | undefined,
    }
  })
}
