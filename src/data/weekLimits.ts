import { FieldPath, deleteField, doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { getDb } from '../firebase/app'
import type { WeekLimit } from './types'

/** v2.23.0: מגבלות שבועיות משותפות (DESIGN §5.16). נשמרות ב-settings.weekLimits של הלוח. */

const path = (id: string) => new FieldPath('settings', 'weekLimits', id)

/** שומר מגבלה אחת, בלי לגעת באחרות. בלי מזהה: מגבלה חדשה */
export async function saveWeekLimit(plannerId: string, limit: WeekLimit, id?: string) {
  await updateDoc(
    doc(getDb(), 'planners', plannerId),
    path(id ?? `l_${crypto.randomUUID()}`),
    { name: limit.name, max: limit.max, foods: limit.foods },
    'updatedAt',
    serverTimestamp(),
  )
}

export async function deleteWeekLimit(plannerId: string, id: string) {
  await updateDoc(
    doc(getDb(), 'planners', plannerId),
    path(id),
    deleteField(),
    'updatedAt',
    serverTimestamp(),
  )
}
