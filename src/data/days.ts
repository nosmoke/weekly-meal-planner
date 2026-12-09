import {
  collection,
  deleteField,
  doc,
  getDocs,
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

/**
 * מסמן יום כ"מעט זמן" או מבטל (DESIGN §5.5, v1.7.0). meals ריק במיזוג לא נוגע
 * בארוחות, ורק מבטיח שיש מפה כשהיום עוד לא קיים.
 */
export async function setDayQuick(
  plannerId: string,
  uid: string,
  date: ISODate,
  quick: boolean,
): Promise<void> {
  await setDoc(
    doc(daysCollection(plannerId), date),
    {
      date,
      meals: {},
      quick: quick ? true : deleteField(),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    },
    { merge: true },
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

/** טוען פעם אחת את הימים בטווח (למשל היסטוריה להמלצות). */
export async function loadDays(plannerId: string, from: ISODate, to: ISODate): Promise<Day[]> {
  const q = query(daysCollection(plannerId), where('date', '>=', from), where('date', '<=', to))
  const snapshot = await getDocs(q)
  return snapshot.docs.map((d) => d.data() as Day)
}

/**
 * שומר כמה ארוחות בפעולה אחת (המלצה ליום או לשבוע). כל יום נכתב פעם אחת, ונוגע
 * רק בארוחות שנשמרות, כמו saveMeal.
 */
export async function saveMeals(
  plannerId: string,
  uid: string,
  meals: { date: ISODate; mealType: MealType; entry: MealEntry }[],
): Promise<void> {
  const byDate = new Map<ISODate, Partial<Record<MealType, MealEntry>>>()
  for (const { date, mealType, entry } of meals) {
    byDate.set(date, { ...byDate.get(date), [mealType]: entry })
  }
  const batch = writeBatch(getDb())
  for (const [date, dayMeals] of byDate) {
    batch.set(
      doc(daysCollection(plannerId), date),
      { date, meals: dayMeals, updatedAt: serverTimestamp(), updatedBy: uid },
      {
        mergeFields: [
          'date',
          ...Object.keys(dayMeals).map((m) => `meals.${m}`),
          'updatedAt',
          'updatedBy',
        ],
      },
    )
  }
  await batch.commit()
}

/** מוחק ימים שלמים (ניקוי יום או שבוע). השחזור נעשה עם copyDays. */
export async function clearDays(plannerId: string, dates: ISODate[]): Promise<void> {
  const batch = writeBatch(getDb())
  for (const date of dates) batch.delete(doc(daysCollection(plannerId), date))
  await batch.commit()
}
