import { doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { getDb } from '../firebase/app'
import type { DinersChange } from '../diners/diners'

/**
 * v2.24.0: רשימת הסועדים ומספר הסועדים בכל ארוחה (DESIGN §5.17). רק שני השדות האלה
 * נכתבים, כדי לא לדרוס הגדרות אחרות שנשמרות באותו זמן.
 */
export async function saveDiners(
  plannerId: string,
  { diners, mealDiners }: DinersChange,
): Promise<void> {
  await updateDoc(doc(getDb(), 'planners', plannerId), {
    'settings.diners': diners,
    'settings.mealDiners': mealDiners,
    updatedAt: serverTimestamp(),
  })
}
