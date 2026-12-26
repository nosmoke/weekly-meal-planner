import type { CookOption } from '../cooks/cooks'
import { useState, type FormEvent } from 'react'
import {
  addFood,
  createFood,
  patchFood,
  saveFood,
  type EditableFood,
  type FoodWithId,
} from '../data/foods'
import {
  CARB_SIZES,
  CATEGORIES,
  MEAL_TYPES,
  type CarbSize,
  type Category,
  type MealType,
  type RecipeSource,
} from '../data/types'
import { normalizeName, toFoodFields } from '../foods/exchange'
import { cleanDays, cleanPrepMeals, MAX_PER_WEEK } from '../foods/limits'
import { he } from '../i18n/he'
import { RECIPE_KINDS, RECIPE_LIMITS, safeUrl, sanitizeRecipe } from '../foods/recipe'
import { RecipeLink } from './RecipeLink'
import { ChipGroup } from './ChipGroup'
import { ADVANCE_KINDS, PREP_LIMITS, type AdvanceKind, type Prep } from '../prep/prep'
import { Modal } from './Modal'
import { MAX_KEEP_DAYS } from '../week/leftovers'
import { PAIRS_MAX, isSauce } from '../sauces/sauces'
import { UPGRADES_MAX } from '../upgrades/upgrades'

type Props = {
  plannerId: string
  uid: string
  /** undefined = מאכל חדש */
  food?: FoodWithId
  allFoods: FoodWithId[]
  /** v2.10.0: הארוחות שמוצגות בלוח */
  shownMeals: MealType[]
  /** v1.10.0: חברי הלוח, לבחירת מי יודע להכין */
  cooks?: CookOption[]
  onClose: () => void
}

const NAME_MAX = 100

function validYield(text: string): boolean {
  const n = Number(text)
  return Number.isInteger(n) && n >= 1 && n <= 50
}

/** שדה מספר שלם אופציונלי: ריק, או בטווח */
function wholeOrEmpty(text: string, min: number, max: number): boolean {
  if (!text.trim()) return true
  const n = Number(text)
  return Number.isInteger(n) && n >= min && n <= max
}

const str = (n: number | undefined) => (n === undefined ? '' : String(n))

