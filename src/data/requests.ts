import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore'
import { getDb } from '../firebase/app'
import type { ISODate } from '../week/dates'
import type { FoodRequest, FoodRequestWithId, MealType } from './types'
import { requestQueryRange } from '../requests/requests'

/** v2.11.0: בקשות למאכלים לשבוע (DESIGN §4.9) */
function requestsCollection(plannerId: string) {
  return collection(getDb(), 'planners', plannerId, 'requests')
}

/**
 * מאזין לבקשות שיכולות להיות של השבוע שמתחיל ב-start. השאילתה רחבה בשבוע לכל
 * כיוון, כדי שבקשות יישארו גלויות גם אחרי שינוי יום תחילת השבוע. הסינון לשבוע
 * עצמו ב-requestsOfWeek.
 */
export function subscribeRequests(
  plannerId: string,
  start: ISODate,
  onChange: (requests: FoodRequestWithId[]) => void,
  onError: (error: Error) => void,
): () => void {
  const { from, to } = requestQueryRange(start)
  const q = query(requestsCollection(plannerId), where('week', '>=', from), where('week', '<=', to))
  return onSnapshot(
    q,
    (snapshot) => onChange(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as FoodRequest) }))),
    onError,
  )
}

export async function addRequest(
  plannerId: string,
  uid: string,
  request: { foodId: string; week: ISODate; date?: ISODate; mealType?: MealType },
): Promise<void> {
  await addDoc(requestsCollection(plannerId), {
    foodId: request.foodId,
    week: request.week,
    ...(request.date ? { date: request.date } : {}),
    ...(request.mealType ? { mealType: request.mealType } : {}),
    requestedBy: uid,
    createdAt: serverTimestamp(),
  })
}

export async function removeRequest(plannerId: string, requestId: string): Promise<void> {
  await deleteDoc(doc(requestsCollection(plannerId), requestId))
}
