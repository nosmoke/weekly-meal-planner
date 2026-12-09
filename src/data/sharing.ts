import type { User } from 'firebase/auth'
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  FieldPath,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { getDb } from '../firebase/app'
import type { ThemePreference } from '../theme/theme'
import { guestForLeavingMember } from '../cooks/cooks'
import type { Invite, PlannerWithId, Role } from './types'

/** שיתוף לוחות (DESIGN §6, "זרימת שיתוף"). */

export type InviteWithId = Invite & { id: string }

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return /^[^@/\s]+@[^@/\s]+\.[^@/\s]+$/.test(email) && email.length <= 254
}

/** קישור ההצטרפות שהבעלים שולח למוזמן. */
export function joinLink(plannerId: string): string {
  const { origin, pathname } = window.location
  return `${origin}${pathname}#/join/${plannerId}`
}

function plannerRef(plannerId: string) {
  return doc(getDb(), 'planners', plannerId)
}

function inviteRef(plannerId: string, email: string) {
  return doc(getDb(), 'planners', plannerId, 'invites', normalizeEmail(email))
}

/** הבעלים: מאזין להזמנות של הלוח. */
export function subscribeInvites(
  plannerId: string,
  onChange: (invites: InviteWithId[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    collection(getDb(), 'planners', plannerId, 'invites'),
    (snapshot) =>
      onChange(
        snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Invite) }))
          .sort((a, b) => a.email.localeCompare(b.email)),
      ),
    onError,
  )
}

/** יוצר הזמנה, או מחדש הזמנה קיימת לאותו מייל. */
export async function createInvite(
  planner: PlannerWithId,
  inviter: { uid: string; displayName: string },
  email: string,
  role: Invite['role'],
): Promise<void> {
  const key = normalizeEmail(email)
  await setDoc(inviteRef(planner.id, key), {
    plannerName: planner.name,
    email: key,
    role,
    invitedBy: inviter.uid,
    invitedByName: inviter.displayName.slice(0, 100),
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function cancelInvite(plannerId: string, email: string): Promise<void> {
  await deleteDoc(inviteRef(plannerId, email))
}

/** המוזמן: ההזמנה שלו ללוח, אם יש. */
export async function loadMyInvite(
  plannerId: string,
  email: string,
): Promise<InviteWithId | undefined> {
  const snapshot = await getDoc(inviteRef(plannerId, email))
  return snapshot.exists() ? { id: snapshot.id, ...(snapshot.data() as Invite) } : undefined
}

/**
 * הצטרפות: בפעולה אחת המשתמש מתווסף ללוח בתפקיד שבהזמנה, ההזמנה מסומנת כמאושרת,
 * והלוח הופך לפעיל. בכניסה הראשונה נוצר גם הפרופיל, בלי לוח ראשון משלו, ומי שעוד לא
 * ברשימת המורשים נכנס אליה.
 */
export async function acceptInvite(
  user: User,
  plannerId: string,
  invite: Invite,
  profile:
    | { exists: true; displayName: string }
    | { exists: false; theme: ThemePreference; addToAllowlist: boolean },
): Promise<void> {
  const db = getDb()
  const displayName = (profile.exists ? profile.displayName : (user.displayName ?? '')).slice(
    0,
    100,
  )
  const batch = writeBatch(db)
  batch.update(
    plannerRef(plannerId),
    new FieldPath('members', user.uid),
    invite.role,
    'memberIds',
    arrayUnion(user.uid),
    new FieldPath('memberInfo', user.uid),
    { displayName, email: user.email ?? '' },
    'updatedAt',
    serverTimestamp(),
  )
  batch.update(inviteRef(plannerId, invite.email), {
    status: 'accepted',
    updatedAt: serverTimestamp(),
  })
  if (!profile.exists && profile.addToAllowlist) {
    // הכללים מאשרים את זה רק עם הזמנה ממתינה ורק יחד עם ההצטרפות
    batch.set(doc(db, 'allowedUsers', normalizeEmail(user.email ?? '')), {
      invitedTo: plannerId,
      addedAt: serverTimestamp(),
    })
  }
  const userDoc = doc(db, 'users', user.uid)
  if (profile.exists) {
    batch.update(userDoc, { defaultPlannerId: plannerId })
  } else {
    batch.set(userDoc, {
      displayName,
      email: user.email ?? '',
      ...(user.photoURL ? { photoURL: user.photoURL } : {}),
      defaultPlannerId: plannerId,
      preferences: { theme: profile.theme },
      createdAt: serverTimestamp(),
    })
  }
  await batch.commit()
}

/** הבעלים: שינוי תפקיד של חבר. */
export async function changeMemberRole(
  plannerId: string,
  uid: string,
  role: Exclude<Role, 'owner'>,
): Promise<void> {
  await updateDoc(
    plannerRef(plannerId),
    new FieldPath('members', uid),
    role,
    'updatedAt',
    serverTimestamp(),
  )
}

/**
 * הבעלים מסיר חבר, או חבר שעוזב את הלוח בעצמו. v2.5.0: הוא נשאר מבשל בלי חשבון עם
 * אותו השם ובאותו מזהה, כדי שהסימונים שלו במאכלים ובארוחות יישארו (DESIGN §5.8).
 */
export async function removeMember(planner: PlannerWithId, uid: string): Promise<void> {
  const guest = guestForLeavingMember(planner, uid)
  await updateDoc(
    plannerRef(planner.id),
    new FieldPath('members', uid),
    deleteField(),
    'memberIds',
    arrayRemove(uid),
    new FieldPath('memberInfo', uid),
    deleteField(),
    ...(guest ? [new FieldPath('settings', 'guestCooks', guest.id), { name: guest.name }] : []),
    'updatedAt',
    serverTimestamp(),
  )
}

/** מעדכן את השם שלי בכל הלוחות שאני חבר בהם, כדי שאחרים יראו אותו. */
export async function updateMyMemberInfo(
  user: { uid: string; email: string },
  displayName: string,
  planners: PlannerWithId[],
): Promise<void> {
  await Promise.all(
    planners
      .filter((p) => p.memberInfo[user.uid]?.displayName !== displayName)
      .map((p) =>
        updateDoc(
          plannerRef(p.id),
          new FieldPath('memberInfo', user.uid),
          { displayName, email: user.email },
          'updatedAt',
          serverTimestamp(),
        ),
      ),
  )
}