export function FoodEditor({
  plannerId,
  uid,
  food,
  allFoods,
  shownMeals,
  cooks = [],
  onClose,
}: Props) {
  const [name, setName] = useState(food?.name ?? '')
  const [categories, setCategories] = useState<Category[]>(food?.categories ?? [])
  const [mealTypes, setMealTypes] = useState<MealType[]>(food?.mealTypes ?? [])
  const [favorite, setFavorite] = useState(food?.favorite ?? false)
  const [yieldText, setYieldText] = useState(food?.yieldServings ? String(food.yieldServings) : '')
  const [recipeKind, setRecipeKind] = useState<RecipeSource['kind'] | ''>(food?.recipe?.kind ?? '')
  const [recipeTitle, setRecipeTitle] = useState(food?.recipe?.title ?? '')
  const [recipePage, setRecipePage] = useState(food?.recipe?.page ?? '')
  const [recipeUrl, setRecipeUrl] = useState(food?.recipe?.url ?? '')
  const [recipeNote, setRecipeNote] = useState(food?.recipe?.note ?? '')
  // זמני הכנה (DESIGN §5.5, v1.7.0)
  const [activeText, setActiveText] = useState(str(food?.prep?.activeMinutes))
  const [cookText, setCookText] = useState(str(food?.prep?.cookMinutes))
  const [useOven, setUseOven] = useState(Boolean(food?.prep?.oven))
  const [ovenTemp, setOvenTemp] = useState(str(food?.prep?.oven?.tempC ?? 180))
  const [ovenMinutes, setOvenMinutes] = useState(str(food?.prep?.oven?.minutes))
  const [advanceKind, setAdvanceKind] = useState<AdvanceKind | ''>(food?.prep?.advance?.kind ?? '')
  const [advanceHours, setAdvanceHours] = useState(str(food?.prep?.advance?.hoursBefore))
  const [foodCooks, setFoodCooks] = useState<string[]>(food?.cooks ?? [])
  // v2.8.0: כמה ימים השאריות טובות, ועם מה רוטב הולך (DESIGN §5.11)
  const [keepText, setKeepText] = useState(str(food?.keepsDays))
  const [pairs, setPairs] = useState<string[]>(food?.pairsWith ?? [])
  const [pairSearch, setPairSearch] = useState('')
  // v2.15.0: שדרוגים למנה (DESIGN §5.13)
  const [upgrades, setUpgrades] = useState<string[]>(food?.upgrades ?? [])
  const [upgradeSearch, setUpgradeSearch] = useState('')
  // v2.16.0: מאכל שהוא רק שדרוג, ושדרוגים שנוצרו מכאן ועוד לא הגיעו מהמאגר
  const [upgradeOnly, setUpgradeOnly] = useState(food?.upgradeOnly === true)
  // v2.19.0: חלבון שהוא בשר (DESIGN §5.1)
  const [meat, setMeat] = useState(food?.meat === true)
  const protein = categories.includes('protein')
  // v2.20.0: גודל הפחמימה, והימים שמכינים בהם (DESIGN §5.1, §5.14)
  const [carbSize, setCarbSize] = useState<CarbSize | ''>(food?.carbSize ?? '')
  const carb = categories.includes('carb')
  const [prepMeals, setPrepMeals] = useState<MealType[]>(food?.prepMeals ?? [])
  const [allowedDays, setAllowedDays] = useState<string[]>((food?.allowedDays ?? []).map(String))
  // v2.23.0: עד כמה פעמים בשבוע (DESIGN §5.16)
  const [weekMaxText, setWeekMaxText] = useState(str(food?.maxPerWeek))
  const [created, setCreated] = useState<FoodWithId[]>([])
  const foodsWithNew = [...allFoods, ...created.filter((c) => !allFoods.some((f) => f.id === c.id))]
  const sauce = categories.includes('sauce')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [touched, setTouched] = useState(false)

  const trimmed = name.trim().replace(/\s+/g, ' ')
  const duplicate = allFoods.some(
    (f) => f.id !== food?.id && normalizeName(f.name) === normalizeName(trimmed),
  )
  const errors = {
    name: !trimmed || trimmed.length > NAME_MAX ? he.foodEditor.nameRequired : undefined,
    duplicate: duplicate ? he.foodEditor.duplicateName : undefined,
    categories: categories.length === 0 ? he.foodEditor.pickCategory : undefined,
    mealTypes: mealTypes.length === 0 && !upgradeOnly ? he.foodEditor.pickMeal : undefined,
    yield: yieldText.trim() && !validYield(yieldText) ? he.foodEditor.invalidYield : undefined,
    keep: !wholeOrEmpty(keepText, 0, MAX_KEEP_DAYS)
      ? he.sauces.invalidKeep(MAX_KEEP_DAYS)
      : undefined,
    weekMax: !wholeOrEmpty(weekMaxText, 1, MAX_PER_WEEK)
      ? he.limits.invalidWeekMax(MAX_PER_WEEK)
      : undefined,
    minutes:
      !wholeOrEmpty(activeText, 1, PREP_LIMITS.minutesMax) ||
      !wholeOrEmpty(cookText, 1, PREP_LIMITS.minutesMax)
        ? he.prep.invalidMinutes
        : undefined,
    oven:
      useOven &&
      (!ovenTemp.trim() ||
        !ovenMinutes.trim() ||
        !wholeOrEmpty(ovenTemp, PREP_LIMITS.tempMin, PREP_LIMITS.tempMax) ||
        !wholeOrEmpty(ovenMinutes, 1, PREP_LIMITS.minutesMax))
        ? he.prep.invalidOven
        : undefined,
    advance:
      advanceKind && (!advanceHours.trim() || !wholeOrEmpty(advanceHours, 1, PREP_LIMITS.hoursMax))
        ? he.prep.invalidAdvance
        : undefined,
    recipeUrl:
      recipeUrl.trim() && (recipeKind === 'link' || recipeKind === 'app') && !safeUrl(recipeUrl)
        ? he.recipe.invalidUrl
        : undefined,
  }
  const recipe = recipeKind
    ? sanitizeRecipe({
        kind: recipeKind,
        title: recipeTitle,
        page: recipePage,
        url: recipeUrl,
        note: recipeNote,
      })
    : undefined
  const valid =
    !errors.name &&
    !errors.duplicate &&
    !errors.categories &&
    !errors.mealTypes &&
    !errors.yield &&
    !errors.keep &&
    !errors.weekMax &&
    !errors.minutes &&
    !errors.oven &&
    !errors.advance &&
    !errors.recipeUrl

  // מוצגות רק הארוחות שבלוח, אבל ערכים קיימים נשמרים
  const mealOptions = MEAL_TYPES.filter((m) => shownMeals.includes(m) || mealTypes.includes(m))

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setFailed(false)
    try {
      await action()
      onClose()
    } catch (error) {
      console.error(error)
      setFailed(true)
      setBusy(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (!valid) return
    const fields: EditableFood = {
      ...(food ? toFoodFields(food) : {}),
      name: trimmed,
      categories: CATEGORIES.filter((c) => categories.includes(c)),
      mealTypes: upgradeOnly ? [] : MEAL_TYPES.filter((m) => mealTypes.includes(m)),
      favorite,
    }
    delete fields.upgradeOnly
    if (upgradeOnly) fields.upgradeOnly = true
    delete fields.meat
    if (meat && protein) fields.meat = true
    delete fields.carbSize
    if (carbSize && carb) fields.carbSize = carbSize
    delete fields.allowedDays
    const days = cleanDays(allowedDays.map(Number))
    if (days) fields.allowedDays = days
    delete fields.prepMeals
    const onlyFor = cleanPrepMeals(prepMeals, fields.mealTypes)
    if (onlyFor) fields.prepMeals = onlyFor
    delete fields.maxPerWeek
    if (weekMaxText.trim()) fields.maxPerWeek = Number(weekMaxText)
    // שדות אופציונליים: ריק מוחק את הערך הקודם
    delete fields.yieldServings
    delete fields.keepsDays
    delete fields.recipe
    delete fields.prep
    const prep: Prep = {}
    if (activeText.trim()) prep.activeMinutes = Number(activeText)
    if (cookText.trim()) prep.cookMinutes = Number(cookText)
    if (useOven) prep.oven = { tempC: Number(ovenTemp), minutes: Number(ovenMinutes) }
    if (advanceKind) prep.advance = { kind: advanceKind, hoursBefore: Number(advanceHours) }
    if (Object.keys(prep).length > 0) fields.prep = prep
    if (recipe) fields.recipe = recipe
    if (yieldText.trim()) fields.yieldServings = Number(yieldText)
    if (keepText.trim()) fields.keepsDays = Number(keepText)
    // רק מאכלים שעדיין במאגר. בלי סוג רוטב: נשאר מה שהיה, כדי שלא יימחק בטעות
    const knownPairs = pairs.filter((id) => allFoods.some((f) => f.id === id)).slice(0, PAIRS_MAX)
    if (knownPairs.length > 0) fields.pairsWith = knownPairs
    const knownUpgrades = upgrades
      .filter((id) => id !== food?.id && foodsWithNew.some((f) => f.id === id))
      .slice(0, UPGRADES_MAX)
    if (knownUpgrades.length > 0) fields.upgrades = knownUpgrades
    // רק חברים שעדיין בלוח. אף אחד: כל אחד יכול. בלי בחירה מוצגת: בלי שינוי
    const known =
      cooks.length > 1 ? foodCooks.filter((c) => cooks.some((m) => m.id === c)) : foodCooks
    if (known.length > 0) fields.cooks = known
    void run(() =>
      food ? saveFood(plannerId, uid, food.id, fields, food) : addFood(plannerId, uid, fields),
    )
  }

  // v2.16.0: שדרוג חדש ישר מכאן: מאכל שהוא רק שדרוג, בלי ארוחות (DESIGN §5.13)
  const createUpgrade = (upgradeName: string, category: Category) => {
    const { food: fresh, saved } = createFood(plannerId, uid, {
      name: upgradeName,
      categories: [category],
      mealTypes: [],
      upgradeOnly: true,
    })
    saved.catch((error) => {
      console.error(error)
      setFailed(true)
    })
    setCreated((list) => [...list, fresh])
    setUpgrades((list) => [...list, fresh.id])
    setUpgradeSearch('')
  }

  const toggleArchive = () =>
    food && run(() => patchFood(plannerId, uid, food.id, { archived: !food.archived }))

  return (
    <Modal
      open
      title={food ? he.foodEditor.editTitle : he.foodEditor.addTitle}
      onClose={onClose}
      width={30}
      footer={
        <>
          <button type="submit" form="food-editor" className="button-primary" disabled={busy}>
            {busy ? he.foodEditor.saving : he.foodEditor.save}
          </button>
          <button type="button" className="button-secondary" onClick={onClose}>
            {he.modal.cancel}
          </button>
          {food && (
            <button
              type="button"
              className="button-secondary push-end"
              onClick={toggleArchive}
              disabled={busy}
            >
              {food.archived ? he.foodEditor.restore : he.foodEditor.archive}
            </button>
          )}
        </>
      }
    >
      <form id="food-editor" className="form" onSubmit={handleSubmit} noValidate>
        <fieldset disabled={busy}>
          <label className="field">
            <span>{he.foodEditor.name}</span>
            <input
              type="text"
              value={name}
              maxLength={NAME_MAX}
              data-autofocus
              onChange={(e) => setName(e.target.value)}
              aria-invalid={touched && Boolean(errors.name || errors.duplicate)}
            />
            {touched && (errors.name || errors.duplicate) && (
              <small className="error">{errors.name ?? errors.duplicate}</small>
            )}
          </label>

          <ChipGroup
            label={he.foodEditor.categories}
            options={CATEGORIES.map((c) => ({ value: c, label: he.categories[c] }))}
            selected={categories}
            onChange={setCategories}
          />
          {touched && errors.categories && <small className="error">{errors.categories}</small>}
          {protein && (
            <label className="checkbox">
              <input type="checkbox" checked={meat} onChange={(e) => setMeat(e.target.checked)} />
              {he.protein.meatFood}
            </label>
          )}
          {carb && (
            <label className="field">
              <span>{he.carb.foodSize}</span>
              <select
                value={carbSize}
                onChange={(e) => setCarbSize(e.target.value as CarbSize | '')}
              >
                <option value="">{he.carb.unset}</option>
                {CARB_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {he.carb.foodSizes[s]}
                  </option>
                ))}
              </select>
            </label>
          )}

          {!upgradeOnly && (
            <ChipGroup
              label={he.foodEditor.mealTypes}
              options={mealOptions.map((m) => ({ value: m, label: he.mealTypes[m] }))}
              selected={mealTypes}
              onChange={setMealTypes}
            />
          )}
          {touched && errors.mealTypes && <small className="error">{errors.mealTypes}</small>}
          {!upgradeOnly && mealTypes.length > 1 && (
            <div className="field">
              <ChipGroup
                label={he.limits.prepMeals}
                options={mealOptions
                  .filter((m) => mealTypes.includes(m))
                  .map((m) => ({ value: m, label: he.mealTypes[m] }))}
                selected={prepMeals.filter((m) => mealTypes.includes(m))}
                onChange={setPrepMeals}
              />
              <small className="muted">{he.limits.prepMealsHint}</small>
            </div>
          )}
          <label className="checkbox">
            <input
              type="checkbox"
              checked={upgradeOnly}
              onChange={(e) => setUpgradeOnly(e.target.checked)}
            />
            {he.upgrades.only}
          </label>
          {upgradeOnly && <small className="muted">{he.upgrades.onlyHint}</small>}

          <div className="field">
            <ChipGroup
              label={he.limits.foodDays}
              options={he.weekDays.map((label, d) => ({ value: String(d), label }))}
              selected={allowedDays}
              onChange={setAllowedDays}
            />
            <small className="muted">{he.limits.foodDaysHint}</small>
          </div>

          <label className="field">
            <span>{he.limits.foodWeekMax}</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_PER_WEEK}
              value={weekMaxText}
              onChange={(e) => setWeekMaxText(e.target.value)}
              aria-invalid={Boolean(errors.weekMax)}
            />
            <small className="muted">{he.limits.foodWeekMaxHint}</small>
            {errors.weekMax && <small className="error">{errors.weekMax}</small>}
          </label>

          {cooks.length > 1 && (
            <div className="field">
              <ChipGroup
                label={he.cooks.foodTitle}
                options={cooks.map((c) => ({ value: c.id, label: c.name }))}
                selected={foodCooks}
                onChange={setFoodCooks}
              />
              <small className="muted">{he.cooks.foodHint}</small>
            </div>
          )}

          <label className="field">
            <span>{he.foodEditor.yieldServings}</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={50}
              value={yieldText}
              onChange={(e) => setYieldText(e.target.value)}
              aria-invalid={Boolean(errors.yield)}
            />
            <small className="muted">{he.foodEditor.yieldHint}</small>
            {errors.yield && <small className="error">{errors.yield}</small>}
          </label>

          <label className="field">
            <span>{he.sauces.keepsDays}</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_KEEP_DAYS}
              value={keepText}
              placeholder="2"
              onChange={(e) => setKeepText(e.target.value)}
              aria-invalid={Boolean(errors.keep)}
            />
            <small className="muted">{he.sauces.keepsHint}</small>
            {errors.keep && <small className="error">{errors.keep}</small>}
          </label>

          {(sauce || pairs.length > 0) && (
            <FoodsPicker
              self={food?.id}
              allFoods={allFoods}
              selected={pairs}
              onChange={setPairs}
              search={pairSearch}
              onSearch={setPairSearch}
              labels={PAIR_LABELS}
              allow={(f) => !isSauce(f)}
              max={PAIRS_MAX}
            />
          )}
          {food && !sauce && <PairedSauces food={food} allFoods={allFoods} />}

          {(!sauce || upgrades.length > 0) && (
            <FoodsPicker
              self={food?.id}
              allFoods={foodsWithNew}
              selected={upgrades}
              onChange={setUpgrades}
              search={upgradeSearch}
              onSearch={setUpgradeSearch}
              labels={UPGRADE_LABELS}
              allow={() => true}
              max={UPGRADES_MAX}
              onCreate={createUpgrade}
            />
          )}
          {food && <UpgradeOf food={food} allFoods={allFoods} />}

          <fieldset className="field prep-fields">
            <legend>{he.prep.title}</legend>
            <div className="prep-row">
              <label className="field">
                <span>{he.prep.activeMinutes}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={PREP_LIMITS.minutesMax}
                  value={activeText}
                  onChange={(e) => setActiveText(e.target.value)}
                />
              </label>
              <label className="field">
                <span>{he.prep.cookMinutes}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={PREP_LIMITS.minutesMax}
                  value={cookText}
                  onChange={(e) => setCookText(e.target.value)}
                />
              </label>
            </div>
            <small className="muted">{he.prep.hint}</small>
            {errors.minutes && <small className="error">{errors.minutes}</small>}
            <label className="checkbox">
              <input
                type="checkbox"
                checked={useOven}
                onChange={(e) => setUseOven(e.target.checked)}
              />
              {he.prep.oven}
            </label>
            {useOven && (
              <div className="prep-row">
                <label className="field">
                  <span>{he.prep.ovenTemp}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={PREP_LIMITS.tempMin}
                    max={PREP_LIMITS.tempMax}
                    value={ovenTemp}
                    onChange={(e) => setOvenTemp(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>{he.prep.ovenMinutes}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={PREP_LIMITS.minutesMax}
                    value={ovenMinutes}
                    onChange={(e) => setOvenMinutes(e.target.value)}
                  />
                </label>
              </div>
            )}
            {errors.oven && <small className="error">{errors.oven}</small>}
            <div className="prep-row">
              <label className="field">
                <span>{he.prep.advance}</span>
                <select
                  value={advanceKind}
                  onChange={(e) => setAdvanceKind(e.target.value as AdvanceKind | '')}
                >
                  <option value="">{he.prep.noAdvance}</option>
                  {ADVANCE_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {he.prep.advanceKinds[k]}
                    </option>
                  ))}
                </select>
              </label>
              {advanceKind && (
                <label className="field">
                  <span>{he.prep.hoursBefore}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={PREP_LIMITS.hoursMax}
                    value={advanceHours}
                    onChange={(e) => setAdvanceHours(e.target.value)}
                  />
                </label>
              )}
            </div>
            {errors.advance && <small className="error">{errors.advance}</small>}
          </fieldset>

          <fieldset className="field recipe-fields">
            <legend>{he.recipe.title}</legend>
            <select
              aria-label={he.recipe.kindLabel}
              value={recipeKind}
              onChange={(e) => setRecipeKind(e.target.value as RecipeSource['kind'] | '')}
            >
              <option value="">{he.recipe.none}</option>
              {RECIPE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {he.recipe.kinds[k]}
                </option>
              ))}
            </select>
            {(recipeKind === 'book' || recipeKind === 'app') && (
              <label className="field">
                <span>{recipeKind === 'book' ? he.recipe.bookTitle : he.recipe.appTitle}</span>
                <input
                  type="text"
                  maxLength={RECIPE_LIMITS.title}
                  value={recipeTitle}
                  onChange={(e) => setRecipeTitle(e.target.value)}
                />
              </label>
            )}
            {recipeKind === 'book' && (
              <label className="field">
                <span>{he.recipe.page}</span>
                <input
                  type="text"
                  maxLength={RECIPE_LIMITS.page}
                  value={recipePage}
                  onChange={(e) => setRecipePage(e.target.value)}
                />
              </label>
            )}
            {(recipeKind === 'link' || recipeKind === 'app') && (
              <label className="field">
                <span>{he.recipe.url}</span>
                <input
                  type="url"
                  dir="ltr"
                  inputMode="url"
                  maxLength={RECIPE_LIMITS.url}
                  placeholder="https://"
                  value={recipeUrl}
                  onChange={(e) => setRecipeUrl(e.target.value)}
                  aria-invalid={Boolean(errors.recipeUrl)}
                />
                {errors.recipeUrl && <small className="error">{errors.recipeUrl}</small>}
              </label>
            )}
            {recipeKind && (
              <label className="field">
                <span>{he.recipe.note}</span>
                <input
                  type="text"
                  maxLength={RECIPE_LIMITS.note}
                  value={recipeNote}
                  onChange={(e) => setRecipeNote(e.target.value)}
                />
              </label>
            )}
            {recipe && (
              <small className="muted">
                {he.recipe.preview} <RecipeLink recipe={recipe} />
              </small>
            )}
          </fieldset>

          <label className="checkbox">
            <input
              type="checkbox"
              checked={favorite}
              onChange={(e) => setFavorite(e.target.checked)}
            />
            {he.foodEditor.favorite}
          </label>

          {food && <p className="muted small">{he.foodEditor.archiveHint}</p>}
          {failed && (
            <p className="error" role="alert">
              {he.foods.error}
            </p>
          )}
        </fieldset>
      </form>
    </Modal>
  )
}

