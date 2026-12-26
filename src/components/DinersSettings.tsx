import { useState, type FormEvent } from 'react'
import { cookOptions } from '../cooks/cooks'
import { saveDiners } from '../data/diners'
import {
  LIMITS,
  canEditRole,
  dinersFor,
  visibleMealTypes,
  type PlannerSettings,
  type PlannerWithId,
  type Role,
} from '../data/types'
import {
  addDiner,
  defaultEaters,
  newDinerId,
  removeDiner,
  renameDiner,
  setDefaultGuests,
  toggleDinerMeal,
  type DinersChange,
} from '../diners/diners'
import { he } from '../i18n/he'
import { writeOrQueue } from '../net/offline'
import { Stepper } from './EatersPicker'
import { SettingsCard } from './SettingsCard'

type Props = {
  planner: PlannerWithId
  role: Role
}

/** v2.24.0: רשימת הסועדים, ומי אוכל בדרך כלל בכל ארוחה (DESIGN §5.17) */
export function DinersSettings({ planner, role }: Props) {
  const readOnly = !canEditRole(role)
  // מה שנלחץ מוצג מיד, עד שהלוח המעודכן מגיע מ-Firestore. כך גם לחיצות מהירות מצטברות
  const [draft, setDraft] = useState<{ base: PlannerSettings; change: DinersChange }>()
  const settings =
    draft?.base === planner.settings ? { ...planner.settings, ...draft.change } : planner.settings
  const diners = settings.diners ?? []
  const shownMeals = visibleMealTypes(settings)
  const [name, setName] = useState('')
  const [touched, setTouched] = useState(false)
  const [editing, setEditing] = useState<{ id: string; name: string }>()
  const [confirming, setConfirming] = useState<string>()
  const [failed, setFailed] = useState(false)

  const problem = (value: string, except?: string) => {
    const trimmed = value.trim()
    if (!trimmed || trimmed.length > LIMITS.dinerNameMax) return he.diners.invalidName
    if (diners.some((d) => d.id !== except && d.name === trimmed)) return he.diners.duplicate
    return undefined
  }
  const full = diners.length >= LIMITS.dinersMax
  // חברי הלוח והמבשלים שעוד לא ברשימה, להוספה בלחיצה
  const known = cookOptions(planner).filter((c) => c.name !== '?' && problem(c.name) === undefined)

  const save = (change: DinersChange) => {
    setFailed(false)
    setDraft({ base: planner.settings, change })
    writeOrQueue(saveDiners(planner.id, change)).catch((error: unknown) => {
      console.error(error)
      setDraft(undefined)
      setFailed(true)
    })
  }
  const add = (value: string) => save(addDiner(settings, newDinerId(), value.trim()))

  const submitNew = (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (problem(name) || full) return
    add(name)
    setName('')
    setTouched(false)
  }
  const submitName = (event: FormEvent) => {
    event.preventDefault()
    if (!editing || problem(editing.name, editing.id)) return
    save(renameDiner(settings, editing.id, editing.name.trim()))
    setEditing(undefined)
  }

  const addProblem = touched ? problem(name) : undefined
  const editProblem = editing ? problem(editing.name, editing.id) : undefined

  return (
    <SettingsCard id="diners" title={he.diners.title} className="diners-settings">
      <p className="muted">{he.diners.hint}</p>
      {diners.length === 0 ? (
        <p className="muted small">{he.diners.empty}</p>
      ) : (
        <>
          <ul className="member-list">
            {diners.map((d) => (
              <li key={d.id}>
                {editing?.id === d.id ? (
                  <form className="member-main guest-rename" onSubmit={submitName}>
                    <input
                      aria-label={he.diners.renameOf(d.name)}
                      value={editing.name}
                      maxLength={LIMITS.dinerNameMax}
                      onChange={(e) => setEditing({ id: d.id, name: e.target.value })}
                      aria-invalid={Boolean(editProblem)}
                    />
                    {editProblem && <small className="error">{editProblem}</small>}
                    <div className="member-actions">
                      <button
                        type="submit"
                        className="button-primary small"
                        disabled={Boolean(editProblem)}
                      >
                        {he.diners.save}
                      </button>
                      <button
                        type="button"
                        className="button-secondary small"
                        onClick={() => setEditing(undefined)}
                      >
                        {he.diners.cancel}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="member-main">
                      <strong>{d.name}</strong>
                    </div>
                    {!readOnly &&
                      (confirming === d.id ? (
                        <div className="member-actions">
                          <span className="small">{he.diners.confirmRemove(d.name)}</span>
                          <button
                            type="button"
                            className="button-danger small"
                            onClick={() => {
                              setConfirming(undefined)
                              save(removeDiner(settings, d.id))
                            }}
                          >
                            {he.diners.yesRemove}
                          </button>
                          <button
                            type="button"
                            className="button-secondary small"
                            onClick={() => setConfirming(undefined)}
                          >
                            {he.diners.cancel}
                          </button>
                        </div>
                      ) : (
                        <div className="member-actions">
                          <button
                            type="button"
                            className="button-secondary small"
                            aria-label={he.diners.renameButton(d.name)}
                            onClick={() => setEditing({ id: d.id, name: d.name })}
                          >
                            {he.diners.rename}
                          </button>
                          <button
                            type="button"
                            className="button-secondary small"
                            aria-label={he.diners.removeOf(d.name)}
                            onClick={() => setConfirming(d.id)}
                          >
                            {he.diners.remove}
                          </button>
                        </div>
                      ))}
                  </>
                )}
              </li>
            ))}
          </ul>

          <fieldset className="field meal-cooks" disabled={readOnly}>
            <legend>{he.diners.defaultsTitle}</legend>
            <small className="muted">{he.diners.defaultsHint}</small>
            <div className="meal-cooks-wrap">
              <table className="meal-cooks-table diners-table">
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="visually-hidden">{he.diners.name}</span>
                    </th>
                    {shownMeals.map((m) => (
                      <th key={m} scope="col">
                        {he.mealTypes[m]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {diners.map((d) => (
                    <tr key={d.id}>
                      <th scope="row">{d.name}</th>
                      {shownMeals.map((m) => (
                        <td key={m}>
                          <input
                            type="checkbox"
                            aria-label={he.diners.eats(d.name, he.mealTypes[m])}
                            checked={d.meals.includes(m)}
                            onChange={() => save(toggleDinerMeal(settings, d.id, m))}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">{he.diners.guests}</th>
                    {shownMeals.map((m) => {
                      const { guests } = defaultEaters(settings, m)
                      return (
                        <td key={m}>
                          <Stepper
                            label={he.diners.guestsOf(he.mealTypes[m])}
                            value={guests}
                            max={guests + LIMITS.dinersMax - dinersFor(settings, m)}
                            disabled={readOnly}
                            onChange={(n) => save(setDefaultGuests(settings, m, n))}
                          />
                        </td>
                      )
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </fieldset>
        </>
      )}

      {!readOnly && !full && known.length > 0 && (
        <div className="field">
          <span className="muted small">{he.diners.fromBoard}</span>
          <ul className="chip-row">
            {known.map((c) => (
              <li key={c.id}>
                <button type="button" className="chip" onClick={() => add(c.name)}>
                  + {c.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!readOnly && (
        <form className="form guest-add" onSubmit={submitNew}>
          <label className="field">
            <span>{he.diners.name}</span>
            <input
              value={name}
              maxLength={LIMITS.dinerNameMax}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(addProblem)}
              disabled={full}
            />
            {addProblem && <small className="error">{addProblem}</small>}
            {full && <small className="muted">{he.diners.full}</small>}
          </label>
          <div className="form-actions">
            <button type="submit" className="button-primary" disabled={full}>
              {he.diners.add}
            </button>
          </div>
        </form>
      )}
      {failed && (
        <p className="error" role="alert">
          {he.diners.error}
        </p>
      )}
    </SettingsCard>
  )
}
