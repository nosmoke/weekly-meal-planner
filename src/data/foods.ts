import {
  collection,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore'
import { getDb } from '../firebase/app'
import type { DuplicateMode, FoodFields, ImportPlan } from '../foods/exchange'
import { SEED_FOODS } from '../foods/seed'
import type { Food } from './types'

export type FoodWithId = Food & { id: string }

/** Firestore מגביל batch ל-500 כתיבות. */
const BATCH_LIMIT = 400

function foodsCollection(plannerId: string) {
  return collection(getDb(), 'planners', plannerId, 'foods')
}

/**
 * v2.7.1: האזנה אחת למאגר של כל לוח, שמשותפת לכל המסכים. מעבר בין "השבוע" ל"מאגר" לא פותח
 * האזנה חדשה, ולכן לא קורא שוב את כל המאכלים. ההאזנה נסגרת כמה דקות אחרי שאף מסך לא צריך אותה.
 */
type SharedFoods = {
  listeners: Set<{ onChange: (foods: FoodWithId[]) => void; onError: (error: Error) => void }>
  latest?: FoodWithId[]
  stop: () => void
  closeTimer?: ReturnType<typeof setTimeout>
}
const shared = new Map<string, SharedFoods>()
export const FOODS_KEEP_ALIVE_MS = 5 * 60_000

export function subscribeFoods(
  plannerId: string,
  onChange: (foods: FoodWithId[]) => void,
  onError: (error: Error) => void,
): () => void {
  let entry = shared.get(plannerId)
  if (!entry) {
    const created: SharedFoods = { listeners: new Set(), stop: () => {} }
    created.stop = onSnapshot(
      foodsCollection(plannerId),
      (snapshot) => {
        created.latest = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Food) }))
          .sort((a, b) => a.name.localeCompare(b.name, 'he'))
        for (const l of created.listeners) l.onChange(created.latest)
      },
      (error) => {
        // אחרי שגיאה Firestore סוגר את ההאזנה: הבא שיבקש יפתח חדשה
        shared.delete(plannerId)
        for (const l of created.listeners) l.onError(error)
      },
    )
    shared.set(plannerId, created)
    entry = created
  }
  clearTimeout(entry.closeTimer)
  const listener = { onChange, onError }
  entry.listeners.add(listener)
  if (entry.latest) onChange(entry.latest)
  const current = entry
  return () => {
    current.listeners.delete(listener)
    if (current.listeners.size > 0) return
    current.closeTimer = setTimeout(() => {
      if (current.listeners.size > 0) return
      current.stop()
      if (shared.get(plannerId) === current) shared.delete(plannerId)
    }, FOODS_KEEP_ALIVE_MS)
  }
}

function systemFields(uid: string) {
  return { updatedAt: serverTimestamp(), updatedBy: uid }
}

/** כותב רשימת פעולות ב-batches של עד BATCH_LIMIT. */
async function inBatches<T>(
  items: T[],
  write: (batch: WriteBatch, item: T) => void,
): Promise<void> {
  for (let i = 0; i < items.length; i += BATCH_LIMIT) {
    const batch = writeBatch(getDb())
    for (const item of items.slice(i, i + BATCH_LIMIT)) write(batch, item)
    await batch.commit()
  }
}

export async function addFoods(plannerId: string, uid: string, foods: FoodFields[]) {
  await inBatches(foods, (batch, food) => {
    batch.set(doc(foodsCollection(plannerId)), {
      ...food,
      createdAt: serverTimestamp(),
      ...systemFields(uid),
    })
  })
}

export async function seedFoods(plannerId: string, uid: string) {
  await addFoods(plannerId, uid, SEED_FOODS)
}

/**
 * יוצר מאכל ומחזיר אותו מיד, עם המזהה (v1.9.0: יצירה מתוך עורך הארוחה). הכתיבה
 * עצמה יכולה להמתין לרשת.
 */
