import type { Diner, MealItem } from '../data/types'
import { he } from '../i18n/he'
import { eatersTotal, guestsLeftOut, leftOut, type Eaters } from './diners'

export function dinerNames(ids: readonly string[], diners: readonly Diner[]): string[] {
  return diners.filter((d) => ids.includes(d.id)).map((d) => d.name)
}

/** "גיא, דנה +2", "כולם", או "4 סועדים" כשידוע רק המספר */
export function eatersLabel(eaters: Eaters, diners: readonly Diner[] = []): string {
  if (eatersTotal(eaters) === 0) return he.diners.nobody
  if (eaters.ids.length === 0) return he.week.dinersBadge(eaters.guests)
  const names =
    diners.length > 1 && eaters.ids.length === diners.length
      ? he.diners.everyone
      : dinerNames(eaters.ids, diners).join(', ')
  return eaters.guests > 0 ? `${names} +${eaters.guests}` : names
}

/** במנה שפוצלה: "לגיא, דנה". פריט לכל הסועדים: undefined */
export function itemForLabel(
  item: Pick<MealItem, 'dinerIds' | 'guests'>,
  diners: readonly Diner[] = [],
): string | undefined {
  if (!item.dinerIds) return undefined
  const names = dinerNames(item.dinerIds, diners)
  const all = [...names, ...(item.guests ? [he.diners.guestCount(item.guests)] : [])]
  return all.length > 0 ? he.diners.forWhom(all.join(', ')) : undefined
}

/** מי נשאר בלי מאכל במנה שפוצלה: שמות, ואורחים */
export function leftOutNames(
  items: readonly MealItem[],
  eaters: Eaters,
  diners: readonly Diner[] = [],
): string[] {
  const guests = guestsLeftOut(items, eaters.guests)
  return [
    ...dinerNames(leftOut(items, eaters.ids), diners),
    ...(guests > 0 ? [he.diners.guestCount(guests)] : []),
  ]
}
