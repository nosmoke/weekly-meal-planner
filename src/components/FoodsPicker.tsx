import type { FoodWithId } from '../data/foods'
import { CATEGORIES, type Category } from '../data/types'
import { normalizeName } from '../foods/exchange'
import { he } from '../i18n/he'

const FOOD_NAME_MAX = 100

export type PickerLabels = {
  legend: string
  hint: string
  search: string
  remove: (name: string) => string
}

/**
 * רשימת מאכלים מהמאגר: הנבחרים כצ'יפים להסרה, וחיפוש להוספה. v2.8.0: ברוטב, עם מה הוא
 * הולך (DESIGN §5.11). v2.15.0: במנה, השדרוגים שלה (DESIGN §5.13).
 * v2.23.0: המאכלים של מגבלה משותפת (DESIGN §5.16)
 */
export function FoodsPicker({
  self,
  allFoods,
  selected,
  onChange,
  search,
  onSearch,
  labels,
  allow,
  max,
  onCreate,
}: {
  self?: string
  allFoods: FoodWithId[]
  selected: string[]
  onChange: (ids: string[]) => void
  search: string
  onSearch: (text: string) => void
  labels: PickerLabels
  allow: (food: FoodWithId) => boolean
  max: number
  /** v2.16.0: יצירת מאכל חדש בשם שהוקלד, כשאין מאכל בשם הזה */
  onCreate?: (name: string, category: Category) => void
}) {
  const byId = new Map(allFoods.map((f) => [f.id, f]))
  const term = normalizeName(search)
  const matches = term
    ? allFoods
        .filter(
          (f) =>
            f.id !== self &&
            !f.archived &&
            allow(f) &&
            !selected.includes(f.id) &&
            normalizeName(f.name).includes(term),
        )
        .slice(0, 6)
    : []
  const typed = search.trim().replace(/\s+/g, ' ')
  const canCreate =
    onCreate &&
    typed.length > 0 &&
    typed.length <= FOOD_NAME_MAX &&
    !allFoods.some((f) => normalizeName(f.name) === normalizeName(typed))
  return (
    <fieldset className="field pairs-fields">
      <legend>{labels.legend}</legend>
      {selected.length > 0 ? (
        <ul className="chip-row">
          {selected.flatMap((id) => {
            const f = byId.get(id)
            return f
              ? [
                  <li key={id}>
                    <button
                      type="button"
                      className="chip selected"
                      aria-label={labels.remove(f.name)}
                      onClick={() => onChange(selected.filter((s) => s !== id))}
                    >
                      {f.name} ✕
                    </button>
                  </li>,
                ]
              : []
          })}
        </ul>
      ) : (
        <small className="muted">{labels.hint}</small>
      )}
      {selected.length < max && (
        <input
          type="search"
          value={search}
          placeholder={labels.search}
          aria-label={labels.search}
          onChange={(e) => onSearch(e.target.value)}
        />
      )}
      {matches.length > 0 && (
        <ul className="chip-row">
          {matches.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                className="chip"
                onClick={() => {
                  onChange([...selected, f.id])
                  onSearch('')
                }}
              >
                + {f.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {canCreate && selected.length < max && (
        <div className="field">
          <small>{he.upgrades.create(typed)}</small>
          <ul className="chip-row" aria-label={he.upgrades.createAs}>
            {CATEGORIES.filter((c) => c !== 'sauce').map((c) => (
              <li key={c}>
                <button type="button" className="chip" onClick={() => onCreate(typed, c)}>
                  + {he.categories[c]}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </fieldset>
  )
}
