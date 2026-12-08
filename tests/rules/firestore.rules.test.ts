import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import {
  alice,
  allow,
  as,
  bob,
  carol,
  createEnv,
  mallory,
  newPlanner,
  seedPlanner,
  settings,
} from './setup'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await createEnv()
})

afterAll(async () => {
  await env.cleanup()
})

beforeEach(async () => {
  await env.clearFirestore()
  await allow(env, alice, bob, carol)
})

describe('allowedUsers', () => {
  it('lets a user read only their own entry', async () => {
    await assertSucceeds(getDoc(doc(as(env, alice), 'allowedUsers', alice.email)))
    await assertFails(getDoc(doc(as(env, alice), 'allowedUsers', bob.email)))
  })

  it('lets a user who is not allowed find out', async () => {
    await assertSucceeds(getDoc(doc(as(env, mallory), 'allowedUsers', mallory.email)))
  })

  it('matches the email case-insensitively', async () => {
    const upper = { uid: 'alice', email: 'Alice@Example.com' }
    await assertSucceeds(getDoc(doc(as(env, upper), 'allowedUsers', alice.email)))
  })

  it('cannot be listed or written from the app', async () => {
    await assertFails(getDocs(collection(as(env, alice), 'allowedUsers')))
    await assertFails(setDoc(doc(as(env, mallory), 'allowedUsers', mallory.email), {}))
    await assertFails(deleteDoc(doc(as(env, alice), 'allowedUsers', alice.email)))
  })

  it('blocks unverified emails', async () => {
    await assertFails(getDoc(doc(as(env, alice, false), 'allowedUsers', alice.email)))
  })

  it('blocks signed-out visitors', async () => {
    const anon = env.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(anon, 'allowedUsers', alice.email)))
  })
})

describe('users/{uid}', () => {
  const profile = (user: typeof alice) => ({
    displayName: 'Alice',
    email: user.email,
    defaultPlannerId: 'p1',
    preferences: { theme: 'system' },
    createdAt: serverTimestamp(),
  })

  it('lets an allowed user create and read their own profile', async () => {
    const db = as(env, alice)
    await assertSucceeds(setDoc(doc(db, 'users', alice.uid), profile(alice)))
    await assertSucceeds(getDoc(doc(db, 'users', alice.uid)))
  })

  it('blocks users who are not on the allowlist', async () => {
    await assertFails(setDoc(doc(as(env, mallory), 'users', mallory.uid), profile(mallory)))
  })

  it("blocks reading or writing someone else's profile", async () => {
    await setDoc(doc(as(env, alice), 'users', alice.uid), profile(alice))
    await assertFails(getDoc(doc(as(env, bob), 'users', alice.uid)))
    await assertFails(setDoc(doc(as(env, bob), 'users', alice.uid), profile(bob)))
  })

  it('validates fields', async () => {
    const db = as(env, alice)
    await assertFails(
      setDoc(doc(db, 'users', alice.uid), { ...profile(alice), preferences: { theme: 'pink' } }),
    )
    await assertFails(setDoc(doc(db, 'users', alice.uid), { ...profile(alice), isAdmin: true }))
    await assertFails(
      setDoc(doc(db, 'users', alice.uid), { ...profile(alice), email: 'someone@else.com' }),
    )
  })

  it('lets the user change the theme but not createdAt', async () => {
    const db = as(env, alice)
    await setDoc(doc(db, 'users', alice.uid), profile(alice))
    await assertSucceeds(updateDoc(doc(db, 'users', alice.uid), { 'preferences.theme': 'dark' }))
    await assertFails(updateDoc(doc(db, 'users', alice.uid), { createdAt: serverTimestamp() }))
  })
})

