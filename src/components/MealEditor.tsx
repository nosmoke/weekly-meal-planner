import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { saveMeal } from '../data/days'
import { createFood, type FoodWithId } from '../data/foods'
import {
  LIMITS,
  TIME_LEVELS,
  type TimeLevel,
  type MealEntry,
  type MealItem,
  type MealTemplates,
  type Day,
  type MealType,
  type Category,
  type PlannerSettings,
  dinersFor,
  visibleMealTypes,
  type WeekDay,
} from '../data/types'
import { allowedOn, daysLabel, preparedFor, prepMealsLabel, usesOven } from '../foods/limits'
import { eatenIn, eatenNextTo, eatenSameDay } from '../foods/sameDay'
import { reachedLabel, reachedWeekLimit, servedIn, type WeekLimitWithId } from '../foods/weekLimits'
import { he } from '../i18n/he'
import { RecipeLink } from './RecipeLink'
import type { ISODate } from '../week/dates'
import { loadUsage } from '../recommend/history'
import { recommendMeal, templateFor, type Usage } from '../recommend/recommend'
import { formatDayTitle } from '../week/format'
import { withCurrentFood } from '../week/meals'
import { totalMinutes } from '../prep/prep'
import { Modal } from './Modal'
import { writeOrQueue } from '../net/offline'
import { pushUndo, snapshotOf } from '../shortcuts/undo'
import {
  defaultServings,
  leftoverItem,
  leftoversFor,
  missingServings,
  plannedServings,
} from '../week/leftovers'
import { weekdayName } from '../week/format'
import { CATEGORY_ICONS, neededCategories, recentFoods, searchFoods } from '../search/foodSearch'
import { DEFAULT_SERVE_TIMES, advanceFor, formatTime, planSchedule } from '../prep/prep'
import {
  defaultEaters,
  eatersFields,
  eatersOf,
  eatersTotal,
  groupSize,
  guestsLeftOut,
  leftOut,
  likedByAll,
  likes,
  reassignSplits,
  sameEaters,
  setItemEaters,
  type Eaters,
} from '../diners/diners'
import { dinerNames, itemForLabel, leftOutNames } from '../diners/labels'
import { EatersPicker } from './EatersPicker'
import { ANY_COOK, type CookOption } from '../cooks/cooks'
import { pairingSuggestions } from '../sauces/sauces'
import { upgradeSuggestions } from '../upgrades/upgrades'
import { isAvailable, type AvailableMeat } from '../meat/meat'

type Props = {
  plannerId: string
  uid: string
  date: ISODate
  mealType: MealType
  entry?: MealEntry
  foods: FoodWithId[]
  /** הגדרות הלוח, למי אוכל בארוחה (DESIGN §5.17) */
  settings: PlannerSettings
  templates?: MealTemplates
  /** הימים הטעונים סביב התאריך, לחישוב שאריות (DESIGN §5.4) */
  days: Day[]
  /** v2.22.0: עד כמה דקות מכינים מאכל בכל רמת זמן. undefined: בלי הגבלה */
  maxMinutesFor: (level: TimeLevel) => number | undefined
  /** v2.22.0: כמה זמן יש כשלא נקבע אחרת בארוחה: לפי היום והגדרות הלוח */
  defaultTime?: TimeLevel
  /** v1.10.0: חברי הלוח, לבחירת מבשל, והמבשל הקבוע של הארוחה ביום הזה (DESIGN §5.8) */
  cooks?: CookOption[]
  defaultCook?: string
  /** v2.21.0: הבשר שזמין השבוע (DESIGN §5.15) */
  availableMeat?: AvailableMeat
  /** v2.23.0: היום שבו מתחיל השבוע, לספירת הפעמים בשבוע (DESIGN §5.16) */
  weekStartDay?: WeekDay
  weekLimits?: readonly WeekLimitWithId[]
  /** v2.20.0: סוג הארוחה הזה בלי תנור, לפי הגדרות הלוח (DESIGN §5.14) */
  defaultNoOven?: boolean
  /** v2.7.0: היום נעול: רואים את הארוחה, בלי לשנות ובלי תיבות להוספת אוכל */
  readOnly?: boolean
  onClose: () => void
}

const NOTE_MAX = 200
const NO_LIMITS: readonly WeekLimitWithId[] = []
const ITEMS_MAX = 30

