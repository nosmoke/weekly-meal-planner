import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { getDb } from '../firebase/app'
import type { AvailableMeat } from '../meat/meat'
import type { ISODate } from '../week/dates'
import type { Week } from './types'

/** v2.21.0: מה שנקבע לשבוע שלם (DESIGN §4.10). המזהה הוא תחילת השבוע */
function weekRef(plannerId: string, start: ISODate) {
  return doc(getDb(), 'planners', plannerId, 'weeks', start)
}

/** מאזין לבשר הזמין בשבוע. null: לא בחרו, וכל הבשר זמין */
export function subscribeAvailableMeat(
  plannerId: string,
  start: ISODate,
  onChange: (available: AvailableMeat) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    weekRef(plannerId, start),
    (snapshot) =>
      onChange(snapshot.exists() ? new Set((snapshot.data() as Week).meatFoodIds) : null),
    onError,
  )
}

/** שומר את הבשר הזמין לשבוע. null מוחק את הבחירה, וכל הבשר חוזר להיות זמין */
export async function saveAvailableMeat(
  plannerId: string,
  uid: string,
  start: ISODate,
  foodIds: string[] | null,
): Promise<void> {
  if (foodIds === null) {
    await deleteDoc(weekRef(plannerId, start))
    return
  }
  await setDoc(weekRef(plannerId, start), {
    week: start,
    meatFoodIds: foodIds,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  })
}
