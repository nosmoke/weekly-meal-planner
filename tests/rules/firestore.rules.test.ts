import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  FieldPath,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import {
  alice,
  allow,
  as,
  bob,
  carol,
  createEnv,
  dave,
  mallory,
  newPlanner,
  seed,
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

/** לוח עם כל ההגדרות מלאות, לבדיקת מגבלת 1,000 הביטויים לבקשה */
function fullSettings() {
  const week = Object.fromEntries(
    ['0', '1', '2', '3', '4', '5', '6'].map((d) => [
      d,
      {
        breakfast: 'any',
        morningSnack: 'alice',
        lunch: 'alice',
        afternoonSnack: 'bob',
        dinner: 'bob',
      },
    ]),
  )
  return {
    snacksEnabled: true,
    shownMeals: ['breakfast', 'morningSnack', 'lunch', 'afternoonSnack', 'dinner'],
    mealCooks: week,
    guestCooks: { g_kid: { name: 'ילד' } },
    mealDiners: { breakfast: 2, morningSnack: 1, lunch: 2, afternoonSnack: 1, dinner: 3 },
    // v2.24.0: ורשימת סועדים
    diners: Array.from({ length: 30 }, (_, i) => ({
      id: `d_${i}`,
      name: `סועד ${i}`,
      meals: ['breakfast', 'lunch', 'dinner'],
    })),
    quickDays: [1, 3],
    quickMaxMinutes: 30,
    // v2.22.0: וזמן לכל ארוחה
    normalMaxMinutes: 60,
    mealTimes: Object.fromEntries(
      ['0', '1', '2', '3', '4', '5', '6'].flatMap((d) =>
        ['breakfast', 'morningSnack', 'lunch', 'afternoonSnack', 'dinner'].map((m) => [
          `${d}-${m}`,
          'little',
        ]),
      ),
    ),
    // v2.23.0: ומגבלות משותפות
    weekLimits: { l_egg: { name: 'ביצה', max: 3, foods: ['f1', 'f2'] } },
    // v2.20.0: גם תבנית לכל ארוחה
    mealTemplates: {
      breakfast: [{ categories: ['protein'] }],
      morningSnack: [{ categories: ['fruit'] }],
      lunch: [{ categories: ['protein'], protein: 'meat' }],
      afternoonSnack: [{ categories: ['fruit'] }],
      dinner: [{ categories: ['carb'], carb: 'small' }],
    },
    noOvenMeals: ['breakfast', 'morningSnack', 'lunch', 'afternoonSnack', 'dinner'],
    // v2.25.0: וכל הארוחות בשבוע בלי תנור
    noOvenSlots: ['0', '1', '2', '3', '4', '5', '6'].flatMap((d) =>
      ['breakfast', 'morningSnack', 'lunch', 'afternoonSnack', 'dinner'].map((m) => `${d}-${m}`),
    ),
    kosherSeparation: false,
  }
}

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

  it('accepts "by style" and keeps the old "by device" value valid (v2.1.0)', async () => {
    const db = as(env, alice)
    const ref = doc(db, 'users', alice.uid)
    // פרופיל ישן עם 'system' עדיין מתעדכן
    await setDoc(ref, profile(alice))
    await assertSucceeds(updateDoc(ref, { 'preferences.style': 'night' }))
    await assertSucceeds(updateDoc(ref, { 'preferences.theme': 'style' }))
    await assertFails(updateDoc(ref, { 'preferences.theme': 'device' }))
  })

  it('lets the user choose one of the styles, and nothing else', async () => {
    const db = as(env, alice)
    const ref = doc(db, 'users', alice.uid)
    await setDoc(ref, profile(alice))
    await assertSucceeds(updateDoc(ref, { 'preferences.style': 'pastel' }))
    await assertFails(updateDoc(ref, { 'preferences.style': 'retro' }))
    await assertFails(updateDoc(ref, { 'preferences.style': 3 }))
    // v1.5.0: הפריסה
    await assertSucceeds(updateDoc(ref, { 'preferences.layout': 'standard' }))
    await assertSucceeds(updateDoc(ref, { 'preferences.layout': 'style' }))
    await assertFails(updateDoc(ref, { 'preferences.layout': 'grid' }))
    await assertFails(updateDoc(ref, { 'preferences.layout': true }))
  })

  it('validates the calendar reminder preferences (v1.8.0)', async () => {
    const db = as(env, alice)
    const ref = doc(db, 'users', alice.uid)
    await setDoc(ref, profile(alice))
    const save = (reminders: unknown) => updateDoc(ref, { 'preferences.reminders': reminders })
    await assertSucceeds(save({ leadMinutes: 10, eveningTime: '21:00' }))
    await assertSucceeds(save({ leadMinutes: 0, eveningTime: '07:30' }))
    await assertFails(save({ leadMinutes: 121, eveningTime: '21:00' }))
    await assertFails(save({ leadMinutes: 1.5, eveningTime: '21:00' }))
    await assertFails(save({ leadMinutes: 10, eveningTime: '25:00' }))
    await assertFails(save({ leadMinutes: 10 }))
    await assertFails(save({ leadMinutes: 10, eveningTime: '21:00', extra: 1 }))
    // v2.3.0: זמן הכנה כשלא צוין
    await assertSucceeds(save({ leadMinutes: 10, eveningTime: '21:00', defaultPrepMinutes: 30 }))
    await assertSucceeds(save({ leadMinutes: 10, eveningTime: '21:00', defaultPrepMinutes: 0 }))
    await assertFails(save({ leadMinutes: 10, eveningTime: '21:00', defaultPrepMinutes: 241 }))
    await assertFails(save({ leadMinutes: 10, eveningTime: '21:00', defaultPrepMinutes: 2.5 }))
    await assertFails(save({ leadMinutes: 10, eveningTime: '21:00', defaultPrepMinutes: '30' }))
  })

  it('validates the phone and email notification preferences (v2.0.0)', async () => {
    const db = as(env, alice)
    const ref = doc(db, 'users', alice.uid)
    await setDoc(ref, profile(alice))
    const save = (n: unknown) => updateDoc(ref, { 'preferences.notifications': n })
    await assertSucceeds(save({ push: true, email: false, timeZone: 'Asia/Jerusalem' }))
    await assertSucceeds(
      save({
        push: false,
        email: true,
        weekPlan: true,
        timeZone: 'America/Argentina/Buenos_Aires',
      }),
    )
    await assertSucceeds(save({ push: false, email: true, timeZone: 'UTC' }))
    await assertFails(save({ push: 'yes', email: false, timeZone: 'UTC' }))
    await assertFails(save({ push: true, email: false }))
    await assertFails(save({ push: true, email: false, timeZone: '<script>' }))
    await assertFails(save({ push: true, email: false, timeZone: 'UTC', sms: true }))
  })

  it('keeps push tokens private to their user, and the notification log to the server (v2.0.0)', async () => {
    const token = 'fcm:abc-123_XYZ'
    const ref = (user: typeof alice) => doc(as(env, user), 'users', alice.uid, 'pushTokens', token)
    const data = { token, userAgent: 'iPhone', updatedAt: serverTimestamp() }
    await assertSucceeds(setDoc(ref(alice), data))
    await assertSucceeds(getDoc(ref(alice)))
    await assertSucceeds(getDocs(collection(as(env, alice), 'users', alice.uid, 'pushTokens')))
    await assertFails(getDoc(ref(bob)))
    await assertFails(setDoc(ref(bob), data))
    await assertFails(setDoc(ref(alice), { ...data, token: 'other' }))
    await assertFails(setDoc(ref(alice), { ...data, extra: 1 }))
    await assertFails(deleteDoc(ref(bob)))
    await assertSucceeds(deleteDoc(ref(alice)))
    const log = doc(as(env, alice), 'notificationLog', 'x')
    await assertFails(getDoc(log))
    await assertFails(setDoc(log, { at: serverTimestamp() }))
    // v2.17.0: גם קודי הכניסה במייל, אפילו של המייל של המשתמש עצמו
    const code = doc(as(env, alice), 'signinCodes', alice.email)
    await assertFails(getDoc(code))
    await assertFails(setDoc(code, { codeHash: 'x' }))
  })

  it('lets the user choose a background id or none, and nothing else', async () => {
    const db = as(env, alice)
    await setDoc(doc(db, 'users', alice.uid), profile(alice))
    const ref = doc(db, 'users', alice.uid)
    await assertSucceeds(updateDoc(ref, { 'preferences.background': 'vegetables' }))
    await assertSucceeds(updateDoc(ref, { 'preferences.background': 'none' }))
    await assertFails(updateDoc(ref, { 'preferences.background': 'url(https://evil)' }))
    await assertFails(updateDoc(ref, { 'preferences.background': 'x'.repeat(33) }))
    await assertFails(updateDoc(ref, { 'preferences.background': 3 }))
    await assertFails(updateDoc(ref, { 'preferences.font': 'big' }))
  })
})