type PickerLabels = {
  legend: string
  hint: string
  search: string
  remove: (name: string) => string
}

/**
 * רשימת מאכלים מהמאגר: הנבחרים כצ'יפים להסרה, וחיפוש להוספה. v2.8.0: ברוטב, עם מה הוא
 * הולך (DESIGN §5.11). v2.15.0: במנה, השדרוגים שלה (DESIGN §5.13)
 */
function FoodsPicker({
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
    typed.length <= NAME_MAX &&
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

const PAIR_LABELS: PickerLabels = {
  legend: he.sauces.pairsWith,
  hint: he.sauces.pairsHint,
  search: he.sauces.pairsSearch,
  remove: he.sauces.removePair,
}

const UPGRADE_LABELS: PickerLabels = {
  legend: he.upgrades.title,
  hint: he.upgrades.hint,
  search: he.upgrades.search,
  remove: he.upgrades.remove,
}

/** v2.15.0: במאכל שהוא שדרוג: של אילו מנות (נקבע במנה) */
function UpgradeOf({ food, allFoods }: { food: FoodWithId; allFoods: FoodWithId[] }) {
  const bases = allFoods.filter((f) => !f.archived && f.upgrades?.includes(food.id))
  if (bases.length === 0) return null
  return <p className="muted small">{he.upgrades.upgradeOf(bases.map((b) => b.name).join(', '))}</p>
}

/** v2.8.0: במאכל שאינו רוטב: אילו רטבים הולכים איתו (נקבע ברוטב) */
function PairedSauces({ food, allFoods }: { food: FoodWithId; allFoods: FoodWithId[] }) {
  const sauces = allFoods.filter((f) => !f.archived && isSauce(f) && f.pairsWith?.includes(food.id))
  if (sauces.length === 0) return null
  return (
    <p className="muted small">{he.sauces.pairedSauces(sauces.map((s) => s.name).join(', '))}</p>
  )
}