describe('planners: create', () => {
  it('lets an allowed user create a planner they own', async () => {
    await assertSucceeds(addDoc(collection(as(env, alice), 'planners'), newPlanner(alice)))
  })

  it('blocks users who are not on the allowlist', async () => {
    await assertFails(addDoc(collection(as(env, mallory), 'planners'), newPlanner(mallory)))
  })

  it('blocks creating a planner for someone else', async () => {
    await assertFails(addDoc(collection(as(env, alice), 'planners'), newPlanner(bob)))
  })

  it('blocks adding other members at creation', async () => {
    const data = {
      ...newPlanner(alice),
      members: { [alice.uid]: 'owner', [bob.uid]: 'editor' },
      memberIds: [alice.uid, bob.uid],
    }
    await assertFails(addDoc(collection(as(env, alice), 'planners'), data))
  })

  it('validates name and settings', async () => {
    const db = as(env, alice)
    await assertFails(addDoc(collection(db, 'planners'), { ...newPlanner(alice), name: '' }))
    await assertFails(
      addDoc(collection(db, 'planners'), { ...newPlanner(alice), name: 'x'.repeat(61) }),
    )
    await assertFails(
      addDoc(collection(db, 'planners'), {
        ...newPlanner(alice),
        settings: { ...settings, weekStartDay: 7 },
      }),
    )
    await assertFails(
      addDoc(collection(db, 'planners'), {
        ...newPlanner(alice),
        settings: { ...settings, defaultDiners: 0 },
      }),
    )
    await assertFails(addDoc(collection(db, 'planners'), { ...newPlanner(alice), extra: true }))
  })
})

describe('planners: read', () => {
  beforeEach(async () => {
    await seedPlanner(env, 'p1', { alice: 'owner', bob: 'editor', carol: 'viewer' })
    await seedPlanner(env, 'p2', { bob: 'owner' })
  })

  it('lets every member read the planner', async () => {
    for (const user of [alice, bob, carol]) {
      await assertSucceeds(getDoc(doc(as(env, user), 'planners', 'p1')))
    }
  })

  it('blocks non-members', async () => {
    await assertFails(getDoc(doc(as(env, alice), 'planners', 'p2')))
  })

  it('blocks members who were removed from the allowlist', async () => {
    await assertFails(
      getDoc(doc(as(env, { uid: 'carol', email: 'other@example.com' }), 'planners', 'p1')),
    )
  })

  it('allows listing only my planners', async () => {
    const db = as(env, alice)
    await assertSucceeds(
      getDocs(query(collection(db, 'planners'), where('memberIds', 'array-contains', alice.uid))),
    )
    await assertFails(getDocs(collection(db, 'planners')))
    await assertFails(
      getDocs(query(collection(db, 'planners'), where('memberIds', 'array-contains', bob.uid))),
    )
  })
})

