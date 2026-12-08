import { loadDays } from '../data/days'
import { historyRange, usageFromDays, type PlanTarget, type Usage } from './recommend'

/** טוען את ההיסטוריה שרלוונטית לארוחות שממליצים עליהן. */
export async function loadUsage(plannerId: string, targets: PlanTarget[]): Promise<Usage> {
  if (targets.length === 0) return new Map()
  const { from, to } = historyRange(targets.map((t) => t.date))
  return usageFromDays(await loadDays(plannerId, from, to), targets)
}
