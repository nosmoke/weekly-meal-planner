import {
  collection,
  deleteField,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { getDb } from '../firebase/app'
import type { ISODate } from '../week/dates'
import type { Day, MealEntry, MealType } from './types'

function daysCollection(plannerId: string) {
  return collection(getDb(), 'planners', plannerId, 'days')
}

/** מאזין לימים בטווח תאריכים (כולל), ממופים לפי תאריך. */
export function subscribeDays(
  plannerId: string,
  from: ISODate,
  to: ISODate,
  onChange: (days: Record<ISODate, Day>) => void,
  onError: (error: Error) => void,
): () => void {
  const q = query(daysCollection(plannerId), where('date', '>=', from), where('date', '<=', to))
  return onSnapshot(
    q,
    (snapshot) => {
      const days: Record<ISODate, Day> = {}
      for (const d of snapshot.docs) days[d.id] = d.data() as Day
      onChange(days)
    },
    onError,
  )
}

/** שומר ארוחה אחת ביום (או מוחק אותה כש-entry הוא null), בלי לגעת בשאר הארוחות. */
export async function saveMeal(
  plannerId: string,
  uid: string,
  date: ISODate,
  mealType: MealType,
  entry: MealEntry | null,
): Promise<void> {
  await setDoc(
    doc(daysCollection(plannerId), date),
    {
      date,
      meals: { [mealType]: entry ?? deleteField() },
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    },
    { mergeFields: ['date', `meals.${mealType}`, 'updatedAt', 'updatedBy'] },
  )
}

/** מעתיק ימים: כל יום יעד מקבל בדיוק את הארוחות של יום המקור. */
export async function copyDays(
  plannerId: string,
  uid: string,
  copies: { meals: Day['meals']; to: ISODate }[],
): Promise<void> {
  const batch = writeBatch(getDb())
  for (const { meals, to } of copies) {
    batch.set(doc(daysCollection(plannerId), to), {
      date: to,
      meals,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    })
  }
  await batch.commit()
}
