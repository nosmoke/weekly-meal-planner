import {
  FieldPath,
  collection,
  deleteField,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { getDb } from '../firebase/app'
import { leftMemberName, newGuestCookId } from '../cooks/cooks'
import type { Food, PlannerWithId } from './types'

/** v2.5.0: מבשלים בלי חשבון (DESIGN §5.8). הם נשמרים ב-settings.guestCooks של הלוח. */

function plannerRef(plannerId: string) {
  return doc(getDb(), 'planners', plannerId)
}

const guestPath = (id: string) => new FieldPath('settings', 'guestCooks', id)

export async function addGuestCook(plannerId: string, name: string): Promise<string> {
  const id = newGuestCookId()
  await updateDoc(plannerRef(plannerId), guestPath(id), { name }, 'updatedAt', serverTimestamp())
  return id
}

export async function renameGuestCook(plannerId: string, id: string, name: string) {
  await updateDoc(
    plannerRef(plannerId),
    new FieldPath('settings', 'guestCooks', id, 'name'),
    name,
    'updatedAt',
    serverTimestamp(),
  )
}

/** מסמנים שהמבשל כבר לא קיים. מאכלים וארוחות שסומן בהם מציגים "?" */
export async function deleteGuestCook(plannerId: string, id: string) {
  await updateDoc(
    plannerRef(plannerId),
    guestPath(id),
    deleteField(),
    'updatedAt',
    serverTimestamp(),
  )
}

/**
 * מחבר מבשל בלי חשבון לחבר בלוח. המזהה של המבשל נשאר, ולכן הסימונים שלו נשארים.
 * מה שכבר סומן על החשבון עצמו (במאכלים ובטבלת המבשלים) עובר למבשל. השם של המבשל
 * הופך לשם של החשבון.
 */
export async function linkGuestCook(
  planner: PlannerWithId,
  guestId: string,
  uid: string,
  editorUid: string,
) {
  const db = getDb()
  const foods = await getDocs(
    query(collection(db, 'planners', planner.id, 'foods'), where('cooks', 'array-contains', uid)),
  )
  const swap = (id: string | undefined) => (id === uid ? guestId : id)
  const mealCooks = Object.fromEntries(
    Object.entries(planner.settings.mealCooks ?? {}).map(([day, meals]) => [
      day,
      Object.fromEntries(Object.entries(meals ?? {}).map(([m, c]) => [m, swap(c)])),
    ]),
  )
  const batch = writeBatch(db)
  batch.update(
    plannerRef(planner.id),
    // השם של החשבון נשמר גם במבשל, כדי שיישאר אם החבר יעזוב
    new FieldPath('settings', 'guestCooks', guestId),
    { name: leftMemberName(planner.memberInfo[uid]), uid },
    ...(planner.settings.mealCooks ? [new FieldPath('settings', 'mealCooks'), mealCooks] : []),
    'updatedAt',
    serverTimestamp(),
  )
  for (const food of foods.docs) {
    const cooks = (food.data() as Food).cooks ?? []
    batch.update(food.ref, {
      cooks: [...new Set(cooks.map((c) => swap(c) as string))],
      updatedAt: serverTimestamp(),
      updatedBy: editorUid,
    })
  }
  await batch.commit()
}
