import type { User } from 'firebase/auth'
import { doc, getDoc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { getDb } from '../firebase/app'
import type { ThemePreference } from '../theme/theme'
import { addPlannerToBatch } from './planners'
import type { UserProfile } from './types'

function userRef(uid: string) {
  return doc(getDb(), 'users', uid)
}

export async function profileExists(uid: string): Promise<boolean> {
  return (await getDoc(userRef(uid))).exists()
}

export function subscribeProfile(
  uid: string,
  onChange: (profile: UserProfile | undefined) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    userRef(uid),
    (snapshot) => onChange(snapshot.exists() ? (snapshot.data() as UserProfile) : undefined),
    onError,
  )
}

/** כניסה ראשונה: יוצר לוח ראשון ופרופיל שמצביע עליו, בפעולה אחת. */
export async function createProfileWithFirstPlanner(
  user: User,
  plannerName: string,
  theme: ThemePreference,
): Promise<void> {
  const batch = writeBatch(getDb())
  const planner = addPlannerToBatch(batch, user, plannerName)
  batch.set(userRef(user.uid), {
    displayName: user.displayName ?? '',
    email: user.email ?? '',
    ...(user.photoURL ? { photoURL: user.photoURL } : {}),
    defaultPlannerId: planner.id,
    preferences: { theme },
    createdAt: serverTimestamp(),
  })
  await batch.commit()
}

/** יוצר לוח נוסף והופך אותו ללוח הפעיל. */
export async function createPlannerAndSelect(user: User, name: string): Promise<string> {
  const batch = writeBatch(getDb())
  const planner = addPlannerToBatch(batch, user, name)
  batch.update(userRef(user.uid), { defaultPlannerId: planner.id })
  await batch.commit()
  return planner.id
}

export async function selectPlanner(uid: string, plannerId: string): Promise<void> {
  await updateDoc(userRef(uid), { defaultPlannerId: plannerId })
}

export async function saveThemePreferenceToProfile(
  uid: string,
  theme: ThemePreference,
): Promise<void> {
  await updateDoc(userRef(uid), { 'preferences.theme': theme })
}
