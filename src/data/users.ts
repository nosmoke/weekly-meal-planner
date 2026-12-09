import type { User } from 'firebase/auth'
import { doc, getDoc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { getDb } from '../firebase/app'
import type { LayoutPreference, StylePreference } from '../theme/styles'
import type { ThemePreference } from '../theme/theme'
import { seedFoods } from './foods'
import { addPlannerToBatch } from './planners'
import type { NotificationPreferences, ReminderPreferences, UserProfile } from './types'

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
): Promise<string> {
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
  await seedFoods(planner.id, user.uid)
  return planner.id
}

/** יוצר לוח נוסף והופך אותו ללוח הפעיל. */
export async function createPlannerAndSelect(
  user: User,
  name: string,
  withSeedFoods: boolean,
): Promise<string> {
  const batch = writeBatch(getDb())
  const planner = addPlannerToBatch(batch, user, name)
  batch.update(userRef(user.uid), { defaultPlannerId: planner.id })
  await batch.commit()
  if (withSeedFoods) await seedFoods(planner.id, user.uid)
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

export async function saveBackgroundToProfile(uid: string, background: string): Promise<void> {
  await updateDoc(userRef(uid), { 'preferences.background': background })
}

export async function saveStyleToProfile(uid: string, style: StylePreference): Promise<void> {
  await updateDoc(userRef(uid), { 'preferences.style': style })
}

export async function saveLayoutToProfile(uid: string, layout: LayoutPreference): Promise<void> {
  await updateDoc(userRef(uid), { 'preferences.layout': layout })
}

export async function saveRemindersToProfile(
  uid: string,
  reminders: ReminderPreferences,
): Promise<void> {
  await updateDoc(userRef(uid), { 'preferences.reminders': reminders })
}

/** v2.0.0: התראות בטלפון ובמייל (DESIGN §5.9) */
export async function saveNotificationsToProfile(
  uid: string,
  notifications: NotificationPreferences,
): Promise<void> {
  await updateDoc(userRef(uid), { 'preferences.notifications': notifications })
}

export async function saveDisplayName(uid: string, displayName: string): Promise<void> {
  await updateDoc(userRef(uid), { displayName: displayName.trim() })
}
