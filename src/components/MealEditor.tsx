import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react'
import { saveMeal } from '../data/days'
import type { FoodWithId } from '../data/foods'
import {
  LIMITS,
  type MealEntry,
  type MealItem,
  type MealTemplates,
  type Day,
  type MealType,
} from '../data/types'
import { he } from '../i18n/he'
import { RecipeLink } from './RecipeLink'
import type { ISODate } from '../week/dates'
import { loadUsage } from '../recommend/history'
import { recommendMeal, templateFor, type Usage } from '../recommend/recommend'
import { formatDayTitle } from '../week/format'
import { suggestFoods, withCurrentFood } from '../week/meals'
import { Modal } from './Modal'
import { writeOrQueue } from '../net/offline'
import { pushUndo, snapshotOf } from '../shortcuts/undo'
import { defaultServings, leftoverItem, leftoversFor, plannedServings } from '../week/leftovers'
import { weekdayName } from '../week/format'

type Props = {
  plannerId: string
  uid: string
  date: ISODate
  mealType: MealType
  entry?: MealEntry
  foods: FoodWithId[]
  defaultDiners: number
  templates?: MealTemplates
  kosherSeparation: boolean
  /** הימים הטעונים סביב התאריך, לחישוב שאריות (DESIGN §5.4) */
  days: Day[]
  onClose: () => void
}

const NOTE_MAX = 200
const ITEMS_MAX = 30

