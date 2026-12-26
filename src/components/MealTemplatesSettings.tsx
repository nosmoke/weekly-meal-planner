import { useEffect, useState } from 'react'
import { subscribeFoods, type FoodWithId } from '../data/foods'
import { updatePlannerSettings } from '../data/planners'
import {
  CARB_SIZES,
  CATEGORIES,
  MEAL_TYPES,
  PROTEIN_KINDS,
  type CarbSize,
  type Category,
  type ProteinKind,
  type MealSlot,
  type MealTemplates,
  type MealType,
  type PlannerWithId,
  type Role,
  canEditRole,
} from '../data/types'
import { usesOven } from '../foods/limits'
import { he } from '../i18n/he'
import { DEFAULT_MEAL_TEMPLATES, MAX_SLOTS, templateFor } from '../recommend/recommend'
import { visibleMealTypes } from '../week/meals'
import { ChipGroup } from './ChipGroup'
import { SettingsCard } from './SettingsCard'

type Props = {
  planner: PlannerWithId
  role: Role
}

type Status = 'idle' | 'saving' | 'saved' | 'error'

function sameSlots(a: MealSlot[], b: MealSlot[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** ההעדפות נשמרות רק במשבצת שיש בה הסוג שלהן, ו'any' הוא בלי השדה */
function makeSlot(
  categories: Category[],
  protein: ProteinKind | 'any' | undefined,
  carb: CarbSize | 'any' | undefined,
): MealSlot {
  return {
    categories,
    ...(protein && protein !== 'any' && categories.includes('protein') ? { protein } : {}),
    ...(carb && carb !== 'any' && categories.includes('carb') ? { carb } : {}),
  }
}

/** עריכת תבניות הארוחה שההמלצות נשענות עליהן (DESIGN §5.1). */
export function MealTemplatesSettings({ planner, role }: Props) {
  const readOnly = !canEditRole(role)
  const mealTypes = visibleMealTypes(planner.settings)
  const [templates, setTemplates] = useState<Record<MealType, MealSlot[]>>(
    () =>
      Object.fromEntries(
        Object.keys(DEFAULT_MEAL_TEMPLATES).map((m) => [
          m,
          templateFor(planner.settings.mealTemplates, m as MealType),
        ]),
      ) as Record<MealType, MealSlot[]>,
  )
  const [status, setStatus] = useState<Status>('idle')
  // v2.19.0: בשביל האזהרה כשמשבצת רוצה בשר ואין במאגר מאכל שמסומן כבשר
  const [foods, setFoods] = useState<FoodWithId[] | undefined>()
  useEffect(() => subscribeFoods(planner.id, setFoods, (e) => console.error(e)), [planner.id])
  const noMeatFoods =
    foods !== undefined &&
    !foods.some((f) => !f.archived && f.meat && f.categories.includes('protein'))

  // v2.20.0: אותו דבר לגודל הפחמימה, וארוחות בלי תנור (DESIGN §5.14)
  const noCarbFoods = (size: CarbSize) =>
    foods !== undefined &&
    !foods.some((f) => !f.archived && f.carbSize === size && f.categories.includes('carb'))
  const noOvenFoods = foods !== undefined && !foods.some((f) => !f.archived && usesOven(f))
  const [noOvenMeals, setNoOvenMeals] = useState<MealType[]>(planner.settings.noOvenMeals ?? [])

  const invalid = mealTypes.some((m) => templates[m].some((slot) => slot.categories.length === 0))

  const update = (mealType: MealType, slots: MealSlot[]) => {
    setTemplates((t) => ({ ...t, [mealType]: slots }))
    setStatus('idle')
  }

  const save = async () => {
    if (readOnly || invalid) return
    setStatus('saving')
    // נשמרות רק תבניות ששונו מברירת המחדל
    const changed: MealTemplates = {}
    for (const [m, slots] of Object.entries(templates) as [MealType, MealSlot[]][]) {
      if (!sameSlots(slots, DEFAULT_MEAL_TEMPLATES[m])) changed[m] = slots
    }
    const { mealTemplates: _old, noOvenMeals: _oldNoOven, ...rest } = planner.settings
    try {
      await updatePlannerSettings(planner.id, {
        ...rest,
        ...(Object.keys(changed).length > 0 ? { mealTemplates: changed } : {}),
        ...(noOvenMeals.length > 0
          ? { noOvenMeals: MEAL_TYPES.filter((m) => noOvenMeals.includes(m)) }
          : {}),
      })
      setStatus('saved')
    } catch (error) {
      console.error(error)
      setStatus('error')
    }
  }

  const categoryOptions = CATEGORIES.map((c) => ({ value: c, label: he.categories[c] }))

  return (
    <SettingsCard id="templates" title={he.templates.title} className="templates">
      <p className="muted">{he.templates.intro}</p>
      {mealTypes.map((mealType) => {
        const slots = templates[mealType]
        const isDefault = sameSlots(slots, DEFAULT_MEAL_TEMPLATES[mealType])
        return (
          <div key={mealType} className="template-meal" data-meal={mealType}>
            <h4>{he.mealTypes[mealType]}</h4>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={noOvenMeals.includes(mealType)}
                disabled={readOnly}
                onChange={(e) => {
                  setNoOvenMeals((list) =>
                    e.target.checked ? [...list, mealType] : list.filter((m) => m !== mealType),
                  )
                  setStatus('idle')
                }}
              />
              <span>
                {he.limits.noOvenTemplate(he.mealTypes[mealType])}
                {noOvenMeals.includes(mealType) && (
                  <small className={noOvenFoods ? 'error block' : 'muted block'}>
                    {noOvenFoods ? he.limits.noOvenFoods : he.limits.noOvenTemplateHint}
                  </small>
                )}
              </span>
            </label>
            {slots.length === 0 && <p className="muted small">{he.templates.empty}</p>}
            {slots.map((slot, index) => (
              <div key={index} className="template-slot">
                <ChipGroup<Category>
                  label={he.templates.slot(index + 1)}
                  options={categoryOptions}
                  selected={slot.categories}
                  disabled={readOnly}
                  onChange={(categories) =>
                    update(
                      mealType,
                      slots.map((s, i) =>
                        i === index ? makeSlot(categories, s.protein, s.carb) : s,
                      ),
                    )
                  }
                />
                {slot.categories.includes('protein') && (
                  <label className="field template-protein">
                    <span>{he.protein.slotLabel(index + 1)}</span>
                    <select
                      value={slot.protein ?? 'any'}
                      disabled={readOnly}
                      onChange={(e) => {
                        const value = e.target.value as ProteinKind | 'any'
                        update(
                          mealType,
                          slots.map((s, i) =>
                            i === index ? makeSlot(s.categories, value, s.carb) : s,
                          ),
                        )
                      }}
                    >
                      <option value="any">{he.protein.kinds.any}</option>
                      {PROTEIN_KINDS.map((k) => (
                        <option key={k} value={k}>
                          {he.protein.kinds[k]}
                        </option>
                      ))}
                    </select>
                    {slot.protein && <small className="muted">{he.protein.slotHint}</small>}
                    {slot.protein === 'meat' && noMeatFoods && (
                      <small className="error">{he.protein.noMeatFoods}</small>
                    )}
                  </label>
                )}
                {slot.categories.includes('carb') && (
                  <label className="field template-protein">
                    <span>{he.carb.slotLabel(index + 1)}</span>
                    <select
                      value={slot.carb ?? 'any'}
                      disabled={readOnly}
                      onChange={(e) => {
                        const value = e.target.value as CarbSize | 'any'
                        update(
                          mealType,
                          slots.map((s, i) =>
                            i === index ? makeSlot(s.categories, s.protein, value) : s,
                          ),
                        )
                      }}
                    >
                      <option value="any">{he.carb.kinds.any}</option>
                      {CARB_SIZES.map((k) => (
                        <option key={k} value={k}>
                          {he.carb.kinds[k]}
                        </option>
                      ))}
                    </select>
                    {slot.carb && <small className="muted">{he.carb.slotHint}</small>}
                    {slot.carb && noCarbFoods(slot.carb) && (
                      <small className="error">{he.carb.noFoods}</small>
                    )}
                  </label>
                )}
                {!readOnly && (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={he.templates.removeSlot(he.mealTypes[mealType], index + 1)}
                    onClick={() =>
                      update(
                        mealType,
                        slots.filter((_, i) => i !== index),
                      )
                    }
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            {slots.some((s) => s.categories.length === 0) && (
              <small className="error">{he.templates.pickCategory}</small>
            )}
            {!readOnly && (
              <div className="form-actions">
                <button
                  type="button"
                  className="button-secondary small"
                  disabled={slots.length >= MAX_SLOTS}
                  onClick={() => update(mealType, [...slots, { categories: [] }])}
                >
                  {he.templates.addSlot}
                </button>
                {!isDefault && (
                  <button
                    type="button"
                    className="link-button small"
                    onClick={() => update(mealType, DEFAULT_MEAL_TEMPLATES[mealType])}
                  >
                    {he.templates.reset}
                  </button>
                )}
              </div>
            )}
          </div>
        )
      })}
      {!readOnly && (
        <div className="form-actions">
          <button
            type="button"
            className="button-primary"
            disabled={invalid || status === 'saving'}
            onClick={save}
          >
            {status === 'saving' ? he.settings.saving : he.settings.save}
          </button>
          {status === 'saved' && <span className="success">{he.settings.saved}</span>}
          {status === 'error' && (
            <span className="error" role="alert">
              {he.settings.error}
            </span>
          )}
        </div>
      )}
    </SettingsCard>
  )
}