export function MealEditor({
  plannerId,
  uid,
  date,
  mealType,
  entry,
  foods,
  settings,
  templates,
  days,
  maxMinutesFor,
  defaultTime = 'normal',
  cooks = [],
  defaultCook,
  availableMeat = null,
  weekStartDay = 0,
  weekLimits = NO_LIMITS,
  defaultNoOven = false,
  readOnly = false,
  onClose,
}: Props) {
  const [items, setItems] = useState<MealItem[]>(() => withCurrentFood(entry?.items ?? [], foods))
  const defaultDiners = Math.max(LIMITS.dinersMin, dinersFor(settings, mealType))
  const [diners, setDiners] = useState(String(entry?.diners ?? defaultDiners))
  // v2.24.0: מי אוכל, בלוח עם רשימת סועדים (DESIGN §5.17). בלי רשימה: רק המספר למעלה
  const dinersList = useMemo(() => settings.diners ?? [], [settings.diners])
  const named = dinersList.length > 0
  const [eaters, setEaters] = useState<Eaters>(() => eatersOf(entry, settings, mealType))
  // ארוחה ששמור בה רק מספר: כל שם שמסמנים מחליף סועד אחד בלי שם
  const countOnly = named && entry !== undefined && !entry.dinerIds
  const eaterIds = useMemo(() => (named ? eaters.ids : []), [named, eaters.ids])
  const [whoItem, setWhoItem] = useState<number>()
  const [skipped, setSkipped] = useState(Boolean(entry?.skipped))
  const [note, setNote] = useState(entry?.note ?? '')
  // שעת הגשה ולוח זמנים (DESIGN §5.5, v1.7.0)
  const [serveTime, setServeTime] = useState(entry?.serveTime ?? DEFAULT_SERVE_TIMES[mealType])
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  // המלצה (DESIGN §5.3): פריטים נעולים נשארים בהגרלה מחדש
  const [locked, setLocked] = useState<Set<string>>(() => new Set())
  const [usage, setUsage] = useState<Usage>()
  const [recommending, setRecommending] = useState(false)
  const [recommended, setRecommended] = useState(false)
  const [noMatch, setNoMatch] = useState(false)
  // מי מבשל: ריק = ברירת המחדל, ANY_COOK = לא משנה
  const [cook, setCook] = useState(entry?.cook ?? '')
  const [cookGap, setCookGap] = useState(false)
  const activeCook = cook === ANY_COOK ? undefined : cook || defaultCook
  const nameOf = (id: string) => cooks.find((c) => c.id === id)?.name ?? '?'

  // v2.20.0: בלי תנור, ומאכלים שמכינים רק בחלק מהימים (DESIGN §5.14). v2.21.0: ובשר שזמין
  // השבוע (§5.15)
  const [noOven, setNoOven] = useState(entry?.noOven ?? defaultNoOven)
  // v2.23.0: מאכל שכבר מכינים כמספר הפעמים שמותר בשבוע, בלי הארוחה הזו (DESIGN §5.16)
  const week = useMemo(
    () => ({ served: servedIn(days), weekStartDay, limits: weekLimits }),
    [days, weekStartDay, weekLimits],
  )
  const weekReached = useCallback(
    (food: FoodWithId) => reachedWeekLimit(food, { date, mealType }, week),
    [date, mealType, week],
  )
  // v2.26.0: מאכל שכבר בארוחה אחרת באותו יום (DESIGN §5.19)
  const eaten = useMemo(() => eatenIn(days, visibleMealTypes(settings)), [days, settings])
  const sameDay = useCallback(
    (foodId: string) => eatenSameDay(eaten, foodId, { date, mealType }),
    [eaten, date, mealType],
  )
  // v2.22.0: כמה זמן יש לארוחה הזו (DESIGN §5.5)
  const [time, setTime] = useState<TimeLevel>(entry?.time ?? defaultTime)
  const suits = useCallback(
    (food: FoodWithId) =>
      allowedOn(food, date) &&
      preparedFor(food, mealType) &&
      !(noOven && usesOven(food)) &&
      isAvailable(food, availableMeat) &&
      likedByAll(food, eaterIds) &&
      !weekReached(food) &&
      !sameDay(food.id),
    [date, mealType, noOven, availableMeat, eaterIds, weekReached, sameDay],
  )

  // חיפוש חכם (DESIGN §5.7, v1.9.0)
  const [chip, setChip] = useState<Category>()
  const [created, setCreated] = useState<FoodWithId[]>([])
  const allFoods = useMemo(
    () => [...foods, ...created.filter((c) => !foods.some((f) => f.id === c.id))],
    [foods, created],
  )
  const template = useMemo(() => templateFor(templates, mealType), [templates, mealType])
  const needed = useMemo(() => neededCategories(template, items), [template, items])
  const chipOptions = useMemo(() => {
    const fromTemplate = template.flatMap((s) => s.categories)
    return [...new Set([...needed, ...fromTemplate])]
  }, [needed, template])
  const usedIds = useMemo(() => items.flatMap((i) => (i.foodId ? [i.foodId] : [])), [items])
  const results = useMemo(
    () =>
      searchFoods({
        foods: allFoods,
        mealType,
        search,
        excludeIds: usedIds,
        needed,
        category: chip,
        usage,
        date,
        limit: 6,
        suits,
      }),
    [allFoods, mealType, search, usedIds, needed, chip, usage, date, suits],
  )
  const suggestions = results.map((r) => r.food)
  const recent = useMemo(
    () => (search.trim() ? [] : recentFoods(allFoods.filter(suits), usage, date, usedIds, 6)),
    [allFoods, usage, date, usedIds, search, suits],
  )
  // ההיסטוריה נטענת פעם אחת, להצעות ול"אחרונים"
  useEffect(() => {
    let active = true
    loadUsage(plannerId, [{ date, mealType }])
      .then((u) => active && setUsage((prev) => prev ?? u))
      .catch(console.error)
    return () => {
      active = false
    }
  }, [plannerId, date, mealType])
  const leftovers = useMemo(
    () => leftoversFor({ date, mealType }, days, foods, items),
    [date, mealType, days, foods, items],
  )
  const foodById = useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods])
  // v2.8.0: רטבים למאכלים שבארוחה, ומאכלים לרוטב שבה (DESIGN §5.11). שאריות מוצעות למעלה
  // v2.15.0: שדרוגים למנות שבארוחה, גם כשהן שאריות (DESIGN §5.13)
  const upgrades = useMemo(() => {
    const offered = new Set(leftovers.map((l) => l.foodId))
    return upgradeSuggestions(items, allFoods)
      .filter((f) => !offered.has(f.id) && suits(f))
      .slice(0, 6)
  }, [items, allFoods, leftovers, suits])
  const pairings = useMemo(() => {
    const offered = new Set([...leftovers.map((l) => l.foodId), ...upgrades.map((f) => f.id)])
    return pairingSuggestions(items, allFoods, mealType)
      .filter((f) => !offered.has(f.id) && suits(f))
      .slice(0, 6)
  }, [items, allFoods, mealType, leftovers, upgrades, suits])
  const trimmedSearch = search.trim().replace(/\s+/g, ' ')
  const exactMatch = suggestions.some((f) => f.name === trimmedSearch)

  // מאכלים עם זמני הכנה, ללוח הזמנים. שאריות כבר מוכנות
  const dishes = items.flatMap((item) => {
    const prep = item.leftoverFrom ? undefined : foodById.get(item.foodId ?? '')?.prep
    return prep ? [{ name: item.name, prep }] : []
  })

  const dinersNumber = named ? eatersTotal(eaters) : Number(diners)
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

  // v2.17.0: כמה חסר מהסוג הזה בארוחה, כשמאכלים מהסוג כבר מכסים חלק מהסועדים
  const missingOf = (categories: readonly string[]) =>
    missingServings(
      categories,
      items.map((item) => ({ categories: item.categories, servings: servingsOf(item) })),
      currentDiners,
    )

  // v1.2.0: מנות הן תמיד מספר. ברירת המחדל: כמה שיוצא מהמאכל, אחרת כמה שחסר מהסוג
  // שלו (v2.17.0), אחרת כמספר הסועדים
  /** מי נשאר בלי מאכל במנה שפוצלה */
  const withoutDish = named ? leftOutNames(items, eaters, dinersList) : []

  const addFood = (food: FoodWithId) => {
    // v2.24.0: במנה שפוצלה ויש סועדים בלי מאכל, המאכל החדש הוא בשבילם (DESIGN §5.18)
    const same = items.filter((i) => i.categories.some((c) => food.categories.includes(c)))
    const waiting = leftOut(same, eaterIds)
    const guests = named ? guestsLeftOut(same, eaters.guests) : 0
    addItem({
      foodId: food.id,
      name: food.name,
      categories: food.categories,
      ...(waiting.length + guests > 0
        ? {
            servings: defaultServings(food, waiting.length + guests),
            dinerIds: waiting,
            ...(guests > 0 && { guests }),
          }
        : { servings: defaultServings(food, currentDiners, missingOf(food.categories)) }),
    })
  }

  const addFree = () => {
    if (!trimmedSearch || trimmedSearch.length > 100) return
    addItem({
      name: trimmedSearch,
      categories: ['other'],
      servings: missingOf(['other']) ?? currentDiners,
    })
  }

  // מאכל חדש במאגר, בלי לצאת מהארוחה: הסוג מהצ'יפ, או מה שהכי חסר
  const createAndAdd = () => {
    if (!trimmedSearch || trimmedSearch.length > 100) return
    const { food, saved } = createFood(plannerId, uid, {
      name: trimmedSearch,
      categories: [chip ?? needed[0] ?? 'other'],
      mealTypes: [mealType],
    })
    saved.catch(console.error)
    setCreated((list) => [...list, food])
    addFood(food)
  }

  // שינוי מספר הסועדים מעדכן פריטים שהמנות שלהם היו כמספר הסועדים הקודם
  const updateServings = (prev: number, next: number) => {
    if (!Number.isInteger(next) || next < LIMITS.dinersMin || next > LIMITS.dinersMax) return
    setItems((list) =>
      list.map((item) =>
        !item.leftoverFrom &&
        !item.dinerIds &&
        plannedServings(item, foodById.get(item.foodId ?? ''), prev) === prev
          ? { ...item, servings: next }
          : item,
      ),
    )
  }
  const changeDiners = (value: string) => {
    setDiners(value)
    updateServings(currentDiners, Number(value))
  }
  const changeEaters = (chosen: Eaters) => {
    const next =
      countOnly && chosen.ids.length > eaters.ids.length
        ? { ...chosen, guests: Math.max(0, chosen.guests - 1) }
        : chosen
    setEaters(next)
    setWhoItem(undefined)
    if (eatersTotal(next) === 0) return
    setItems((list) => reassignSplits(list, eaters, next, foodById))
    updateServings(currentDiners, eatersTotal(next))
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

  const servingsOf = (item: MealItem) =>
    item.servings ??
    (item.leftoverFrom
      ? groupSize(item, currentDiners)
      : plannedServings(item, foodById.get(item.foodId ?? ''), groupSize(item, currentDiners)))

  /**
   * עודף שיישאר, או מחסור שצריך להשלים במאכל אחר. v2.6.0: המחסור נספר לפי סוג המאכל
   * בכל הארוחה: נקניקיות למנה אחת וטונה לשתיים הן שלוש מנות חלבון. הוא מוצג פעם אחת,
   * בפריט האחרון מהסוג הזה.
   */
  const servingsNote = (item: MealItem, index: number): string | undefined => {
    const n = servingsOf(item)
    const shared = (other: MealItem, category: string) =>
      other.categories.some((c) => c === category)
    const best = item.categories
      .map((category) => ({
        category,
        total: items.reduce(
          (sum, other) => sum + (shared(other, category) ? servingsOf(other) : 0),
          0,
        ),
      }))
      .sort((a, b) => b.total - a.total)[0]
    const total = best?.total ?? n
    const last = best
      ? items.findLastIndex((other) => shared(other, best.category)) === index
      : true
    if (total < currentDiners)
      return last ? he.mealEditor.servingsShort(currentDiners - total) : undefined
    const eating = groupSize(item, currentDiners)
    if (n > eating && item.foodId && !item.leftoverFrom)
      return he.mealEditor.servingsExtra(n - eating)
    return undefined
  }

  /** v2.20.0: למה המאכל לא מתאים לארוחה הזו. רק הערה: מה שמוסיפים ידנית נשאר */
  const limitNote = (
    food: FoodWithId | undefined,
    ids: readonly string[] = eaterIds,
  ): string | undefined => {
    if (!food) return undefined
    const dislikes = ids.filter((id) => !likes(food, id))
    if (dislikes.length > 0) return he.diners.notFor(dinerNames(dislikes, dinersList).join(', '))
    if (!isAvailable(food, availableMeat)) return he.meat.unavailable
    if (!allowedOn(food, date)) return daysLabel(food)
    if (!preparedFor(food, mealType)) return prepMealsLabel(food)
    if (noOven && usesOven(food)) return he.limits.needsOven
    const reached = weekReached(food)
    if (reached) return reachedLabel(reached)
    return sameDay(food.id) ? he.limits.sameDay : undefined
  }

  const itemNote = (item: MealItem): string | undefined =>
    item.leftoverFrom ? undefined : limitNote(foodById.get(item.foodId ?? ''), item.dinerIds)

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
        rng: Math.random,
        locked: keep,
        leftovers: leftoversFor({ date, mealType }, days, foods, keep),
        diners: dinersValid ? dinersNumber : defaultDiners,
        dinerIds: eaterIds,
        maxMinutes: maxMinutesFor(time),
        cook: activeCook,
        availableMeat,
        weekMaxReached: (food) => weekReached(food) !== undefined,
        sameDay,
        nextDay: (id) => eatenNextTo(eaten, id, date),
        noOven,
      })
      setItems(next)
      setNoMatch(next.length === keep.length && !activeCook)
      setCookGap(
        Boolean(activeCook) && neededCategories(templateFor(templates, mealType), next).length > 0,
      )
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
    if (readOnly) return
    const trimmedNote = note.trim().slice(0, NOTE_MAX)
    if (skipped) {
      // ארוחה לא רלוונטית: בלי פריטים, ולא מקבלת המלצה
      void persist({
        items: [],
        ...(named ? eatersFields(eaters, settings) : { diners: currentDiners }),
        source: 'manual',
        skipped: true,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      })
      return
    }
    if (!dinersValid) return
    if (
      items.length === 0 &&
      !trimmedNote &&
      !cook &&
      noOven === defaultNoOven &&
      time === defaultTime &&
      (!named || sameEaters(eaters, defaultEaters(settings, mealType)))
    ) {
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
                ? groupSize(item, dinersNumber)
                : plannedServings(
                    item,
                    foodById.get(item.foodId ?? ''),
                    groupSize(item, dinersNumber),
                  ),
            },
      ),
      ...(named ? eatersFields(eaters, settings) : { diners: dinersNumber }),
      source: recommended ? 'recommended' : (entry?.source ?? 'manual'),
      ...(trimmedNote ? { note: trimmedNote } : {}),
      ...(serveTime && serveTime !== DEFAULT_SERVE_TIMES[mealType] ? { serveTime } : {}),
      ...(cook ? { cook } : {}),
      ...(noOven !== defaultNoOven ? { noOven } : {}),
      ...(time !== defaultTime ? { time } : {}),
    })
  }

  return (
    <Modal
      open
      title={he.mealEditor.title(he.mealTypes[mealType], formatDayTitle(date))}
      onClose={onClose}
      width={32}
      variant="sheet"
      footer={
        readOnly ? (
          <button type="button" className="button-secondary" onClick={onClose}>
            {he.modal.close}
          </button>
        ) : (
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
        )
      }
    >
      {readOnly && <p className="notice-inline locked-notice">{he.lock.editorNotice}</p>}
      <form id="meal-editor" className="form" onSubmit={handleSubmit}>
        <fieldset disabled={busy || readOnly}>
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
                  {!readOnly && (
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
                  )}
                </div>
                {noMatch && <p className="muted small">{he.mealEditor.noMatch}</p>}
                {cookGap && activeCook && (
                  <p className="muted small">{he.cooks.gap(nameOf(activeCook))}</p>
                )}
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
                          {itemNote(item) && (
                            <span className="tag limit-tag">{itemNote(item)}</span>
                          )}
                          {/* v2.24.0: בשביל מי המאכל, במנה שמפוצלת בין סועדים (DESIGN §5.18) */}
                          {named && eatersTotal(eaters) > 1 && !readOnly ? (
                            <button
                              type="button"
                              className="link-button small item-who"
                              aria-expanded={whoItem === index}
                              aria-label={`${he.diners.itemWho(item.name)}: ${itemForLabel(item, dinersList) ?? he.diners.forAll}`}
                              onClick={() => setWhoItem(whoItem === index ? undefined : index)}
                            >
                              {itemForLabel(item, dinersList) ?? he.diners.forAll} ▾
                            </button>
                          ) : (
                            item.dinerIds && (
                              <small className="muted">{itemForLabel(item, dinersList)}</small>
                            )
                          )}
                          {/* v2.6.0: ההערה מתחת לשם, כדי שכפתורי המנות לא יזוזו כשהיא משתנה */}
                          {servingsNote(item, index) && (
                            <small className="servings-note muted">
                              {servingsNote(item, index)}
                            </small>
                          )}
                        </span>
                        <label className="servings">
                          <span className="visually-hidden">{he.mealEditor.servings}</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={99}
                            title={he.mealEditor.servingsHint}
                            value={servingsOf(item)}
                            onChange={(e) => setServings(index, e.target.value)}
                          />
                        </label>
                        {!readOnly && (
                          <>
                            <button
                              type="button"
                              className={
                                locked.has(itemKey(item))
                                  ? 'icon-button lock on'
                                  : 'icon-button lock'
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
                              onClick={() => {
                                setWhoItem(undefined)
                                setItems((list) => list.filter((_, i) => i !== index))
                              }}
                            >
                              ✕
                            </button>
                          </>
                        )}
                        {named && !readOnly && whoItem === index && (
                          <EatersPicker
                            label={he.diners.itemWho(item.name)}
                            diners={dinersList.filter((d) => eaters.ids.includes(d.id))}
                            guestsMax={eaters.guests}
                            value={
                              item.dinerIds
                                ? { ids: item.dinerIds, guests: item.guests ?? 0 }
                                : eaters
                            }
                            onChange={(chosen) => {
                              if (eatersTotal(chosen) === 0) return
                              setItems((list) =>
                                list.map((it, i) =>
                                  i === index ? setItemEaters(it, chosen, eaters) : it,
                                ),
                              )
                            }}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {withoutDish.length > 0 && (
                  <p className="muted small" role="status">
                    {he.diners.leftOut(withoutDish.join(', '))}
                  </p>
                )}
                {!readOnly && <p className="muted small">{he.mealEditor.servingsHint}</p>}
              </div>

              {!readOnly && leftovers.length > 0 && (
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

              {!readOnly && upgrades.length > 0 && (
                <div className="field upgrades">
                  <span>{he.upgrades.suggestions}</span>
                  <ul className="chip-row">
                    {upgrades.map((food) => (
                      <li key={food.id}>
                        <button type="button" className="chip" onClick={() => addFood(food)}>
                          + {CATEGORY_ICONS[food.categories[0] ?? 'other']} {food.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!readOnly && pairings.length > 0 && (
                <div className="field pairings">
                  <span>{he.sauces.suggestions}</span>
                  <ul className="chip-row">
                    {pairings.map((food) => (
                      <li key={food.id}>
                        <button type="button" className="chip" onClick={() => addFood(food)}>
                          + {CATEGORY_ICONS[food.categories[0] ?? 'other']} {food.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!readOnly && (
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
                  {chipOptions.length > 0 && (
                    <div
                      className="chip-row search-chips"
                      role="group"
                      aria-label={he.search.chips}
                    >
                      <button
                        type="button"
                        className="chip"
                        aria-pressed={chip === undefined}
                        onClick={() => setChip(undefined)}
                      >
                        {he.search.all}
                      </button>
                      {chipOptions.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={needed.includes(c) ? 'chip needed' : 'chip'}
                          aria-pressed={chip === c}
                          onClick={() => setChip(chip === c ? undefined : c)}
                        >
                          {CATEGORY_ICONS[c]} {he.categories[c]}
                          {needed.includes(c) && (
                            <span className="visually-hidden"> {he.search.missing}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                  {recent.length > 0 && (
                    <div className="recent-foods">
                      <span className="muted small">{he.search.recent}</span>
                      <ul className="chip-row">
                        {recent.map((food) => (
                          <li key={food.id}>
                            <button type="button" className="chip" onClick={() => addFood(food)}>
                              + {food.name}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {!trimmedSearch && results.length > 0 && (
                    <span className="muted small">{he.search.suggested}</span>
                  )}
                  {(trimmedSearch || results.length > 0) && (
                    <ul className="suggestions" aria-label={he.search.results}>
                      {results.map(({ food, daysAgo }) => {
                        const minutes = totalMinutes(food.prep)
                        return (
                          <li key={food.id}>
                            <button type="button" onClick={() => addFood(food)}>
                              <span className="food-icon" aria-hidden>
                                {CATEGORY_ICONS[food.categories[0] ?? 'other']}
                              </span>
                              <span className="suggestion-text">
                                <span className="suggestion-name">
                                  {food.favorite && <span aria-hidden>★ </span>}
                                  {food.name}
                                </span>
                                <span className="muted small suggestion-meta">
                                  {[
                                    food.categories.map((c) => he.categories[c]).join(', '),
                                    minutes !== undefined ? he.prep.minutes(minutes) : '',
                                    food.yieldServings
                                      ? he.search.servings(food.yieldServings)
                                      : '',
                                    limitNote(food) ?? '',
                                    he.search.lastServed(daysAgo),
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              </span>
                            </button>
                          </li>
                        )
                      })}
                      {trimmedSearch && !exactMatch && (
                        <li>
                          <button type="button" className="create" onClick={createAndAdd}>
                            {he.search.create(
                              trimmedSearch,
                              he.categories[chip ?? needed[0] ?? 'other'],
                            )}
                          </button>
                        </li>
                      )}
                      {trimmedSearch && !exactMatch && (
                        <li>
                          <button type="button" className="free" onClick={addFree}>
                            {he.mealEditor.addFree(trimmedSearch)}
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              )}

              {named && (
                <div className="field">
                  <span>{he.diners.who}</span>
                  <EatersPicker
                    label={he.diners.who}
                    diners={dinersList}
                    value={eaters}
                    onChange={changeEaters}
                  />
                  {!dinersValid && <small className="error">{he.diners.pickOne}</small>}
                </div>
              )}
              <label className="field" hidden={named}>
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
                {!named && !dinersValid && (
                  <small className="error">
                    {he.settings.invalidDiners(LIMITS.dinersMin, LIMITS.dinersMax)}
                  </small>
                )}
              </label>
            </>
          )}

          {!skipped && (
            <label className="field">
              <span>{he.time.meal}</span>
              <select value={time} onChange={(e) => setTime(e.target.value as TimeLevel)}>
                {TIME_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {he.time.levels[level]}
                  </option>
                ))}
              </select>
              <small className="muted">{he.time.mealHint(maxMinutesFor(time))}</small>
            </label>
          )}

          {!skipped && (
            <label className="checkbox">
              <input
                type="checkbox"
                checked={noOven}
                onChange={(e) => setNoOven(e.target.checked)}
              />
              <span>
                {he.limits.noOven}
                <small className="muted block">{he.limits.noOvenMealHint}</small>
              </span>
            </label>
          )}

          {!skipped && (cooks.length > 1 || cook) && (
            <label className="field">
              <span>{he.cooks.mealCook}</span>
              <select
                value={cook}
                onChange={(e) => {
                  setCook(e.target.value)
                  setCookGap(false)
                }}
              >
                <option value="">
                  {defaultCook ? he.cooks.byDefault(nameOf(defaultCook)) : he.cooks.any}
                </option>
                {defaultCook && <option value={ANY_COOK}>{he.cooks.any}</option>}
                {cooks.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {!skipped && (
            <div className="field meal-schedule">
              <label className="field">
                <span>{he.schedule.serveTime}</span>
                <input
                  type="time"
                  value={serveTime}
                  onChange={(e) => setServeTime(e.target.value)}
                />
              </label>
              <MealSchedule dishes={dishes} serveTime={serveTime} />
            </div>
          )}

          {(!readOnly || note) && (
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
          )}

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

/** לוח הזמנים של הארוחה: מתי להתחיל, באיזה סדר, ומה להכין מראש */
function MealSchedule({
  dishes,
  serveTime,
}: {
  dishes: { name: string; prep: NonNullable<FoodWithId['prep']> }[]
  serveTime: string
}) {
  const schedule = planSchedule(dishes, serveTime)
  const advance = advanceFor(dishes, serveTime)
  if (!schedule && advance.length === 0) {
    return <small className="muted">{he.schedule.noTimes}</small>
  }
  return (
    <div className="schedule" aria-label={he.schedule.title} role="group">
      {schedule && (
        <p className="schedule-summary">
          {he.schedule.startAt(formatTime(schedule.start), he.prep.minutes(schedule.totalMinutes))}
        </p>
      )}
      {schedule && (
        <ol className="schedule-steps">
          {schedule.steps.map((step, i) => (
            <li key={i} data-kind={step.kind}>
              <time>{formatTime(step.at)}</time>
              <span>{he.schedule.step(step)}</span>
            </li>
          ))}
        </ol>
      )}
      {advance.length > 0 && (
        <ul className="schedule-advance">
          {advance.map((a, i) => (
            <li key={i}>
              {he.schedule.advance(
                a.dayOffset,
                formatTime(a.at),
                he.prep.advanceKinds[a.kind],
                a.name,
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