describe('signins (v1.6.0)', () => {
  const makeAdmin = (user: { uid: string }) =>
    seed(env, async (db) => {
      await setDoc(doc(db, 'admins', user.uid), {})
    })
  const first = (user: { email: string }) => ({
    email: user.email,
    count: 1,
    firstAt: serverTimestamp(),
    lastAt: serverTimestamp(),
  })
  const next = (user: { email: string }) => ({
    email: user.email,
    count: increment(1),
    lastAt: serverTimestamp(),
  })

  it('lets each user count only their own sign-ins, one at a time', async () => {
    const db = as(env, alice)
    await assertSucceeds(setDoc(doc(db, 'signins', alice.uid), first(alice)))
    await assertSucceeds(updateDoc(doc(db, 'signins', alice.uid), next(alice)))
    await assertSucceeds(updateDoc(doc(db, 'signins', alice.uid), next(alice)))
    // לא יותר מאחד בכל פעם, ולא מספר אחר
    await assertFails(updateDoc(doc(db, 'signins', alice.uid), { count: increment(2) }))
    await assertFails(updateDoc(doc(db, 'signins', alice.uid), { count: 100 }))
    // לא אימייל של מישהו אחר, ולא זמן מזויף
    await assertFails(
      updateDoc(doc(db, 'signins', alice.uid), { ...next(alice), email: bob.email }),
    )
    await assertFails(
      updateDoc(doc(db, 'signins', alice.uid), { ...next(alice), lastAt: Timestamp.now() }),
    )
    await assertFails(
      updateDoc(doc(db, 'signins', alice.uid), { ...next(alice), firstAt: serverTimestamp() }),
    )
    await assertFails(updateDoc(doc(db, 'signins', alice.uid), { ...next(alice), extra: 1 }))
    // לא המונה של משתמש אחר, ולא מונה שמתחיל ביותר מאחד
    await assertFails(setDoc(doc(db, 'signins', bob.uid), first(alice)))
    await assertFails(setDoc(doc(as(env, bob), 'signins', bob.uid), { ...first(bob), count: 5 }))
    await assertFails(deleteDoc(doc(db, 'signins', alice.uid)))
    // מי שלא ברשימת המורשים לא נספר
    await assertFails(setDoc(doc(as(env, mallory), 'signins', mallory.uid), first(mallory)))
  })

  it('lets only an admin read the sign-ins', async () => {
    await assertSucceeds(setDoc(doc(as(env, alice), 'signins', alice.uid), first(alice)))
    await assertSucceeds(setDoc(doc(as(env, bob), 'signins', bob.uid), first(bob)))
    // משתמש רגיל לא קורא, גם לא את המונה של עצמו
    await assertFails(getDoc(doc(as(env, alice), 'signins', alice.uid)))
    await assertFails(getDocs(collection(as(env, alice), 'signins')))

    await makeAdmin(carol)
    const admin = as(env, carol)
    await assertSucceeds(getDocs(query(collection(admin, 'signins'), orderBy('lastAt', 'desc'))))
    await assertSucceeds(getDoc(doc(admin, 'signins', alice.uid)))
  })

  it('lets a user check only whether they are an admin, and nobody can become one', async () => {
    await makeAdmin(carol)
    await assertSucceeds(getDoc(doc(as(env, carol), 'admins', carol.uid)))
    await assertSucceeds(getDoc(doc(as(env, alice), 'admins', alice.uid)))
    await assertFails(getDoc(doc(as(env, alice), 'admins', carol.uid)))
    await assertFails(getDocs(collection(as(env, alice), 'admins')))
    await assertFails(setDoc(doc(as(env, alice), 'admins', alice.uid), {}))
    await assertFails(setDoc(doc(as(env, carol), 'admins', alice.uid), {}))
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

  it('validates diners per meal', async () => {
    const db = as(env, alice)
    const withDiners = (mealDiners: unknown) =>
      addDoc(collection(db, 'planners'), {
        ...newPlanner(alice),
        settings: { ...settings, mealDiners },
      })
    await assertSucceeds(withDiners({ lunch: 2, dinner: 3 }))
    await assertSucceeds(withDiners({}))
    await assertFails(withDiners({ brunch: 2 }))
    await assertFails(withDiners({ lunch: 0 }))
    await assertFails(withDiners({ dinner: 31 }))
    await assertFails(withDiners({ dinner: '3' }))
    await assertFails(withDiners([2, 3]))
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

  it('validates the quick days settings (v1.7.0)', async () => {
    const save = (extra: object) =>
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
        settings: { ...settings, ...extra },
        updatedAt: serverTimestamp(),
      })
    await assertSucceeds(save({ quickDays: [0, 3], quickMaxMinutes: 25 }))
    await assertFails(save({ quickDays: [7] }))
    await assertFails(save({ quickDays: 'sunday' }))
    await assertFails(save({ quickMaxMinutes: 1 }))
    await assertFails(save({ quickMaxMinutes: 1000 }))
  })

  it('keeps accepting the old meat and dairy setting, but does not need it (v2.4.0)', async () => {
    const save = (extra: object) =>
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
        settings: { ...settings, ...extra },
        updatedAt: serverTimestamp(),
      })
    await assertSucceeds(save({}))
    await assertSucceeds(save({ kosherSeparation: true }))
    await assertFails(save({ kosherSeparation: 'yes' }))
  })

  it('validates the cook of each weekday (v1.10.0)', async () => {
    const save = (extra: object) =>
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
        settings: { ...settings, ...extra },
        updatedAt: serverTimestamp(),
      })
    await assertSucceeds(save({ dayCooks: { '0': 'alice', '3': 'bob' } }))
    await assertFails(save({ dayCooks: { '7': 'alice' } }))
    await assertFails(save({ dayCooks: { '1': '' } }))
    await assertFails(save({ dayCooks: { '1': 5 } }))
    await assertFails(save({ dayCooks: ['alice'] }))
  })

  it('validates the default cook of each meal (v1.10.1)', async () => {
    const save = (extra: object) =>
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
        settings: { ...settings, ...extra },
        updatedAt: serverTimestamp(),
      })
    await assertSucceeds(save({ mealCooks: { '0': { lunch: 'alice', dinner: 'bob' }, '3': {} } }))
    await assertFails(save({ mealCooks: { '7': { lunch: 'alice' } } }))
    await assertFails(save({ mealCooks: { '1': { brunch: 'alice' } } }))
    await assertFails(save({ mealCooks: { '1': { lunch: '' } } }))
    await assertFails(save({ mealCooks: { '1': 'alice' } }))
    await assertFails(save({ mealCooks: { '1': { lunch: 'x'.repeat(129) } } }))
  })

  it('validates the meals shown on the board (v2.10.0)', async () => {
    const save = (extra: object) =>
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
        settings: { ...settings, ...extra },
        updatedAt: serverTimestamp(),
      })
    await assertSucceeds(save({ shownMeals: ['dinner'] }))
    await assertSucceeds(save({ shownMeals: ['morningSnack', 'lunch', 'afternoonSnack'] }))
    await assertFails(save({ shownMeals: [] }))
    await assertFails(save({ shownMeals: ['dinner', 'dinner'] }))
    await assertFails(save({ shownMeals: ['brunch'] }))
    await assertFails(save({ shownMeals: 'dinner' }))
    await assertFails(
      save({
        shownMeals: ['breakfast', 'morningSnack', 'lunch', 'afternoonSnack', 'dinner', 'lunch'],
      }),
    )
  })

  it('validates the no-oven meals (v2.20.0)', async () => {
    const save = (extra: object) =>
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
        settings: { ...settings, ...extra },
        updatedAt: serverTimestamp(),
      })
    await assertSucceeds(save({ noOvenMeals: ['breakfast', 'dinner'] }))
    await assertFails(save({ noOvenMeals: ['brunch'] }))
    await assertFails(save({ noOvenMeals: 'dinner' }))
    await assertFails(save({ noOvenMeals: true }))
    // v2.25.0: ארוחות מסוימות בשבוע
    await assertSucceeds(save({ noOvenSlots: ['2-dinner', '6-lunch'] }))
    await assertFails(save({ noOvenSlots: ['7-dinner'] }))
    await assertFails(save({ noOvenSlots: ['dinner'] }))
    await assertFails(save({ noOvenSlots: '2-dinner' }))
    await assertFails(save({ noOvenSlots: { '2-dinner': true } }))
  })

  it('validates how much time each meal has (v2.22.0)', async () => {
    const save = (extra: object) =>
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
        settings: { ...settings, ...extra },
        updatedAt: serverTimestamp(),
      })
    await assertSucceeds(save({ mealTimes: { '0-dinner': 'little', '6-lunch': 'lots' } }))
    await assertSucceeds(save({ quickMaxMinutes: 20, normalMaxMinutes: 90 }))
    await assertFails(save({ mealTimes: { '0-brunch': 'little' } }))
    await assertFails(save({ mealTimes: { '7-dinner': 'little' } }))
    await assertFails(save({ mealTimes: { '0-dinner': 'none' } }))
    await assertFails(save({ mealTimes: { '0-dinner': 5 } }))
    await assertFails(save({ mealTimes: ['0-dinner'] }))
    await assertFails(save({ normalMaxMinutes: 4 }))
    await assertFails(save({ normalMaxMinutes: 241 }))
    // הגדרות בלי שדה חובה, או שאינן מפה
    const { weekStartDay: _start, ...noStart } = settings
    for (const bad of [noStart, 'settings', ['weekStartDay']])
      await assertFails(
        updateDoc(doc(as(env, bob), 'planners', 'p1'), {
          settings: bad,
          updatedAt: serverTimestamp(),
        }),
      )
  })

  // באג v2.8.1: טבלה מלאה של מבשלים עברה את מגבלת 1,000 הביטויים, והשמירה נדחתה
  it('saves a full week of cooks with every other setting (v2.8.2)', async () => {
    const save = (extra: object) =>
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
        settings: { ...settings, ...extra },
        updatedAt: serverTimestamp(),
      })
    await assertSucceeds(save(fullSettings()))
  })

  it('lets the owner and editors change the name and settings', async () => {
    await assertSucceeds(updateDoc(doc(as(env, alice), 'planners', 'p1'), rename('א')))
    await assertSucceeds(
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
        settings: { ...settings, weekStartDay: 6, defaultDiners: 4 },
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('validates meal templates', async () => {
    const withTemplates = (mealTemplates: unknown) => ({
      settings: { ...settings, mealTemplates },
      updatedAt: serverTimestamp(),
    })
    const db = as(env, bob)
    await assertSucceeds(
      updateDoc(
        doc(db, 'planners', 'p1'),
        withTemplates({
          dinner: [{ categories: ['protein'] }, { categories: ['carb', 'vegetable'] }],
        }),
      ),
    )
    // v2.19.0: משבצת חלבון עם העדפה לבשר או לא בשר
    await assertSucceeds(
      updateDoc(
        doc(db, 'planners', 'p1'),
        withTemplates({
          lunch: [{ categories: ['protein'], protein: 'meat' }],
          dinner: [{ categories: ['protein', 'dairy'], protein: 'nonMeat' }],
        }),
      ),
    )
    await assertFails(
      updateDoc(
        doc(db, 'planners', 'p1'),
        withTemplates({ brunch: [{ categories: ['protein'] }] }),
      ),
    )
    await assertFails(
      updateDoc(
        doc(db, 'planners', 'p1'),
        withTemplates({ dinner: Array.from({ length: 9 }, () => ({ categories: ['protein'] })) }),
      ),
    )
    await assertFails(updateDoc(doc(db, 'planners', 'p1'), withTemplates({ dinner: 'protein' })))
  })

  it('blocks viewers from changing anything', async () => {
    await assertFails(updateDoc(doc(as(env, carol), 'planners', 'p1'), rename('ג')))
  })

  it('blocks changing the owner or createdAt, and editors changing members', async () => {
    const db = as(env, alice)
    await assertFails(
      updateDoc(doc(as(env, bob), 'planners', 'p1'), {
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
    await assertSucceeds(setDoc(ref, { ...food(bob.uid), favorite: true, archived: false }))
    // v2.4.0: מאכלים ישנים עם סימון כשרות עדיין נשמרים
    await assertSucceeds(
      setDoc(doc(db, 'planners/p1/foods/f3'), { ...food(bob.uid), kosherType: 'meat' }),
    )
  })

  it('validates how many servings a food yields', async () => {
    const db = as(env, bob)
    const ref = doc(db, 'planners/p1/foods/f3')
    await assertFails(setDoc(ref, { ...food(bob.uid), yieldServings: 0 }))
    await assertFails(setDoc(ref, { ...food(bob.uid), yieldServings: 51 }))
    await assertFails(setDoc(ref, { ...food(bob.uid), yieldServings: 2.5 }))
    await assertFails(setDoc(ref, { ...food(bob.uid), yieldServings: '6' }))
    await assertSucceeds(setDoc(ref, { ...food(bob.uid), yieldServings: 8 }))
  })

  it('accepts sauces: keeps for a few days and pairs with foods (v2.8.0)', async () => {
    const db = as(env, bob)
    let n = 0
    const ref = () => doc(db, `planners/p1/foods/s${n++}`)
    const sauce = (extra: object) => ({ ...food(bob.uid), categories: ['sauce'], ...extra })
    await assertSucceeds(
      setDoc(ref(), sauce({ yieldServings: 6, keepsDays: 4, pairsWith: ['pasta', 'tofu'] })),
    )
    await assertSucceeds(setDoc(ref(), sauce({ keepsDays: 1 })))
    await assertSucceeds(setDoc(ref(), sauce({ keepsDays: 7, pairsWith: [] })))
    // 0: אי אפשר לשמור, רק באותו יום
    await assertSucceeds(setDoc(ref(), sauce({ keepsDays: 0 })))
    await assertFails(setDoc(ref(), sauce({ keepsDays: -1 })))
    await assertFails(setDoc(ref(), sauce({ keepsDays: 8 })))
    await assertFails(setDoc(ref(), sauce({ keepsDays: 2.5 })))
    await assertFails(setDoc(ref(), sauce({ keepsDays: '3' })))
    await assertFails(setDoc(ref(), sauce({ pairsWith: 'pasta' })))
    await assertFails(
      setDoc(ref(), sauce({ pairsWith: Array.from({ length: 31 }, (_, i) => `f${i}`) })),
    )
    // כל שמונה הסוגים יחד
    await assertSucceeds(
      setDoc(ref(), {
        ...food(bob.uid),
        categories: ['protein', 'carb', 'vegetable', 'fruit', 'dairy', 'fat', 'sauce', 'other'],
      }),
    )
  })

  it('validates the upgrades of a dish (v2.15.0)', async () => {
    const db = as(env, bob)
    let n = 0
    const ref = () => doc(db, `planners/p1/foods/u${n++}`)
    const dish = (extra: object) => ({ ...food(bob.uid), categories: ['protein'], ...extra })
    await assertSucceeds(setDoc(ref(), dish({ upgrades: ['tortilla', 'salad'] })))
    await assertSucceeds(setDoc(ref(), dish({ upgrades: [] })))
    await assertSucceeds(
      setDoc(ref(), dish({ upgrades: Array.from({ length: 30 }, (_, i) => `f${i}`) })),
    )
    await assertFails(setDoc(ref(), dish({ upgrades: 'tortilla' })))
    await assertFails(
      setDoc(ref(), dish({ upgrades: Array.from({ length: 31 }, (_, i) => `f${i}`) })),
    )
    // v2.16.0: רק שדרוג, בלי ארוחות
    await assertSucceeds(setDoc(ref(), dish({ mealTypes: [], upgradeOnly: true })))
    await assertSucceeds(setDoc(ref(), dish({ mealTypes: ['dinner'], upgradeOnly: true })))
    await assertFails(setDoc(ref(), dish({ mealTypes: [] })))
    await assertFails(setDoc(ref(), dish({ mealTypes: [], upgradeOnly: false })))
    await assertFails(setDoc(ref(), dish({ mealTypes: [], upgradeOnly: 'yes' })))
    // צופה לא יכול להוסיף שדרוג
    await assertFails(
      setDoc(doc(as(env, carol), 'planners/p1/foods/u-viewer'), {
        ...food(carol.uid),
        upgrades: ['tortilla'],
      }),
    )
  })

  it('accepts meat only as true, and only on a protein', async () => {
    const db = as(env, bob)
    let n = 0
    const ref = () => doc(db, `planners/p1/foods/m${n++}`)
    await assertSucceeds(setDoc(ref(), { ...food(bob.uid), meat: true }))
    await assertSucceeds(
      setDoc(ref(), { ...food(bob.uid), categories: ['protein', 'carb'], meat: true }),
    )
    await assertFails(setDoc(ref(), { ...food(bob.uid), meat: false }))
    await assertFails(setDoc(ref(), { ...food(bob.uid), meat: 'yes' }))
    await assertFails(setDoc(ref(), { ...food(bob.uid), categories: ['carb'], meat: true }))
    // צופה לא יכול לסמן
    await assertFails(
      setDoc(doc(as(env, carol), 'planners/p1/foods/m-viewer'), { ...food(carol.uid), meat: true }),
    )
  })

  it('validates the carb size and the allowed days (v2.20.0)', async () => {
    const db = as(env, bob)
    let n = 0
    const save = (extra: object) =>
      setDoc(doc(db, `planners/p1/foods/c${n++}`), {
        ...food(bob.uid),
        categories: ['carb'],
        ...extra,
      })
    await assertSucceeds(save({ carbSize: 'small' }))
    await assertSucceeds(save({ carbSize: 'large', allowedDays: [5, 6] }))
    await assertFails(save({ carbSize: 'medium' }))
    await assertFails(save({ categories: ['protein'], carbSize: 'small' }))
    await assertFails(save({ allowedDays: [] }))
    await assertFails(save({ allowedDays: [7] }))
    await assertFails(save({ allowedDays: [5, 5] }))
    await assertFails(save({ allowedDays: [0, 1, 2, 3, 4, 5, 6] }))
    await assertFails(save({ allowedDays: 'friday' }))
    // לאילו ארוחות מכינים: רק חלק מהארוחות של המאכל
    const mealTypes = ['lunch', 'dinner']
    await assertSucceeds(save({ mealTypes, prepMeals: ['dinner'] }))
    await assertFails(save({ mealTypes, prepMeals: ['breakfast'] }))
    await assertFails(save({ mealTypes, prepMeals: mealTypes }))
    await assertFails(save({ mealTypes, prepMeals: [] }))
    await assertFails(save({ mealTypes, prepMeals: 'dinner' }))
  })

  it('accepts a weekly maximum only as a whole number from 1 to 20 (v2.23.0)', async () => {
    const db = as(env, bob)
    let n = 0
    const save = (maxPerWeek: unknown) =>
      setDoc(doc(db, `planners/p1/foods/w${n++}`), { ...food(bob.uid), maxPerWeek })
    await assertSucceeds(save(1))
    await assertSucceeds(save(20))
    for (const bad of [0, 21, 2.5, '3', null]) await assertFails(save(bad))
  })

  it('lets an editor save shared weekly limits, up to 20 (v2.23.0)', async () => {
    const save = (user: typeof bob, weekLimits: unknown) =>
      updateDoc(doc(as(env, user), 'planners', 'p1'), {
        'settings.weekLimits': weekLimits,
        updatedAt: serverTimestamp(),
      })
    const limit = { name: 'ביצה', max: 3, foods: ['f1', 'f2'] }
    const many = (n: number) =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`l_${i}`, limit]))
    await assertSucceeds(save(bob, many(20)))
    await assertFails(save(bob, many(21)))
    await assertFails(save(bob, 'ביצה'))
    await assertFails(save(carol, many(1)))
  })

  it('accepts noOven and time on a meal, also on a full day (v2.20.0, v2.22.0)', async () => {
    const db = as(env, bob)
    const save = (noOven: unknown, time: unknown = 'little') => {
      const meal = {
        items: [],
        diners: 2,
        source: 'manual',
        note: 'הערה',
        serveTime: '19:00',
        cook: 'any',
        noOven,
        time,
      }
      return setDoc(doc(db, 'planners/p1/days/2026-12-10'), {
        date: '2026-12-10',
        meals: {
          breakfast: meal,
          morningSnack: meal,
          lunch: meal,
          afternoonSnack: meal,
          dinner: meal,
        },
        updatedAt: serverTimestamp(),
        updatedBy: bob.uid,
      })
    }
    await assertSucceeds(save(true))
    await assertSucceeds(save(false))
    await assertFails(save('yes'))
    await assertSucceeds(save(true, 'lots'))
    await assertFails(save(true, 'none'))
    // שדות חובה וסוגים, גם בלי בדיקה נפרדת לכל אחד
    const { source: _source, ...noSource } = { items: [], diners: 2, source: 'manual' }
    for (const bad of [
      noSource,
      { items: [], source: 'manual' },
      { diners: 2, source: 'manual' },
      { items: [], diners: 2, source: 5 },
      { items: [], diners: 2, source: 'manual', serveTime: 19 },
      'dinner',
      ['dinner'],
    ])
      await assertFails(
        setDoc(doc(db, 'planners/p1/days/2026-12-10'), {
          date: '2026-12-10',
          meals: { dinner: bad },
          updatedAt: serverTimestamp(),
          updatedBy: bob.uid,
        }),
      )
    await assertFails(save(true, true))
  })

  it('validates where the recipe is, and the Paprika id', async () => {
    const db = as(env, bob)
    // כל בדיקה במסמך חדש, כדי לבדוק יצירה
    let n = 0
    const ref = () => doc(db, `planners/p1/foods/r${n++}`)
    const ok = (extra: object) => assertSucceeds(setDoc(ref(), { ...food(bob.uid), ...extra }))
    const bad = (extra: object) => assertFails(setDoc(ref(), { ...food(bob.uid), ...extra }))
    await ok({ recipe: { kind: 'book', title: 'ספר הבית', page: '12' } })
    await ok({ recipe: { kind: 'link', url: 'https://example.com/r' } })
    await ok({ external: { source: 'paprika', id: 'A1', url: 'https://example.com/r' } })
    await bad({ recipe: { kind: 'video', note: 'x' } })
    await bad({ recipe: { kind: 'link', url: 'javascript:alert(1)' } })
    await bad({ recipe: { kind: 'note', note: 'x'.repeat(301) } })
    await bad({ recipe: { kind: 'note', note: 'x', extra: 1 } })
    await bad({ external: { source: 'other', id: 'A1' } })
    await bad({ external: { source: 'paprika', id: 'A1', url: 'data:text/html,x' } })
  })

  it('validates who can cook a food and who cooks a meal (v1.10.0)', async () => {
    const db = as(env, bob)
    const foodRef = doc(db, 'planners/p1/foods/f3')
    await assertSucceeds(setDoc(foodRef, { ...food(bob.uid), cooks: ['alice', 'bob'] }))
    await assertFails(setDoc(foodRef, { ...food(bob.uid), cooks: 'alice' }))
    await assertFails(
      setDoc(foodRef, { ...food(bob.uid), cooks: Array.from({ length: 31 }, (_, i) => `u${i}`) }),
    )
    const dayRef = doc(db, 'planners/p1/days/2026-12-08')
    const meal = (extra: object) => ({
      ...day(bob.uid),
      meals: { dinner: { items: [], diners: 2, source: 'manual', ...extra } },
    })
    await assertSucceeds(setDoc(dayRef, meal({ cook: 'alice' })))
    await assertFails(setDoc(dayRef, meal({ cook: '' })))
    await assertFails(setDoc(dayRef, meal({ cook: 'x'.repeat(129) })))
  })

  it('validates named diners in settings, foods and meals (v2.24.0)', async () => {
    const db = as(env, bob)
    const planner = doc(db, 'planners/p1')
    const diners = (list: unknown) =>
      updateDoc(planner, { 'settings.diners': list, updatedAt: serverTimestamp() })
    await assertSucceeds(diners([{ id: 'd_1', name: 'נועה', meals: ['lunch'] }]))
    await assertFails(diners('נועה'))
    await assertFails(
      diners(Array.from({ length: 31 }, (_, i) => ({ id: `d_${i}`, name: 'x', meals: [] }))),
    )

    const foodRef = doc(db, 'planners/p1/foods/liked')
    await assertSucceeds(setDoc(foodRef, { ...food(bob.uid), likedBy: ['d_1', 'd_2'] }))
    await assertFails(setDoc(foodRef, { ...food(bob.uid), likedBy: 'd_1' }))
    await assertFails(
      setDoc(foodRef, { ...food(bob.uid), likedBy: Array.from({ length: 31 }, (_, i) => `d${i}`) }),
    )

    const dayRef = doc(db, 'planners/p1/days/2026-12-08')
    const meal = (extra: object) => ({
      ...day(bob.uid),
      meals: { dinner: { items: [], diners: 2, source: 'manual', ...extra } },
    })
    await assertSucceeds(setDoc(dayRef, meal({ dinerIds: ['d_1'] })))
    await assertSucceeds(setDoc(dayRef, meal({ dinerIds: [] })))
    await assertFails(setDoc(dayRef, meal({ dinerIds: 'd_1' })))
    await assertFails(setDoc(dayRef, meal({ dinerIds: ['d_1', 'd_2', 'd_3'] })))
  })

  it('validates the preparation times (v1.7.0)', async () => {
    const db = as(env, bob)
    let n = 0
    const ref = () => doc(db, `planners/p1/foods/t${n++}`)
    const ok = (prep: object) => assertSucceeds(setDoc(ref(), { ...food(bob.uid), prep }))
    const bad = (prep: object) => assertFails(setDoc(ref(), { ...food(bob.uid), prep }))
    await ok({
      activeMinutes: 15,
      cookMinutes: 20,
      oven: { tempC: 180, minutes: 40 },
      advance: { kind: 'thaw', hoursBefore: 12 },
    })
    await ok({})
    await bad({ activeMinutes: 0 })
    await bad({ activeMinutes: 601 })
    await bad({ cookMinutes: 1.5 })
    await bad({ oven: { tempC: 400, minutes: 20 } })
    await bad({ oven: { tempC: 180 } })
    await bad({ advance: { kind: 'freeze', hoursBefore: 2 } })
    await bad({ advance: { kind: 'soak', hoursBefore: 100 } })
    await bad({ extra: 1 })
  })

  it('allows marking a day as quick, and only with true (v1.7.0)', async () => {
    const db = as(env, bob)
    const day = { date: '2026-12-10', meals: {}, updatedAt: serverTimestamp(), updatedBy: bob.uid }
    await assertSucceeds(setDoc(doc(db, 'planners/p1/days/2026-12-10'), { ...day, quick: true }))
    await assertFails(setDoc(doc(db, 'planners/p1/days/2026-12-10'), { ...day, quick: 'yes' }))
    await assertFails(setDoc(doc(db, 'planners/p1/days/2026-12-10'), { ...day, quick: false }))
  })

  it('keeps the meals of a locked day as they are until it is unlocked (v2.7.0)', async () => {
    const db = as(env, bob)
    const ref = doc(db, 'planners/p1/days/2026-12-11')
    const meals = {
      dinner: { items: [{ name: 'פסטה', categories: ['carb'] }], diners: 2, source: 'manual' },
    }
    const day = { date: '2026-12-11', updatedAt: serverTimestamp(), updatedBy: bob.uid }
    await assertFails(setDoc(ref, { ...day, meals, locked: 'yes' }))
    await assertSucceeds(setDoc(ref, { ...day, meals, locked: true }))
    // שינוי ארוחה, מחיקת היום ושמירה מעליו נחסמים
    await assertFails(
      updateDoc(ref, {
        'meals.lunch': meals.dinner,
        updatedAt: serverTimestamp(),
        updatedBy: bob.uid,
      }),
    )
    await assertFails(
      updateDoc(ref, { meals: {}, updatedAt: serverTimestamp(), updatedBy: bob.uid }),
    )
    await assertFails(deleteDoc(ref))
    await assertFails(setDoc(ref, { ...day, meals: {}, locked: true }))
    // "מעט זמן" מותר, וגם פתיחה
    await assertSucceeds(
      updateDoc(ref, { quick: true, updatedAt: serverTimestamp(), updatedBy: bob.uid }),
    )
    await assertSucceeds(
      updateDoc(ref, { locked: deleteField(), updatedAt: serverTimestamp(), updatedBy: bob.uid }),
    )
    // אחרי הפתיחה אפשר לשנות
    await assertSucceeds(
      updateDoc(ref, { meals: {}, updatedAt: serverTimestamp(), updatedBy: bob.uid }),
    )
    await assertSucceeds(deleteDoc(ref))
    // צופה לא נועל
    await assertFails(
      setDoc(doc(as(env, carol), 'planners/p1/days/2026-12-12'), {
        ...day,
        date: '2026-12-12',
        meals: {},
        locked: true,
      }),
    )
  })

  it('lets a past day be opened with locked false, and then changed (v2.18.0)', async () => {
    const db = as(env, bob)
    const ref = doc(db, 'planners/p1/days/2026-11-02')
    const day = { date: '2026-11-02', updatedAt: serverTimestamp(), updatedBy: bob.uid }
    await assertSucceeds(setDoc(ref, { ...day, meals: {}, locked: false }))
    await assertSucceeds(
      updateDoc(ref, {
        'meals.dinner': {
          items: [{ name: 'פסטה', categories: ['carb'] }],
          diners: 2,
          source: 'manual',
        },
        updatedAt: serverTimestamp(),
        updatedBy: bob.uid,
      }),
    )
    // נעילה מחדש, ואז אי אפשר לשנות
    await assertSucceeds(
      updateDoc(ref, { locked: true, updatedAt: serverTimestamp(), updatedBy: bob.uid }),
    )
    await assertFails(
      updateDoc(ref, { meals: {}, updatedAt: serverTimestamp(), updatedBy: bob.uid }),
    )
    await assertSucceeds(
      updateDoc(ref, { locked: false, updatedAt: serverTimestamp(), updatedBy: bob.uid }),
    )
    await assertSucceeds(
      updateDoc(ref, { meals: {}, updatedAt: serverTimestamp(), updatedBy: bob.uid }),
    )
    // צופה לא פותח
    await assertFails(
      setDoc(doc(as(env, carol), 'planners/p1/days/2026-11-03'), {
        ...day,
        date: '2026-11-03',
        meals: {},
        locked: false,
      }),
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

  it('allows marking a meal as not relevant, only without items', async () => {
    const ref = doc(as(env, bob), 'planners/p1/days/2026-12-08')
    const skipped = { items: [], diners: 2, source: 'manual', skipped: true }
    await assertSucceeds(setDoc(ref, { ...day(bob.uid), meals: { lunch: skipped } }))
    await assertFails(
      setDoc(ref, {
        ...day(bob.uid),
        meals: { lunch: { ...skipped, items: [{ name: 'אורז', categories: ['carb'] }] } },
      }),
    )
    await assertFails(
      setDoc(ref, { ...day(bob.uid), meals: { lunch: { ...skipped, skipped: false } } }),
    )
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

describe('requests and the requester role (v2.13.0)', () => {
  beforeEach(async () => {
    await allow(env, dave)
    await seedPlanner(env, 'p1', {
      alice: 'owner',
      bob: 'editor',
      carol: 'viewer',
      dave: 'requester',
    })
    await seed(env, async (db) => {
      await setDoc(doc(db, 'planners/p1/foods/fish'), {
        name: 'דג',
        categories: ['protein'],
        mealTypes: ['dinner'],
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        updatedBy: 'alice',
      })
    })
  })

  const request = (uid: string, extra: Record<string, unknown> = {}) => ({
    foodId: 'fish',
    week: '2026-12-13',
    requestedBy: uid,
    createdAt: serverTimestamp(),
    ...extra,
  })
  const requests = (user: typeof alice) => collection(as(env, user), 'planners/p1/requests')

  it('lets the owner, editors and requesters request, but not viewers or outsiders', async () => {
    await assertSucceeds(addDoc(requests(alice), request(alice.uid)))
    await assertSucceeds(addDoc(requests(bob), request(bob.uid)))
    await assertSucceeds(
      addDoc(requests(dave), request(dave.uid, { date: '2026-12-15', mealType: 'dinner' })),
    )
    await assertFails(addDoc(requests(carol), request(carol.uid)))
    await assertFails(addDoc(requests(mallory), request(mallory.uid)))
  })

  it('lets every member read requests', async () => {
    await assertSucceeds(addDoc(requests(dave), request(dave.uid)))
    for (const user of [alice, bob, carol, dave]) {
      await assertSucceeds(getDocs(requests(user)))
    }
    await assertFails(getDocs(requests(mallory)))
  })

  it('validates request fields', async () => {
    const db = requests(dave)
    await assertFails(addDoc(db, request(bob.uid)))
    await assertFails(addDoc(db, request(dave.uid, { foodId: 'nothing' })))
    await assertFails(addDoc(db, request(dave.uid, { week: 'tomorrow' })))
    await assertFails(addDoc(db, request(dave.uid, { date: '15/12' })))
    await assertFails(addDoc(db, request(dave.uid, { mealType: 'brunch' })))
    await assertFails(addDoc(db, request(dave.uid, { note: 'בבקשה' })))
    await assertFails(addDoc(db, request(dave.uid, { createdAt: Timestamp.now() })))
    const { week: _week, ...noWeek } = request(dave.uid)
    await assertFails(addDoc(db, noWeek))
  })

  it('lets requesters delete only their own requests, and editors any request', async () => {
    const mine = await addDoc(requests(dave), request(dave.uid))
    const bobs = await addDoc(requests(bob), request(bob.uid))
    await assertFails(deleteDoc(doc(as(env, dave), bobs.path)))
    await assertFails(deleteDoc(doc(as(env, carol), mine.path)))
    await assertFails(updateDoc(doc(as(env, dave), mine.path), { mealType: 'lunch' }))
    await assertSucceeds(deleteDoc(doc(as(env, dave), mine.path)))
    const again = await addDoc(requests(dave), request(dave.uid))
    await assertSucceeds(deleteDoc(doc(as(env, bob), again.path)))
    await assertSucceeds(deleteDoc(doc(as(env, alice), bobs.path)))
  })

  it('keeps requesters out of meals, foods and settings', async () => {
    const db = as(env, dave)
    await assertSucceeds(getDoc(doc(db, 'planners/p1')))
    await assertSucceeds(getDoc(doc(db, 'planners/p1/foods/fish')))
    await assertFails(
      setDoc(doc(db, 'planners/p1/days/2026-12-15'), {
        date: '2026-12-15',
        meals: {},
        updatedAt: serverTimestamp(),
        updatedBy: dave.uid,
      }),
    )
    await assertFails(
      setDoc(doc(db, 'planners/p1/foods/f2'), {
        name: 'עוף',
        categories: ['protein'],
        mealTypes: ['dinner'],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy: dave.uid,
      }),
    )
    await assertFails(
      updateDoc(doc(db, 'planners/p1'), { name: 'שלי', updatedAt: serverTimestamp() }),
    )
  })

  it('lets the owner make a member a requester and invite one, and a requester leave', async () => {
    await assertSucceeds(
      updateDoc(doc(as(env, alice), 'planners/p1'), {
        'members.carol': 'requester',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(doc(as(env, alice), 'planners/p1'), {
        'members.carol': 'boss',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertSucceeds(
      setDoc(doc(as(env, alice), 'planners/p1/invites/erin@example.com'), {
        plannerName: 'לוח',
        email: 'erin@example.com',
        role: 'requester',
        invitedBy: alice.uid,
        invitedByName: 'Alice',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    )
    await assertSucceeds(
      updateDoc(doc(as(env, dave), 'planners/p1'), {
        'members.dave': deleteField(),
        memberIds: arrayRemove(dave.uid),
        'memberInfo.dave': deleteField(),
        updatedAt: serverTimestamp(),
      }),
    )
  })
})

describe('sharing: members', () => {
  beforeEach(async () => {
    await allow(env, alice, bob, carol)
    await seedPlanner(env, 'p1', { alice: 'owner', bob: 'editor', carol: 'viewer' })
  })

  const removeMember = (uid: string) => ({
    [`members.${uid}`]: deleteField(),
    memberIds: arrayRemove(uid),
    [`memberInfo.${uid}`]: deleteField(),
    updatedAt: serverTimestamp(),
  })

  it("lets the owner change a member's role", async () => {
    await assertSucceeds(
      updateDoc(doc(as(env, alice), 'planners', 'p1'), {
        'members.carol': 'editor',
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('blocks a second owner or the owner demoting themselves', async () => {
    const db = as(env, alice)
    await assertFails(
      updateDoc(doc(db, 'planners', 'p1'), {
        'members.bob': 'owner',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(doc(db, 'planners', 'p1'), {
        'members.alice': 'editor',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(doc(db, 'planners', 'p1'), {
        'members.bob': 'admin',
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('lets the owner remove members but not themselves', async () => {
    await assertSucceeds(updateDoc(doc(as(env, alice), 'planners', 'p1'), removeMember('carol')))
    await assertFails(updateDoc(doc(as(env, alice), 'planners', 'p1'), removeMember('alice')))
  })

  it('blocks the owner from adding members directly', async () => {
    await assertFails(
      updateDoc(doc(as(env, alice), 'planners', 'p1'), {
        'members.dave': 'viewer',
        memberIds: arrayUnion('dave'),
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('keeps members and memberIds in sync', async () => {
    await assertFails(
      updateDoc(doc(as(env, alice), 'planners', 'p1'), {
        'members.carol': deleteField(),
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('lets a member update only their own display info', async () => {
    await assertSucceeds(
      updateDoc(doc(as(env, carol), 'planners', 'p1'), {
        'memberInfo.carol': { displayName: 'קרול', email: carol.email },
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(doc(as(env, carol), 'planners', 'p1'), {
        'memberInfo.bob': { displayName: 'x', email: carol.email },
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(doc(as(env, carol), 'planners', 'p1'), {
        'memberInfo.carol': { displayName: 'קרול', email: 'fake@example.com' },
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('lets editors and viewers leave, but only themselves', async () => {
    await assertSucceeds(updateDoc(doc(as(env, carol), 'planners', 'p1'), removeMember('carol')))
    await assertFails(updateDoc(doc(as(env, bob), 'planners', 'p1'), removeMember('alice')))
    await assertSucceeds(updateDoc(doc(as(env, bob), 'planners', 'p1'), removeMember('bob')))
  })

  it('lets a leaving member stay on as a cook without an account (v2.5.0)', async () => {
    const leave = (uid: string, extra: object) => ({ ...removeMember(uid), ...extra })
    const db = as(env, carol)
    await assertFails(
      updateDoc(
        doc(db, 'planners', 'p1'),
        leave('carol', { 'settings.guestCooks.bob': { name: 'x' } }),
      ),
    )
    await assertFails(
      updateDoc(
        doc(db, 'planners', 'p1'),
        leave('carol', { 'settings.guestCooks.carol': { name: '' } }),
      ),
    )
    await assertFails(
      updateDoc(
        doc(db, 'planners', 'p1'),
        leave('carol', { 'settings.guestCooks.carol': { name: 'קרול', role: 'x' } }),
      ),
    )
    await assertFails(
      updateDoc(doc(db, 'planners', 'p1'), leave('carol', { 'settings.snacksEnabled': true })),
    )
    await assertSucceeds(
      updateDoc(
        doc(db, 'planners', 'p1'),
        leave('carol', { 'settings.guestCooks.carol': { name: 'קרול' } }),
      ),
    )
    // גם הבעלים שמסיר חבר משאיר אותו כמבשל
    await assertSucceeds(
      updateDoc(
        doc(as(env, alice), 'planners', 'p1'),
        leave('bob', { 'settings.guestCooks.bob': { name: 'בוב' } }),
      ),
    )
  })

  it('lets editors manage cooks without an account (v2.5.0)', async () => {
    const db = as(env, bob)
    await assertSucceeds(
      updateDoc(doc(db, 'planners', 'p1'), {
        'settings.guestCooks.g_1': { name: 'נועה' },
        updatedAt: serverTimestamp(),
      }),
    )
    await assertSucceeds(
      updateDoc(doc(db, 'planners', 'p1'), {
        'settings.guestCooks.g_1.uid': 'carol',
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(doc(as(env, carol), 'planners', 'p1'), {
        'settings.guestCooks.g_2': { name: 'x' },
        updatedAt: serverTimestamp(),
      }),
    )
    await assertFails(
      updateDoc(doc(db, 'planners', 'p1'), {
        'settings.guestCooks': 'נועה',
        updatedAt: serverTimestamp(),
      }),
    )
    const many = Object.fromEntries(
      Array.from({ length: 31 }, (_, i) => [`g_${i}`, { name: `${i}` }]),
    )
    await assertFails(
      updateDoc(doc(db, 'planners', 'p1'), {
        'settings.guestCooks': many,
        updatedAt: serverTimestamp(),
      }),
    )
  })
})

describe('sharing: invites', () => {
  const dave = { uid: 'dave', email: 'dave@example.com' }

  beforeEach(async () => {
    await allow(env, alice, bob, carol, dave)
    await seedPlanner(env, 'p1', { alice: 'owner', bob: 'editor', carol: 'viewer' })
  })

  const invite = (email: string, role = 'editor', by = alice.uid) => ({
    plannerName: 'לוח',
    email,
    role,
    invitedBy: by,
    invitedByName: 'Alice',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

  const inviteRef = (db: ReturnType<typeof as>, email: string) =>
    doc(db, 'planners', 'p1', 'invites', email)

  async function seedInvite(email: string, role = 'editor', status = 'pending') {
    await seed(env, (db) =>
      setDoc(inviteRef(db, email), {
        ...invite(email, role),
        status,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      }),
    )
  }

  function join(user: typeof dave, role: string) {
    const db = as(env, user)
    const batch = writeBatch(db)
    batch.update(
      doc(db, 'planners', 'p1'),
      new FieldPath('members', user.uid),
      role,
      'memberIds',
      arrayUnion(user.uid),
      new FieldPath('memberInfo', user.uid),
      { displayName: 'Dave', email: user.email },
      'updatedAt',
      serverTimestamp(),
    )
    batch.update(inviteRef(db, user.email), { status: 'accepted', updatedAt: serverTimestamp() })
    return batch.commit()
  }

  it('lets only the owner create, list and cancel invites', async () => {
    await assertSucceeds(setDoc(inviteRef(as(env, alice), dave.email), invite(dave.email)))
    await assertSucceeds(getDocs(collection(as(env, alice), 'planners', 'p1', 'invites')))
    await assertFails(
      setDoc(inviteRef(as(env, bob), 'x@example.com'), invite('x@example.com', 'editor', bob.uid)),
    )
    await assertFails(getDocs(collection(as(env, bob), 'planners', 'p1', 'invites')))
    await assertFails(deleteDoc(inviteRef(as(env, bob), dave.email)))
    await assertSucceeds(deleteDoc(inviteRef(as(env, alice), dave.email)))
  })

  it('validates invites', async () => {
    const db = as(env, alice)
    await assertFails(setDoc(inviteRef(db, dave.email), invite(dave.email, 'owner')))
    await assertFails(setDoc(inviteRef(db, 'Dave@example.com'), invite('Dave@example.com')))
    await assertFails(setDoc(inviteRef(db, dave.email), invite('other@example.com')))
    await assertFails(
      setDoc(inviteRef(db, dave.email), { ...invite(dave.email), status: 'accepted' }),
    )
    await assertFails(setDoc(inviteRef(db, dave.email), invite(dave.email, 'editor', bob.uid)))
  })

  it('lets the invitee read only their own invite', async () => {
    await seedInvite(dave.email)
    await assertSucceeds(getDoc(inviteRef(as(env, dave), dave.email)))
    await assertFails(getDoc(inviteRef(as(env, dave), 'nobody@example.com')))
    await assertFails(getDoc(inviteRef(as(env, mallory), dave.email)))
    await assertFails(getDoc(inviteRef(as(env, carol), dave.email)))
  })

  it('lets the invitee join with exactly the invited role', async () => {
    await seedInvite(dave.email, 'viewer')
    await assertFails(join(dave, 'editor'))
    await assertSucceeds(join(dave, 'viewer'))
    await assertSucceeds(getDoc(doc(as(env, dave), 'planners', 'p1')))
  })

  // v2.22.0: גם כשכל ההגדרות מלאות (מגבלת 1,000 הביטויים)
  it('lets members join, leave and be removed on a board with every setting', async () => {
    await seed(env, (db) =>
      updateDoc(doc(db, 'planners', 'p1'), { settings: { ...settings, ...fullSettings() } }),
    )
    await seedInvite(dave.email, 'editor')
    await assertSucceeds(join(dave, 'editor'))
    const without = (uid: string) => ({
      [`members.${uid}`]: deleteField(),
      memberIds: arrayRemove(uid),
      [`memberInfo.${uid}`]: deleteField(),
      [`settings.guestCooks.${uid}`]: { name: uid },
      updatedAt: serverTimestamp(),
    })
    await assertSucceeds(updateDoc(doc(as(env, dave), 'planners', 'p1'), without('dave')))
    await assertSucceeds(updateDoc(doc(as(env, alice), 'planners', 'p1'), without('carol')))
  })

  it('blocks joining without a pending invite', async () => {
    await assertFails(join(dave, 'editor'))
    await seedInvite(dave.email, 'editor', 'accepted')
    await assertFails(join(dave, 'editor'))
  })

  it('blocks using an invite meant for someone else', async () => {
    await seedInvite(dave.email)
    const db = as(env, mallory)
    await assertFails(
      updateDoc(
        doc(db, 'planners', 'p1'),
        new FieldPath('members', mallory.uid),
        'editor',
        'memberIds',
        arrayUnion(mallory.uid),
        'updatedAt',
        serverTimestamp(),
      ),
    )
  })

  it('blocks accepting an invite without joining', async () => {
    await seedInvite(dave.email)
    await assertFails(
      updateDoc(inviteRef(as(env, dave), dave.email), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('blocks a joining user from adding anyone else', async () => {
    await seedInvite(dave.email)
    const db = as(env, dave)
    await assertFails(
      updateDoc(
        doc(db, 'planners', 'p1'),
        new FieldPath('members', dave.uid),
        'editor',
        new FieldPath('members', 'eve'),
        'editor',
        'memberIds',
        arrayUnion(dave.uid, 'eve'),
        new FieldPath('memberInfo', dave.uid),
        { displayName: 'Dave', email: dave.email },
        'updatedAt',
        serverTimestamp(),
      ),
    )
  })
})

describe('sharing: invited users who are not on the allowlist', () => {
  // ארין לא ברשימת המורשים. הזמנה ללוח מכניסה אותה, רק יחד עם ההצטרפות.
  const erin = { uid: 'erin', email: 'erin@example.com' }

  beforeEach(async () => {
    await seedPlanner(env, 'p1', { alice: 'owner' })
  })

  async function seedInvite(email: string, status = 'pending', role = 'editor') {
    await seed(env, (db) =>
      setDoc(doc(db, 'planners', 'p1', 'invites', email), {
        plannerName: 'לוח',
        email,
        role,
        invitedBy: alice.uid,
        invitedByName: 'Alice',
        status,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      }),
    )
  }

  function firstJoin(
    options: { allowlist?: boolean; plannerId?: string; join?: boolean; profile?: boolean } = {},
  ) {
    const { allowlist = true, plannerId = 'p1', join = true, profile = true } = options
    const db = as(env, erin)
    const batch = writeBatch(db)
    if (join) {
      batch.update(
        doc(db, 'planners', 'p1'),
        new FieldPath('members', erin.uid),
        'editor',
        'memberIds',
        arrayUnion(erin.uid),
        new FieldPath('memberInfo', erin.uid),
        { displayName: 'Erin', email: erin.email },
        'updatedAt',
        serverTimestamp(),
      )
      batch.update(doc(db, 'planners', 'p1', 'invites', erin.email), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      })
    }
    if (allowlist) {
      batch.set(doc(db, 'allowedUsers', erin.email), {
        invitedTo: plannerId,
        addedAt: serverTimestamp(),
      })
    }
    if (profile) {
      batch.set(doc(db, 'users', erin.uid), {
        displayName: 'Erin',
        email: erin.email,
        defaultPlannerId: 'p1',
        preferences: { theme: 'system' },
        createdAt: serverTimestamp(),
      })
    }
    return batch.commit()
  }

  it('lets them read their own invite before they are allowed', async () => {
    await seedInvite(erin.email)
    await assertSucceeds(getDoc(doc(as(env, erin), 'planners', 'p1', 'invites', erin.email)))
    await assertFails(getDoc(doc(as(env, erin), 'planners', 'p1')))
  })

  it('lets them join and enter the allowlist in one write', async () => {
    await seedInvite(erin.email)
    await assertSucceeds(firstJoin())
    await assertSucceeds(getDoc(doc(as(env, erin), 'planners', 'p1')))
    // מעכשיו הם מורשים לכל דבר, גם ליצור לוח משלהם
    await assertSucceeds(setDoc(doc(as(env, erin), 'planners', 'own'), newPlanner(erin)))
  })

  it('blocks entering the allowlist without a pending invite', async () => {
    await assertFails(firstJoin())
    await seedInvite(erin.email, 'accepted')
    await assertFails(firstJoin())
  })

  it('blocks entering the allowlist without joining in the same write', async () => {
    await seedInvite(erin.email)
    await assertFails(firstJoin({ join: false, profile: false }))
    await assertFails(firstJoin({ plannerId: 'other' }))
  })

  it('blocks joining without entering the allowlist', async () => {
    await seedInvite(erin.email)
    await assertFails(firstJoin({ allowlist: false, profile: false }))
  })

  it("blocks adding someone else's email to the allowlist", async () => {
    await seedInvite(erin.email)
    await assertFails(
      setDoc(doc(as(env, erin), 'allowedUsers', 'someone@example.com'), {
        invitedTo: 'p1',
        addedAt: serverTimestamp(),
      }),
    )
  })

  it('cannot change or remove an allowlist entry from the app', async () => {
    await seedInvite(erin.email)
    await assertSucceeds(firstJoin())
    await assertFails(deleteDoc(doc(as(env, erin), 'allowedUsers', erin.email)))
    await assertFails(
      updateDoc(doc(as(env, erin), 'allowedUsers', erin.email), { addedAt: serverTimestamp() }),
    )
  })
})

describe('default deny', () => {
  it('blocks unknown collections', async () => {
    await assertFails(setDoc(doc(as(env, alice), 'anything', 'x'), { a: 1 }))
    await assertFails(getDoc(doc(as(env, alice), 'invites', 'x')))
  })
})

describe('available meat per week (v2.21.0)', () => {
  beforeEach(() => seedPlanner(env, 'p1', { alice: 'owner', bob: 'editor', carol: 'viewer' }))

  const start = '2026-12-27'
  const week = (uid: string, extra: Record<string, unknown> = {}) => ({
    week: start,
    meatFoodIds: ['beef'],
    updatedAt: serverTimestamp(),
    updatedBy: uid,
    ...extra,
  })
  const ref = (user: typeof alice, id = start) => doc(as(env, user), `planners/p1/weeks/${id}`)

  it('lets the owner and editors choose, change and cancel, and every member read', async () => {
    await assertSucceeds(setDoc(ref(alice), week(alice.uid)))
    await assertSucceeds(setDoc(ref(bob), week(bob.uid, { meatFoodIds: [] })))
    await assertSucceeds(getDoc(ref(carol)))
    await assertFails(getDoc(ref(mallory)))
    await assertFails(setDoc(ref(carol), week(carol.uid)))
    await assertFails(deleteDoc(ref(carol)))
    await assertFails(setDoc(ref(mallory), week(mallory.uid)))
    await assertSucceeds(deleteDoc(ref(bob)))
  })

  it('validates the week document', async () => {
    await assertFails(setDoc(ref(bob, 'next'), week(bob.uid, { week: 'next' })))
    await assertFails(setDoc(ref(bob), week(bob.uid, { week: '2027-01-03' })))
    await assertFails(setDoc(ref(bob), week(bob.uid, { meatFoodIds: 'beef' })))
    await assertFails(setDoc(ref(bob), week(bob.uid, { meatFoodIds: Array(201).fill('x') })))
    await assertFails(setDoc(ref(bob), week(bob.uid, { note: 'x' })))
    await assertFails(setDoc(ref(bob), week(alice.uid)))
    await assertFails(setDoc(ref(bob), week(bob.uid, { updatedAt: Timestamp.now() })))
  })
})
