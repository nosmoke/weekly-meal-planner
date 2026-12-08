import type { PlannerWithId } from '../data/types'

/** הלוח הפעיל: זה שבפרופיל, ואם הוא כבר לא זמין (למשל הוסרתי ממנו), הראשון ברשימה. */
export function pickPlanner(
  planners: PlannerWithId[],
  preferredId: string | undefined,
): PlannerWithId | undefined {
  return planners.find((p) => p.id === preferredId) ?? planners[0]
}
