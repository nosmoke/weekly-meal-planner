import { useState, type ChangeEvent } from 'react'
import { applyImport, type FoodWithId } from '../data/foods'
import { CATEGORIES, MEAL_TYPES, type Category, type MealType } from '../data/types'
import {
  classifyRecipes,
  defaultMapping,
  NO_CATEGORY,
  parsePaprikaArchive,
  toFood,
  type CategoryMapping,
  type PaprikaRecipe,
  type PaprikaStatus,
} from '../foods/paprika'
import { he } from '../i18n/he'
import { Modal } from './Modal'
import { decodeBase64File, shortcutUrl } from '../foods/shortcut'

type Props = {
  plannerId: string
  uid: string
  existing: FoodWithId[]
  /** v2.10.0: הארוחות שמוצגות בלוח */
  shownMeals: MealType[]
  /** v1.11.0: נפתח מהקיצור של פפריקה, והמתכונים בלוח ההעתקה */
  fromShortcut?: boolean
  onClose: () => void
}

type Row = { recipe: PaprikaRecipe; status: PaprikaStatus }

type Step =
  | { kind: 'pick'; error?: string }
  | { kind: 'review'; rows: Row[]; skipped: number }
  | { kind: 'importing' }
  | { kind: 'done'; message: string }

const MAX_FILE_BYTES = 50 * 1024 * 1024

/**
 * ייבוא מתכונים מקובץ הייצוא של פפריקה (DESIGN §4.3). מסך אישור: מיפוי
 * הקטגוריות, הארוחות שהמאכלים מתאימים להן, ובחירת המתכונים. מתכון שכבר יובא
 * (לפי ה-uid שלו בפפריקה) לא מיובא שוב.
 */