describe('planners: update and delete', () => {
  beforeEach(async () => {
    await seedPlanner(env, 'p1', { alice: 'owner', bob: 'editor', carol: 'viewer' })
  })

  const rename = (name: string) => ({ name, updatedAt: serverTimestamp() })

  it('lets the owner and editors change the name and settings', async () => {
    await assertSucceeds(updateDoc(doc(as(env, alice), 'planners', 'p1'), rename('א')))
    await assertSucceeds(
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
        settings: { ...settings, weekStartDay: 6, defaultDiners: 4 },
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('blocks viewers from changing anything', async () => {
    await assertFails(updateDoc(doc(as(env, carol), 'planners', 'p1'), rename('ג')))
  })

  it('blocks changing members, owner or createdAt', async () => {
    const db = as(env, alice)
    await assertFails(
      updateDoc(doc(db, 'planners', 'p1'), {
        'members.carol': 'editor',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(doc(db, 'planners', 'p1'), { ownerId: bob.uid, updatedAt: serverTimestamp() }),
    )
    await assertFails(
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
        'members.bob': 'owner',
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('requires a server timestamp on updates', async () => {
    await assertFails(updateDoc(doc(as(env, alice), 'planners', 'p1'), { name: 'א' }))
  })

  it('lets only the owner delete the planner', async () => {
    await assertFails(deleteDoc(doc(as(env, bob), 'planners', 'p1')))
    await assertFails(deleteDoc(doc(as(env, carol), 'planners', 'p1')))
    await assertSucceeds(deleteDoc(doc(as(env, alice), 'planners', 'p1')))
  })
})

describe('planner subcollections', () => {
  beforeEach(async () => {
    await seedPlanner(env, 'p1', { alice: 'owner', bob: 'editor', carol: 'viewer' })
  })

  const food = (uid: string) => ({
    name: 'חזה עוף',
    categories: ['protein'],
    mealTypes: ['dinner'],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  })

  const day = (uid: string) => ({
    date: '2026-12-08',
    meals: {},
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  })

  it('lets editors write and every member read', async () => {
    await assertSucceeds(setDoc(doc(as(env, bob), 'planners/p1/foods/f1'), food(bob.uid)))
    await assertSucceeds(setDoc(doc(as(env, bob), 'planners/p1/days/2026-12-08'), day(bob.uid)))
    await assertSucceeds(getDoc(doc(as(env, carol), 'planners/p1/foods/f1')))
    await assertSucceeds(getDoc(doc(as(env, carol), 'planners/p1/days/2026-12-08')))
  })

  it('blocks viewers and outsiders from writing', async () => {
    await assertFails(setDoc(doc(as(env, carol), 'planners/p1/foods/f1'), food(carol.uid)))
    await assertFails(setDoc(doc(as(env, mallory), 'planners/p1/foods/f1'), food(mallory.uid)))
    await assertFails(getDoc(doc(as(env, mallory), 'planners/p1/foods/f1')))
  })

  it('validates food fields', async () => {
    const db = as(env, bob)
    const ref = doc(db, 'planners/p1/foods/f2')
    await assertFails(setDoc(ref, { ...food(bob.uid), categories: ['candy'] }))
    await assertFails(setDoc(ref, { ...food(bob.uid), categories: [] }))
    await assertFails(setDoc(ref, { ...food(bob.uid), mealTypes: ['brunch'] }))
    await assertFails(setDoc(ref, { ...food(bob.uid), kosherType: 'kosher' }))
    await assertFails(setDoc(ref, { ...food(bob.uid), name: 'x'.repeat(101) }))
    await assertFails(setDoc(ref, { ...food(bob.uid), price: 3 }))
    await assertSucceeds(
      setDoc(ref, { ...food(bob.uid), kosherType: 'meat', favorite: true, archived: false }),
    )
  })

  it('keeps createdAt fixed on update', async () => {
    const ref = doc(as(env, bob), 'planners/p1/foods/f3')
    await setDoc(ref, food(bob.uid))
    await assertSucceeds(
      updateDoc(ref, { favorite: true, updatedAt: serverTimestamp(), updatedBy: bob.uid }),
    )
    await assertFails(
      updateDoc(ref, {
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy: bob.uid,
      }),
    )
    await assertFails(updateDoc(ref, { favorite: false }))
  })

  it('requires updatedBy to be the writer', async () => {
    await assertFails(setDoc(doc(as(env, bob), 'planners/p1/foods/f1'), food(alice.uid)))
  })

  it('validates meals', async () => {
    const ref = doc(as(env, bob), 'planners/p1/days/2026-12-08')
    const meal = { items: [{ name: 'אורז', categories: ['carb'] }], diners: 2, source: 'manual' }
    await assertSucceeds(setDoc(ref, { ...day(bob.uid), meals: { lunch: meal } }))
    await assertSucceeds(
      setDoc(ref, { ...day(bob.uid), meals: { dinner: { ...meal, note: 'אצל סבתא' } } }),
    )
    await assertFails(setDoc(ref, { ...day(bob.uid), meals: { brunch: meal } }))
    await assertFails(setDoc(ref, { ...day(bob.uid), meals: { lunch: { ...meal, diners: 0 } } }))
    await assertFails(
      setDoc(ref, { ...day(bob.uid), meals: { lunch: { ...meal, note: 'x'.repeat(201) } } }),
    )
    await assertFails(setDoc(ref, { ...day(bob.uid), meals: { lunch: { ...meal, extra: 1 } } }))
    await assertFails(setDoc(ref, { ...day(bob.uid), extra: 1 }))
  })

  it('requires the day id to match its date', async () => {
    await assertFails(setDoc(doc(as(env, bob), 'planners/p1/days/2026-12-09'), day(bob.uid)))
    await assertFails(
      setDoc(doc(as(env, bob), 'planners/p1/days/not-a-date'), {
        ...day(bob.uid),
        date: 'not-a-date',
      }),
    )
  })
})

describe('default deny', () => {
  it('blocks unknown collections', async () => {
    await assertFails(setDoc(doc(as(env, alice), 'anything', 'x'), { a: 1 }))
    await assertFails(getDoc(doc(as(env, alice), 'invites', 'x')))
  })
})