export function MealEditor({
  plannerId,
  uid,
  date,
  mealType,
  entry,
  foods,
  defaultDiners,
  templates,
  kosherSeparation,
  days,
  onClose,
}: Props) {
  const [items, setItems] = useState<MealItem[]>(() => withCurrentFood(entry?.items ?? [], foods))
  const [diners, setDiners] = useState(String(entry?.diners ?? defaultDiners))
  const [skipped, setSkipped] = useState(Boolean(entry?.skipped))
  const [note, setNote] = useState(entry?.note ?? '')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  // המלצה (DESIGN §5.3): פריטים נעולים נשארים בהגרלה מחדש
  const [locked, setLocked] = useState<Set<string>>(() => new Set())
  const [usage, setUsage] = useState<Usage>()
  const [recommending, setRecommending] = useState(false)
  const [recommended, setRecommended] = useState(false)
  const [noMatch, setNoMatch] = useState(false)

  const suggestions = useMemo(() => {
    if (!search.trim()) return []
    const usedIds = items.flatMap((i) => (i.foodId ? [i.foodId] : []))
    return suggestFoods(foods, mealType, search, usedIds, 6)
  }, [foods, mealType, search, items])
  const leftovers = useMemo(
    () => leftoversFor({ date, mealType }, days, foods, items),
    [date, mealType, days, foods, items],
  )
  const foodById = useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods])
  const kosherClash = useMemo(() => {
    if (!kosherSeparation) return false
    const byId = new Map(foods.map((f) => [f.id, f]))
    const kinds = new Set(items.map((i) => (i.foodId ? byId.get(i.foodId)?.kosherType : undefined)))
    return kinds.has('meat') && kinds.has('dairy')
  }, [kosherSeparation, foods, items])
  const trimmedSearch = search.trim().replace(/\s+/g, ' ')
  const exactMatch = suggestions.some((f) => f.name === trimmedSearch)

  const dinersNumber = Number(diners)
  const dinersValid =
    Number.isInteger(dinersNumber) &&
    dinersNumber >= LIMITS.dinersMin &&
    dinersNumber <= LIMITS.dinersMax

  const addItem = (item: MealItem) => {
    if (items.length >= ITEMS_MAX) return
    setItems((list) => [...list, item])
    setSearch('')
  }

  const currentDiners = dinersValid ? dinersNumber : defaultDiners

  // v1.2.0: מנות הן תמיד מספר. ברירת המחדל: כמה שיוצא מהמאכל, אחרת כמספר הסועדים
  const addFood = (food: FoodWithId) =>
    addItem({
      foodId: food.id,
      name: food.name,
      categories: food.categories,
      servings: defaultServings(food, currentDiners),
    })

  const addFree = () => {
    if (!trimmedSearch || trimmedSearch.length > 100) return
    addItem({ name: trimmedSearch, categories: ['other'], servings: currentDiners })
  }

  // שינוי מספר הסועדים מעדכן פריטים שהמנות שלהם היו כמספר הסועדים הקודם
  const changeDiners = (value: string) => {
    const next = Number(value)
    const prev = currentDiners
    setDiners(value)
    if (!Number.isInteger(next) || next < LIMITS.dinersMin || next > LIMITS.dinersMax) return
    setItems((list) =>
      list.map((item) =>
        !item.leftoverFrom && plannedServings(item, foodById.get(item.foodId ?? ''), prev) === prev
          ? { ...item, servings: next }
          : item,
      ),
    )
  }

  const handleSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    if (suggestions.length > 0) addFood(suggestions[0])
    else addFree()
  }

  const setServings = (index: number, value: string) => {
    const n = Number(value)
    setItems((list) =>
      list.map((item, i) => {
        if (i !== index) return item
        const { servings: _old, ...rest } = item
        return value && Number.isInteger(n) && n >= 1 && n <= 99 ? { ...rest, servings: n } : rest
      }),
    )
  }

  /** עודף שיישאר, או מחסור שצריך להשלים במאכל אחר */
  const servingsNote = (item: MealItem): string | undefined => {
    const n =
      item.servings ??
      (item.leftoverFrom
        ? currentDiners
        : plannedServings(item, foodById.get(item.foodId ?? ''), currentDiners))
    if (n < currentDiners) return he.mealEditor.servingsShort(currentDiners - n)
    if (n > currentDiners && item.foodId && !item.leftoverFrom)
      return he.mealEditor.servingsExtra(n - currentDiners)
    return undefined
  }

  const itemKey = (item: MealItem) => item.foodId ?? `free:${item.name}`

  const toggleLock = (item: MealItem) =>
    setLocked((set) => {
      const next = new Set(set)
      if (next.has(itemKey(item))) next.delete(itemKey(item))
      else next.add(itemKey(item))
      return next
    })

  const recommend = async () => {
    setRecommending(true)
    setFailed(false)
    try {
      const history = usage ?? (await loadUsage(plannerId, [{ date, mealType }]))
      setUsage(history)
      const keep = items.filter((i) => locked.has(itemKey(i)))
      const next = recommendMeal({
        foods,
        mealType,
        date,
        template: templateFor(templates, mealType),
        usage: history,
        kosherSeparation,
        rng: Math.random,
        locked: keep,
        leftovers: leftoversFor({ date, mealType }, days, foods, keep),
        diners: dinersValid ? dinersNumber : defaultDiners,
      })
      setItems(next)
      setNoMatch(next.length === keep.length)
      setRecommended(true)
    } catch (error) {
      console.error(error)
      setFailed(true)
    } finally {
      setRecommending(false)
    }
  }

  const persist = async (next: MealEntry | null) => {
    setBusy(true)
    setFailed(false)
    try {
      const before = snapshotOf(days, [date])
      await writeOrQueue(saveMeal(plannerId, uid, date, mealType, next))
      pushUndo({ kind: 'meal', plannerId, uid, days: before })
      onClose()
    } catch (error) {
      console.error(error)
      setFailed(true)
      setBusy(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmedNote = note.trim().slice(0, NOTE_MAX)
    if (skipped) {
      // ארוחה לא רלוונטית: בלי פריטים, ולא מקבלת המלצה
      void persist({
        items: [],
        diners: currentDiners,
        source: 'manual',
        skipped: true,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      })
      return
    }
    if (!dinersValid) return
    if (items.length === 0 && !trimmedNote) {
      // ארוחה ריקה: מוחקים אם הייתה, אחרת אין מה לשמור
      if (entry) void persist(null)
      else onClose()
      return
    }
    void persist({
      // ארוחות ישנות: ממלאים את המנות שחסרות, כדי שתמיד יהיה מספר
      items: items.map((item) =>
        item.servings
          ? item
          : {
              ...item,
              servings: item.leftoverFrom
                ? dinersNumber
                : plannedServings(item, foodById.get(item.foodId ?? ''), dinersNumber),
            },
      ),
      diners: dinersNumber,
      source: recommended ? 'recommended' : (entry?.source ?? 'manual'),
      ...(trimmedNote ? { note: trimmedNote } : {}),
      ...(entry?.serveTime ? { serveTime: entry.serveTime } : {}),
    })
  }

  return (
    <Modal
      open
      title={he.mealEditor.title(he.mealTypes[mealType], formatDayTitle(date))}
      onClose={onClose}
      width={32}
      footer={
        <>
          <button
            type="submit"
            form="meal-editor"
            className="button-primary"
            disabled={busy || (!skipped && !dinersValid)}
          >
            {busy ? he.mealEditor.saving : he.mealEditor.save}
          </button>
          <button type="button" className="button-secondary" onClick={onClose}>
            {he.modal.cancel}
          </button>
          {entry && (
            <button
              type="button"
              className="button-secondary push-end"
              disabled={busy}
              onClick={() => persist(null)}
            >
              {he.mealEditor.clear}
            </button>
          )}
        </>
      }
    >
      <form id="meal-editor" className="form" onSubmit={handleSubmit}>
        <fieldset disabled={busy}>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={skipped}
              onChange={(e) => setSkipped(e.target.checked)}
            />
            <span>
              {he.mealEditor.skipped}
              <small className="muted block">{he.mealEditor.skippedHint}</small>
            </span>
          </label>

          {!skipped && (
            <>
              <div className="field">
                <div className="field-title-row">
                  <span>{he.mealEditor.items}</span>
                  <button
                    type="button"
                    className="button-secondary small"
                    disabled={recommending}
                    onClick={recommend}
                  >
                    {recommending
                      ? he.mealEditor.recommending
                      : items.length === 0
                        ? he.mealEditor.recommend
                        : he.mealEditor.reroll}
                  </button>
                </div>
                {noMatch && <p className="muted small">{he.mealEditor.noMatch}</p>}
                {items.length === 0 ? (
                  <p className="muted small">{he.mealEditor.noItems}</p>
                ) : (
                  <ul className="meal-items">
                    {items.map((item, index) => (
                      <li key={`${item.foodId ?? item.name}-${index}`}>
                        <span className="meal-item-name">
                          {item.name}
                          {!item.foodId && <span className="tag">{he.mealEditor.freeItem}</span>}
                          {item.leftoverFrom && (
                            <span className="tag">{he.mealEditor.leftoverTag}</span>
                          )}
                          {(() => {
                            const recipe = item.foodId
                              ? foodById.get(item.foodId)?.recipe
                              : undefined
                            return recipe ? <RecipeLink recipe={recipe} /> : null
                          })()}
                        </span>
                        <label className="servings">
                          <span className="visually-hidden">{he.mealEditor.servings}</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={99}
                            title={he.mealEditor.servingsHint}
                            value={
                              item.servings ??
                              (item.leftoverFrom
                                ? currentDiners
                                : plannedServings(
                                    item,
                                    foodById.get(item.foodId ?? ''),
                                    currentDiners,
                                  ))
                            }
                            onChange={(e) => setServings(index, e.target.value)}
                          />
                        </label>
                        {servingsNote(item) && (
                          <small className="servings-note muted">{servingsNote(item)}</small>
                        )}
                        <button
                          type="button"
                          className={
                            locked.has(itemKey(item)) ? 'icon-button lock on' : 'icon-button lock'
                          }
                          aria-label={he.mealEditor.lock(item.name)}
                          aria-pressed={locked.has(itemKey(item))}
                          title={he.mealEditor.lockHint}
                          onClick={() => toggleLock(item)}
                        >
                          {locked.has(itemKey(item)) ? '🔒' : '🔓'}
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={he.mealEditor.remove(item.name)}
                          onClick={() => setItems((list) => list.filter((_, i) => i !== index))}
                        >
                          ✕
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="muted small">{he.mealEditor.servingsHint}</p>
                {kosherClash && (
                  <p className="warning" role="status">
                    {he.mealEditor.kosherClash}
                  </p>
                )}
              </div>

              {leftovers.length > 0 && (
                <div className="field leftovers">
                  <span>{he.mealEditor.leftoversTitle}</span>
                  <ul className="chip-row">
                    {leftovers.map((l) => (
                      <li key={`${l.foodId}@${l.from}`}>
                        <button
                          type="button"
                          className="chip"
                          onClick={() =>
                            addItem(leftoverItem(l, dinersValid ? dinersNumber : defaultDiners))
                          }
                        >
                          + {he.mealEditor.leftoverOption(l.name, weekdayName(l.from), l.servings)}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="field combobox">
                <input
                  type="search"
                  value={search}
                  placeholder={he.mealEditor.search}
                  aria-label={he.mealEditor.search}
                  data-autofocus
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleSearchKey}
                />
                {trimmedSearch && (
                  <ul className="suggestions" role="listbox">
                    {suggestions.map((food) => (
                      <li key={food.id}>
                        <button type="button" onClick={() => addFood(food)}>
                          {food.favorite && <span aria-hidden>★ </span>}
                          {food.name}
                          <span className="muted small">
                            {' '}
                            · {food.categories.map((c) => he.categories[c]).join(', ')}
                          </span>
                        </button>
                      </li>
                    ))}
                    {!exactMatch && (
                      <li>
                        <button type="button" className="free" onClick={addFree}>
                          {he.mealEditor.addFree(trimmedSearch)}
                        </button>
                      </li>
                    )}
                  </ul>
                )}
              </div>

              <label className="field">
                <span>{he.mealEditor.diners}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={LIMITS.dinersMin}
                  max={LIMITS.dinersMax}
                  value={diners}
                  onChange={(e) => changeDiners(e.target.value)}
                  aria-invalid={!dinersValid}
                />
                {!dinersValid && (
                  <small className="error">
                    {he.settings.invalidDiners(LIMITS.dinersMin, LIMITS.dinersMax)}
                  </small>
                )}
              </label>
            </>
          )}

          <label className="field">
            <span>{he.mealEditor.note}</span>
            <input
              type="text"
              value={note}
              maxLength={NOTE_MAX}
              placeholder={he.mealEditor.notePlaceholder}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          {failed && (
            <p className="error" role="alert">
              {he.mealEditor.error}
            </p>
          )}
        </fieldset>
      </form>
    </Modal>
  )
}