export function PaprikaImportDialog({
  plannerId,
  uid,
  existing,
  shownMeals,
  fromShortcut,
  onClose,
}: Props) {
  const [step, setStep] = useState<Step>({ kind: 'pick' })
  const [mapping, setMapping] = useState<CategoryMapping>({})
  const [mealTypes, setMealTypes] = useState<MealType[]>(() => {
    // צהריים וערב, מתוך מה שמוצג בלוח. לוח בלי שתיהן: כל הארוחות שבו
    const main = shownMeals.filter((m) => m === 'lunch' || m === 'dinner')
    return main.length > 0 ? main : shownMeals
  })
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const [pasting, setPasting] = useState(false)
  const [urlCopied, setUrlCopied] = useState(false)
  const url = shortcutUrl(window.location)

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      setStep({ kind: 'pick', error: he.paprika.errors.tooBig })
      return
    }
    review(new Uint8Array(await file.arrayBuffer()))
  }

  // v1.11.0: הקיצור העתיק את הקובץ כ-Base64. קריאת הלוח דורשת לחיצה, וב-Safari גם "הדבקה"
  const handlePaste = async () => {
    setPasting(true)
    try {
      const text = await navigator.clipboard.readText()
      const decoded = decodeBase64File(text, MAX_FILE_BYTES)
      if (!decoded.ok) setStep({ kind: 'pick', error: he.paprika.pasteErrors[decoded.reason] })
      else review(decoded.bytes)
    } catch (error) {
      console.error(error)
      setStep({ kind: 'pick', error: he.paprika.pasteErrors.denied })
    } finally {
      setPasting(false)
    }
  }

  const copyUrl = () =>
    navigator.clipboard
      .writeText(url)
      .then(() => setUrlCopied(true))
      .catch((error: unknown) => console.error(error))

  const review = (bytes: Uint8Array) => {
    const result = parsePaprikaArchive(bytes)
    if (!result.ok) {
      setStep({ kind: 'pick', error: he.paprika.errors[result.reason] })
      return
    }
    const rows = classifyRecipes(existing, result.recipes)
    setMapping(defaultMapping(result.recipes))
    // חדשים מסומנים מראש. שם שכבר קיים: לא מסומן, אבל אפשר לבחור
    setSelected(new Set(rows.filter((r) => r.status === 'new').map((r) => r.recipe.uid)))
    setStep({ kind: 'review', rows, skipped: result.skipped })
  }

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const toggleMeal = (m: MealType) =>
    setMealTypes((list) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m]))

  const handleConfirm = async (rows: Row[]) => {
    const chosen = rows.filter((r) => r.status !== 'imported' && selected.has(r.recipe.uid))
    const meals = MEAL_TYPES.filter((m) => mealTypes.includes(m))
    setStep({ kind: 'importing' })
    try {
      const fresh = chosen.map((r) => toFood(r.recipe, mapping, meals))
      const r = await applyImport(plannerId, uid, { fresh, duplicates: [] }, 'skip', existing)
      setStep({ kind: 'done', message: he.paprika.done(r.added) })
    } catch (error) {
      console.error(error)
      setStep({ kind: 'pick', error: he.foods.error })
    }
  }

  const mealOptions = shownMeals
  const chosenCount =
    step.kind === 'review'
      ? step.rows.filter((r) => r.status !== 'imported' && selected.has(r.recipe.uid)).length
      : 0

  return (
    <Modal
      open
      title={he.paprika.title}
      onClose={onClose}
      width={36}
      footer={
        step.kind === 'review' ? (
          <>
            <button
              type="button"
              className="button-primary"
              disabled={chosenCount === 0 || mealTypes.length === 0}
              onClick={() => handleConfirm(step.rows)}
            >
              {he.paprika.confirm(chosenCount)}
            </button>
            <button type="button" className="button-secondary" onClick={onClose}>
              {he.modal.cancel}
            </button>
          </>
        ) : step.kind === 'done' ? (
          <button type="button" className="button-primary" onClick={onClose}>
            {he.modal.close}
          </button>
        ) : undefined
      }
    >
      {step.kind === 'pick' && (
        <div className="stack-sm">
          {fromShortcut && <p>{he.paprika.fromShortcut}</p>}
          <button
            type="button"
            className={fromShortcut ? 'button-primary' : 'button-secondary'}
            disabled={pasting}
            onClick={handlePaste}
          >
            {pasting ? he.paprika.pasting : he.paprika.paste}
          </button>
          <p>{fromShortcut ? he.paprika.orFile : he.paprika.chooseFile}</p>
          <input
            type="file"
            accept=".paprikarecipes"
            aria-label={he.paprika.fileLabel}
            onChange={handleFile}
          />
          {step.error && (
            <p className="error" role="alert">
              {step.error}
            </p>
          )}
          <details className="shortcut-help">
            <summary>{he.paprika.shortcutTitle}</summary>
            <p className="small">{he.paprika.shortcutIntro}</p>
            <ol className="small">
              {he.paprika.shortcutSteps.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ol>
            <div className="link-actions">
              <input
                type="text"
                readOnly
                dir="ltr"
                value={url}
                aria-label={he.paprika.shortcutUrl}
                onFocus={(e) => e.target.select()}
              />
              <button type="button" className="button-secondary small" onClick={copyUrl}>
                {urlCopied ? he.paprika.copied : he.paprika.copyUrl}
              </button>
            </div>
            <p className="small">{he.paprika.shortcutUse}</p>
            <p className="muted small">{he.paprika.shortcutSafari}</p>
          </details>
        </div>
      )}

      {step.kind === 'importing' && <p className="notice">{he.foodImport.importing}</p>}

      {step.kind === 'review' && (
        <div className="stack-sm">
          <p className="muted small">
            {he.paprika.summary(
              step.rows.filter((r) => r.status !== 'imported').length,
              step.rows.filter((r) => r.status === 'imported').length,
            )}
            {step.skipped > 0 && ` ${he.foodImport.summarySkipped(step.skipped)}`}
          </p>

          <fieldset className="field">
            <legend>{he.paprika.mappingTitle}</legend>
            <div className="paprika-mapping">
              {Object.keys(mapping)
                .sort((a, b) => a.localeCompare(b, 'he'))
                .map((c) => (
                  <label key={c} style={{ display: 'contents' }}>
                    <span>{c === NO_CATEGORY ? he.paprika.noCategory : c}</span>
                    <select
                      aria-label={c === NO_CATEGORY ? he.paprika.noCategory : c}
                      value={mapping[c]}
                      onChange={(e) =>
                        setMapping((m) => ({ ...m, [c]: e.target.value as Category }))
                      }
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {he.categories[cat]}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
            </div>
          </fieldset>

          <fieldset className="field">
            <legend>{he.paprika.mealsTitle}</legend>
            <div className="chip-row">
              {mealOptions.map((m) => (
                <label key={m} className="checkbox">
                  <input
                    type="checkbox"
                    checked={mealTypes.includes(m)}
                    onChange={() => toggleMeal(m)}
                  />
                  {he.mealTypes[m]}
                </label>
              ))}
            </div>
            {mealTypes.length === 0 && <small className="error">{he.foodEditor.pickMeal}</small>}
          </fieldset>

          <fieldset className="field">
            <legend>{he.paprika.recipesTitle}</legend>
            <ul className="paprika-list">
              {step.rows.map(({ recipe, status }) => (
                <li key={recipe.uid}>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      disabled={status === 'imported'}
                      checked={status !== 'imported' && selected.has(recipe.uid)}
                      onChange={() => toggle(recipe.uid)}
                    />
                    {recipe.name}
                    {status !== 'new' && <span className="tag">{he.paprika.status[status]}</span>}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        </div>
      )}

      {step.kind === 'done' && <p className="success">{step.message}</p>}
    </Modal>
  )
}