export function createFood(
  plannerId: string,
  uid: string,
  food: FoodFields,
): { food: FoodWithId; saved: Promise<void> } {
  const ref = doc(foodsCollection(plannerId))
  const saved = setDoc(ref, { ...food, createdAt: serverTimestamp(), ...systemFields(uid) })
  return { food: { ...food, id: ref.id } as FoodWithId, saved }
}

/**
 * v1.10.0: מי יודע להכין שייך ללוח, ולכן לא עובר בייצוא (FoodFields). v2.8.0: גם עם מה
 * רוטב הולך, ו-v2.15.0 השדרוגים, כי אלה מזהים של מאכלים בלוח.
 * v2.24.0: וגם מי אוהב לאכול, כי הסועדים שייכים ללוח
 */
export type EditableFood = FoodFields & Pick<Food, 'cooks' | 'pairsWith' | 'upgrades' | 'likedBy'>

export async function addFood(plannerId: string, uid: string, food: EditableFood) {
  await addFoods(plannerId, uid, [food])
}

/**
 * מחליף את כל השדות הניתנים לעריכה, בלי לגעת ב-createdAt. v2.23.0: לא כותבים אותו מחדש, כי
 * במאכל שנוצר רגע קודם הוא עדיין null במכשיר, והכללים היו דוחים את השמירה.
 */
export async function saveFood(
  plannerId: string,
  uid: string,
  foodId: string,
  food: EditableFood,
  previous: FoodWithId,
) {
  const batch = writeBatch(getDb())
  const { id: _id, createdAt: _createdAt, ...old } = previous
  // שדה שהיה ואיננו: נמחק
  const removed = Object.keys(old).filter((key) => !(key in food))
  batch.update(doc(foodsCollection(plannerId), foodId), {
    ...Object.fromEntries(removed.map((key) => [key, deleteField()])),
    ...food,
    ...systemFields(uid),
  })
  await batch.commit()
}

export async function patchFood(
  plannerId: string,
  uid: string,
  foodId: string,
  changes: Partial<Pick<Food, 'favorite' | 'archived'>>,
) {
  await updateDoc(doc(foodsCollection(plannerId), foodId), { ...changes, ...systemFields(uid) })
}

/** מבצע תוכנית ייבוא: מוסיף חדשים, ומטפל בכפילויות לפי הבחירה. */
export async function applyImport(
  plannerId: string,
  uid: string,
  plan: ImportPlan,
  mode: DuplicateMode,
  existing: FoodWithId[],
): Promise<{ added: number; replaced: number; skipped: number }> {
  const byId = new Map(existing.map((f) => [f.id, f]))
  type Op = { kind: 'add'; food: FoodFields } | { kind: 'replace'; id: string; food: FoodFields }
  const ops: Op[] = plan.fresh.map((food) => ({ kind: 'add', food }))
  for (const dup of plan.duplicates) {
    if (mode === 'add') ops.push({ kind: 'add', food: dup.food })
    if (mode === 'replace') ops.push({ kind: 'replace', id: dup.existingId, food: dup.food })
  }
  await inBatches(ops, (batch, op) => {
    if (op.kind === 'add') {
      batch.set(doc(foodsCollection(plannerId)), {
        ...op.food,
        createdAt: serverTimestamp(),
        ...systemFields(uid),
      })
    } else {
      batch.set(doc(foodsCollection(plannerId), op.id), {
        ...op.food,
        createdAt: byId.get(op.id)?.createdAt ?? serverTimestamp(),
        ...systemFields(uid),
      })
    }
  })
  return {
    added: plan.fresh.length + (mode === 'add' ? plan.duplicates.length : 0),
    replaced: mode === 'replace' ? plan.duplicates.length : 0,
    skipped: mode === 'skip' ? plan.duplicates.length : 0,
  }
}

/** קריאה חד-פעמית של מאכלים מלוח אחר, להעתקה. */
export async function loadFoodsOnce(plannerId: string): Promise<FoodWithId[]> {
  const snapshot = await getDocs(foodsCollection(plannerId))
  return snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Food) }))
}
