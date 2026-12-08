import type { User } from 'firebase/auth'
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type DocumentReference,
  type FieldValue,
  type WriteBatch,
} from 'firebase/firestore'
import { getDb } from '../firebase/app'
import { DEFAULT_SETTINGS, type Planner, type PlannerSettings, type PlannerWithId } from './types'

type NewPlanner = Omit<Planner, 'createdAt' | 'updatedAt'> & {
  createdAt: FieldValue
  updatedAt: FieldValue
}

export function newPlannerData(user: User, name: string): NewPlanner {
  return {
    name: name.trim(),
    ownerId: user.uid,
    members: { [user.uid]: 'owner' },
    memberIds: [user.uid],
    memberInfo: {
      [user.uid]: { displayName: user.displayName ?? '', email: user.email ?? '' },
    },
    settings: DEFAULT_SETTINGS,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }
}

/** מוסיף ל-batch יצירה של לוח חדש, ומחזיר את ההפניה אליו. */
export function addPlannerToBatch(batch: WriteBatch, user: User, name: string): DocumentReference {
  const ref = doc(collection(getDb(), 'planners'))
  batch.set(ref, newPlannerData(user, name))
  return ref
}

/** מאזין ללוחות שהמשתמש חבר בהם, ממוינים לפי שם. */
export function subscribeMyPlanners(
  uid: string,
  onChange: (planners: PlannerWithId[]) => void,
  onError: (error: Error) => void,
): () => void {
  const q = query(collection(getDb(), 'planners'), where('memberIds', 'array-contains', uid))
  return onSnapshot(
    q,
    (snapshot) => {
      const planners = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Planner) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'he'))
      onChange(planners)
    },
    onError,
  )
}

export async function updatePlanner(
  plannerId: string,
  changes: { name: string; settings: PlannerSettings },
): Promise<void> {
  await updateDoc(doc(getDb(), 'planners', plannerId), {
    name: changes.name.trim(),
    settings: changes.settings,
    updatedAt: serverTimestamp(),
  })
}

/** שומר את הגדרות הלוח בלבד (למשל תבניות הארוחה). */
export async function updatePlannerSettings(
  plannerId: string,
  settings: PlannerSettings,
): Promise<void> {
  await updateDoc(doc(getDb(), 'planners', plannerId), {
    settings,
    updatedAt: serverTimestamp(),
  })
}
