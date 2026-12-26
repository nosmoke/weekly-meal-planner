import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { subscribeFoods, type FoodWithId } from '../data/foods'
import { canEditRole, LIMITS, type PlannerWithId, type Role } from '../data/types'
import { deleteWeekLimit, saveWeekLimit } from '../data/weekLimits'
import {
  cleanMaxPerWeek,
  MAX_PER_WEEK,
  weekLimitNameProblem,
  weekLimitsOf,
} from '../foods/weekLimits'
import { he } from '../i18n/he'
import { writeOrQueue } from '../net/offline'
import { FoodsPicker, type PickerLabels } from './FoodsPicker'
import { SettingsCard } from './SettingsCard'

type Props = {
  planner: PlannerWithId
  role: Role
}

/** id ריק: מגבלה חדשה */
type Editing = { id?: string; name: string; max: string; foods: string[] }

const LABELS: PickerLabels = {
  legend: he.weekLimits.foods,
  hint: he.weekLimits.foodsHint,
  search: he.weekLimits.search,
  remove: he.weekLimits.removeFood,
}

/** v2.23.0: מגבלות שבועיות משותפות לכמה מאכלים (DESIGN §5.16). */
export function WeekLimitsSettings({ planner, role }: Props) {
  const readOnly = !canEditRole(role)
  const limits = useMemo(() => weekLimitsOf(planner.settings), [planner.settings])
  const [foods, setFoods] = useState<FoodWithId[]>()
  const [editing, setEditing] = useState<Editing>()
  const [touched, setTouched] = useState(false)
  const [search, setSearch] = useState('')
  const [confirming, setConfirming] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => subscribeFoods(planner.id, setFoods, console.error), [planner.id])

  const byId = useMemo(() => new Map((foods ?? []).map((f) => [f.id, f])), [foods])
  // בלי מאכלים שהועברו לארכיון או נמחקו
  const names = (ids: string[]) =>
    ids.flatMap((id) => {
      const food = byId.get(id)
      return food && !food.archived ? [food.name] : []
    })

  const open = (next: Editing) => {
    setEditing(next)
    setTouched(false)
    setSearch('')
    setFailed(false)
  }

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setFailed(false)
    try {
      await writeOrQueue(action())
      return true
    } catch (error) {
      console.error(error)
      setFailed(true)
      return false
    } finally {
      setBusy(false)
    }
  }

  const known = editing?.foods.filter((id) => byId.has(id)) ?? []
  const max = editing?.max.trim() ? cleanMaxPerWeek(Number(editing.max)) : undefined
  const errors = editing && {
    name: weekLimitNameProblem(
      editing.name,
      limits.filter((l) => l.id !== editing.id),
    ),
    max: max === undefined ? he.weekLimits.invalidMax(MAX_PER_WEEK) : undefined,
    foods: known.length < 2 ? he.weekLimits.pickFoods : undefined,
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (!editing || !errors || errors.name || errors.foods || max === undefined) return
    const limit = { name: editing.name.trim(), max, foods: known }
    if (await run(() => saveWeekLimit(planner.id, limit, editing.id))) setEditing(undefined)
  }

  const form = editing && (
    <form className="form week-limit-form" onSubmit={submit} noValidate>
      <label className="field">
        <span>{he.weekLimits.name}</span>
        <input
          type="text"
          value={editing.name}
          maxLength={LIMITS.weekLimitNameMax}
          placeholder={he.weekLimits.namePlaceholder}
          onChange={(e) => setEditing({ ...editing, name: e.target.value })}
          aria-invalid={touched && Boolean(errors?.name)}
        />
        {touched && errors?.name && <small className="error">{errors.name}</small>}
      </label>
      <label className="field">
        <span>{he.weekLimits.max}</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_PER_WEEK}
          value={editing.max}
          onChange={(e) => setEditing({ ...editing, max: e.target.value })}
          aria-invalid={touched && Boolean(errors?.max)}
        />
        {touched && errors?.max && <small className="error">{errors.max}</small>}
      </label>
      <FoodsPicker
        allFoods={foods ?? []}
        selected={editing.foods}
        onChange={(ids) => setEditing({ ...editing, foods: ids })}
        search={search}
        onSearch={setSearch}
        labels={LABELS}
        allow={() => true}
        max={LIMITS.weekLimitFoodsMax}
      />
      {touched && errors?.foods && <small className="error">{errors.foods}</small>}
      <div className="form-actions">
        <button type="submit" className="button-primary" disabled={busy || !foods}>
          {he.weekLimits.save}
        </button>
        <button
          type="button"
          className="button-secondary"
          disabled={busy}
          onClick={() => setEditing(undefined)}
        >
          {he.weekLimits.cancel}
        </button>
      </div>
    </form>
  )

  return (
    <SettingsCard id="week-limits" title={he.weekLimits.title} className="week-limits">
      <p className="muted">{he.weekLimits.hint}</p>
      {limits.length === 0 && !editing && <p className="muted small">{he.weekLimits.empty}</p>}
      {limits.length > 0 && (
        <ul className="member-list">
          {limits.map((l) => (
            <li key={l.id}>
              {editing?.id === l.id ? (
                form
              ) : (
                <>
                  <div className="member-main">
                    <strong>{he.limits.shared(l.name, he.limits.weekMax(l.max))}</strong>
                    <span className="muted small">{names(l.foods).join(', ')}</span>
                  </div>
                  {!readOnly && (
                    <div className="member-actions">
                      {confirming === l.id ? (
                        <>
                          <span className="small">{he.weekLimits.confirmRemove(l.name)}</span>
                          <button
                            type="button"
                            className="button-danger small"
                            disabled={busy}
                            onClick={() => {
                              setConfirming(undefined)
                              void run(() => deleteWeekLimit(planner.id, l.id))
                            }}
                          >
                            {he.weekLimits.yesRemove}
                          </button>
                          <button
                            type="button"
                            className="button-secondary small"
                            onClick={() => setConfirming(undefined)}
                          >
                            {he.weekLimits.cancel}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="button-secondary small"
                            aria-label={he.weekLimits.editOf(l.name)}
                            onClick={() =>
                              open({ id: l.id, name: l.name, max: String(l.max), foods: l.foods })
                            }
                          >
                            {he.weekLimits.edit}
                          </button>
                          <button
                            type="button"
                            className="button-secondary small"
                            aria-label={he.weekLimits.removeOf(l.name)}
                            onClick={() => setConfirming(l.id)}
                          >
                            {he.weekLimits.remove}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && !editing.id && form}
      {!readOnly &&
        !editing &&
        (limits.length >= LIMITS.weekLimitsMax ? (
          <p className="muted small">{he.weekLimits.full}</p>
        ) : (
          <button
            type="button"
            className="button-secondary"
            onClick={() => open({ name: '', max: '', foods: [] })}
          >
            + {he.weekLimits.add}
          </button>
        ))}
      {failed && (
        <p className="error" role="alert">
          {he.weekLimits.error}
        </p>
      )}
    </SettingsCard>
  )
}
