import { copyDays, loadDays } from '../data/days'
import type { Day } from '../data/types'
import { writeOrQueue } from '../net/offline'
import type { ISODate } from '../week/dates'

/**
 * ביטול הפעולה האחרונה (Ctrl+Z, DESIGN §8.1, v1.6.0). לפני כל כתיבה לימים שומרים
 * את הארוחות שהיו בהם, והביטול כותב אותן בחזרה. עד 20 פעולות אחורה, בזיכרון בלבד.
 */
export type UndoKind = 'meal' | 'recommend' | 'copy' | 'clear'

type Snapshot = { to: ISODate; meals: Day['meals'] }

type Action = { kind: UndoKind; plannerId: string; uid: string; days: Snapshot[] }

const MAX = 20
let stack: Action[] = []
const listeners = new Set<() => void>()

export function snapshotOf(days: Pick<Day, 'date' | 'meals'>[], dates: ISODate[]): Snapshot[] {
  const byDate = new Map(days.map((d) => [d.date, d.meals]))
  return [...new Set(dates)].map((to) => ({ to, meals: byDate.get(to) ?? {} }))
}

/** תמונה של הימים מהשרת, כשהם לא טעונים במסך (למשל העתקה לשבוע אחר) */
export async function loadSnapshot(plannerId: string, dates: ISODate[]): Promise<Snapshot[]> {
  if (dates.length === 0) return []
  const sorted = [...dates].sort()
  const days = await loadDays(plannerId, sorted[0], sorted[sorted.length - 1])
  return snapshotOf(days, dates)
}

export function pushUndo(action: Action): void {
  if (action.days.length === 0) return
  stack = [...stack, action].slice(-MAX)
}

export function canUndo(): boolean {
  return stack.length > 0
}

export function clearUndo(): void {
  stack = []
}

/** מבטל את הפעולה האחרונה. מחזיר את סוגה, או undefined אם אין מה לבטל */
export async function undoLast(): Promise<UndoKind | undefined> {
  const action = stack.pop()
  if (!action) return undefined
  try {
    await writeOrQueue(copyDays(action.plannerId, action.uid, action.days))
  } catch (error) {
    stack.push(action)
    throw error
  }
  for (const l of listeners) l()
  return action.kind
}

/** נקרא אחרי כל ביטול, למשל כדי להסתיר את פס "ביטול" שאחרי ניקוי */
export function onUndone(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
