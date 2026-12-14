import { readFileSync } from 'node:fs'
import {
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { doc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore'

export const PROJECT_ID = 'demo-weekly-meal-planner'

export type TestUser = { uid: string; email: string }

export const alice: TestUser = { uid: 'alice', email: 'alice@example.com' }
export const bob: TestUser = { uid: 'bob', email: 'bob@example.com' }
export const carol: TestUser = { uid: 'carol', email: 'carol@example.com' }
/** v2.13.0: מבקש */
export const dave: TestUser = { uid: 'dave', email: 'dave@example.com' }
/** מחובר עם Google, אבל לא ברשימת המורשים. */
export const mallory: TestUser = { uid: 'mallory', email: 'mallory@example.com' }

export async function createEnv(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
}

export function as(env: RulesTestEnvironment, user: TestUser, emailVerified = true) {
  return env
    .authenticatedContext(user.uid, { email: user.email, email_verified: emailVerified })
    .firestore()
}

/** מאכלס נתונים בלי לעבור דרך הכללים. */
export async function seed(
  env: RulesTestEnvironment,
  fn: (db: ReturnType<RulesTestContext['firestore']>) => Promise<void>,
) {
  await env.withSecurityRulesDisabled(async (ctx) => fn(ctx.firestore()))
}

export async function allow(env: RulesTestEnvironment, ...users: TestUser[]) {
  await seed(env, async (db) => {
    for (const u of users) {
      await setDoc(doc(db, 'allowedUsers', u.email), { addedAt: Timestamp.now() })
    }
  })
}

export const settings = {
  weekStartDay: 0,
  snacksEnabled: false,
  defaultDiners: 2,
}

/** לוח חדש כפי שהאפליקציה יוצרת אותו. */
export function newPlanner(owner: TestUser, name = 'הבית שלנו') {
  return {
    name,
    ownerId: owner.uid,
    members: { [owner.uid]: 'owner' },
    memberIds: [owner.uid],
    memberInfo: { [owner.uid]: { displayName: owner.uid, email: owner.email } },
    settings,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }
}

/** לוח קיים עם חברים בתפקידים שונים (נכתב בלי כללים). */
export async function seedPlanner(
  env: RulesTestEnvironment,
  id: string,
  members: Record<string, 'owner' | 'editor' | 'requester' | 'viewer'>,
) {
  const ownerId = Object.keys(members).find((uid) => members[uid] === 'owner')!
  await seed(env, async (db) => {
    await setDoc(doc(db, 'planners', id), {
      name: 'לוח',
      ownerId,
      members,
      memberIds: Object.keys(members),
      memberInfo: Object.fromEntries(
        Object.keys(members).map((uid) => [uid, { displayName: uid, email: `${uid}@example.com` }]),
      ),
      settings,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })
  })
}
