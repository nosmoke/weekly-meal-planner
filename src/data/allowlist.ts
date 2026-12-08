import { doc, getDoc } from 'firebase/firestore'
import { getDb } from '../firebase/app'

/** האם המייל ברשימת המורשים (DESIGN §6). כללי האבטחה מאפשרים לבדוק רק את המייל של עצמך. */
export async function isAllowed(email: string): Promise<boolean> {
  const snapshot = await getDoc(doc(getDb(), 'allowedUsers', email.toLowerCase()))
  return snapshot.exists()
}
