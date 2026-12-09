import { useState, type FormEvent } from 'react'
import { addFood, patchFood, saveFood, type FoodWithId } from '../data/foods'
import {
  CATEGORIES,
  MEAL_TYPES,
  SNACK_MEAL_TYPES,
  type Category,
  type Food,
  type MealType,
  type RecipeSource,
} from '../data/types'
import { normalizeName, toFoodFields, type FoodFields } from '../foods/exchange'
import { he } from '../i18n/he'
import { RECIPE_KINDS, RECIPE_LIMITS, safeUrl, sanitizeRecipe } from '../foods/recipe'
import { RecipeLink } from './RecipeLink'
import { ChipGroup } from './ChipGroup'
import { Modal } from './Modal'

type Props = {
  plannerId: string
  uid: string
  /** undefined = מאכל חדש */
  food?: FoodWithId
  allFoods: FoodWithId[]
  snacksEnabled: boolean
  onClose: () => void
}

const NAME_MAX = 100

function validYield(text: string): boolean {
  const n = Number(text)
  return Number.isInteger(n) && n >= 1 && n <= 50
}

export function FoodEditor({ plannerId, uid, food, allFoods, snacksEnabled, onClose }: Props) {
  const [name, setName] = useState(food?.name ?? '')
  const [categories, setCategories] = useState<Category[]>(food?.categories ?? [])
  const [mealTypes, setMealTypes] = useState<MealType[]>(food?.mealTypes ?? [])
  const [favorite, setFavorite] = useState(food?.favorite ?? false)
  const [kosherType, setKosherType] = useState<Food['kosherType'] | ''>(food?.kosherType ?? '')
  const [yieldText, setYieldText] = useState(food?.yieldServings ? String(food.yieldServings) : '')
  const [recipeKind, setRecipeKind] = useState<RecipeSource['kind'] | ''>(food?.recipe?.kind ?? '')
  const [recipeTitle, setRecipeTitle] = useState(food?.recipe?.title ?? '')
  const [recipePage, setRecipePage] = useState(food?.recipe?.page ?? '')
  const [recipeUrl, setRecipeUrl] = useState(food?.recipe?.url ?? '')
  const [recipeNote, setRecipeNote] = useState(food?.recipe?.note ?? '')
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
    mealTypes: mealTypes.length === 0 ? he.foodEditor.pickMeal : undefined,
    yield: yieldText.trim() && !validYield(yieldText) ? he.foodEditor.invalidYield : undefined,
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
    !errors.recipeUrl

  // ארוחות ביניים מוצגות רק כשהן מופעלות, אבל ערכים קיימים נשמרים
  const mealOptions = MEAL_TYPES.filter(
    (m) => snacksEnabled || !SNACK_MEAL_TYPES.includes(m) || mealTypes.includes(m),
  )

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
    const fields: FoodFields = {
      ...(food ? toFoodFields(food) : {}),
      name: trimmed,
      categories: CATEGORIES.filter((c) => categories.includes(c)),
      mealTypes: MEAL_TYPES.filter((m) => mealTypes.includes(m)),
      favorite,
    }
    // שדות אופציונליים: ריק מוחק את הערך הקודם
    delete fields.kosherType
    delete fields.yieldServings
    delete fields.recipe
    if (recipe) fields.recipe = recipe
    if (kosherType) fields.kosherType = kosherType
    if (yieldText.trim()) fields.yieldServings = Number(yieldText)
    void run(() =>
      food ? saveFood(plannerId, uid, food.id, fields, food) : addFood(plannerId, uid, fields),
    )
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

          <ChipGroup
            label={he.foodEditor.mealTypes}
            options={mealOptions.map((m) => ({ value: m, label: he.mealTypes[m] }))}
            selected={mealTypes}
            onChange={setMealTypes}
          />
          {touched && errors.mealTypes && <small className="error">{errors.mealTypes}</small>}

          <label className="field">
            <span>{he.foodEditor.kosher}</span>
            <select
              value={kosherType}
              onChange={(e) => setKosherType(e.target.value as Food['kosherType'] | '')}
            >
              <option value="">{he.foodEditor.kosherUnset}</option>
              {(['parve', 'meat', 'dairy'] as const).map((k) => (
                <option key={k} value={k}>
                  {he.foodEditor.kosherTypes[k]}
                </option>
              ))}
            </select>
          </label>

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
