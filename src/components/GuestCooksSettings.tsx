import { useState, type FormEvent } from 'react'
import { cookName, cookOptions } from '../cooks/cooks'
import { addGuestCook, deleteGuestCook, linkGuestCook, renameGuestCook } from '../data/guestCooks'
import { canEditRole, LIMITS, type PlannerWithId, type Role } from '../data/types'
import { he } from '../i18n/he'
import { SettingsCard } from './SettingsCard'

type Props = {
  uid: string
  planner: PlannerWithId
  role: Role
}

/** v2.5.0: מבשלים בלי חשבון, וחיבור שלהם לחשבון של חבר בלוח (DESIGN §5.8). */
export function GuestCooksSettings({ uid, planner, role }: Props) {
  const readOnly = !canEditRole(role)
  const guests = Object.entries(planner.settings.guestCooks ?? {})
    .map(([id, g]) => ({ id, ...g, name: cookName(planner, id) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'he'))
  // חברים שאפשר לחבר אליהם מבשל: מי שעוד לא מיוצג על ידי מבשל בלי חשבון
  const linkable = cookOptions(planner).filter((c) => planner.memberIds.includes(c.id))
  const [name, setName] = useState('')
  const [touched, setTouched] = useState(false)
  const [editing, setEditing] = useState<{ id: string; name: string }>()
  const [confirming, setConfirming] = useState<string>()
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  const taken = (value: string, except?: string) =>
    cookOptions(planner).some((c) => c.id !== except && c.name === value)
  const problem = (value: string, except?: string) => {
    const trimmed = value.trim()
    if (!trimmed || trimmed.length > LIMITS.guestCookNameMax) return he.guestCooks.invalidName
    if (taken(trimmed, except)) return he.guestCooks.duplicate
    return undefined
  }
  const full = guests.length >= LIMITS.guestCooksMax

  const run = async (action: () => Promise<unknown>) => {
    setFailed(false)
    setBusy(true)
    try {
      await action()
      return true
    } catch (error) {
      console.error(error)
      setFailed(true)
      return false
    } finally {
      setBusy(false)
    }
  }

  const add = async (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (problem(name) || full) return
    // השדה מתרוקן מיד, כדי שאפשר יהיה להוסיף עוד אחד בלי לחכות לשרת
    const added = name.trim()
    setName('')
    setTouched(false)
    if (!(await run(() => addGuestCook(planner.id, added)))) setName(added)
  }

  const saveName = async (event: FormEvent) => {
    event.preventDefault()
    if (!editing || problem(editing.name, editing.id)) return
    const { id, name: renamed } = editing
    setEditing(undefined)
    if (!(await run(() => renameGuestCook(planner.id, id, renamed.trim())))) {
      setEditing({ id, name: renamed })
    }
  }

  const addProblem = touched ? problem(name) : undefined
  const editProblem = editing ? problem(editing.name, editing.id) : undefined

  return (
    <SettingsCard id="guest-cooks" title={he.guestCooks.title} className="guest-cooks">
      <p className="muted">{he.guestCooks.hint}</p>
      {guests.length === 0 ? (
        <p className="muted small">{he.guestCooks.empty}</p>
      ) : (
        <ul className="member-list">
          {guests.map((g) => {
            const account = g.uid ?? g.id
            const linked = planner.memberIds.includes(account)
            return (
              <li key={g.id}>
                {editing?.id === g.id ? (
                  <form className="member-main guest-rename" onSubmit={saveName}>
                    <input
                      aria-label={he.guestCooks.renameOf(g.name)}
                      value={editing.name}
                      maxLength={LIMITS.guestCookNameMax}
                      onChange={(e) => setEditing({ id: g.id, name: e.target.value })}
                      aria-invalid={Boolean(editProblem)}
                    />
                    {editProblem && <small className="error">{editProblem}</small>}
                    <div className="member-actions">
                      <button
                        type="submit"
                        className="button-primary small"
                        disabled={busy || Boolean(editProblem)}
                      >
                        {he.guestCooks.save}
                      </button>
                      <button
                        type="button"
                        className="button-secondary small"
                        onClick={() => setEditing(undefined)}
                      >
                        {he.guestCooks.cancel}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="member-main">
                      <strong>{g.name}</strong>
                      <span className="muted small">
                        {linked
                          ? he.guestCooks.linked(cookName(planner, account))
                          : he.guestCooks.noAccount}
                      </span>
                    </div>
                    {!readOnly &&
                      (confirming === g.id ? (
                        <div className="member-actions">
                          <span className="small">{he.guestCooks.confirmRemove(g.name)}</span>
                          <button
                            type="button"
                            className="button-danger small"
                            disabled={busy}
                            onClick={() => {
                              setConfirming(undefined)
                              void run(() => deleteGuestCook(planner.id, g.id))
                            }}
                          >
                            {he.guestCooks.yesRemove}
                          </button>
                          <button
                            type="button"
                            className="button-secondary small"
                            onClick={() => setConfirming(undefined)}
                          >
                            {he.guestCooks.cancel}
                          </button>
                        </div>
                      ) : (
                        <div className="member-actions">
                          {!linked && linkable.length > 0 && (
                            <select
                              aria-label={he.guestCooks.linkOf(g.name)}
                              value=""
                              disabled={busy}
                              onChange={(e) => {
                                const member = e.target.value
                                if (member)
                                  void run(() => linkGuestCook(planner, g.id, member, uid))
                              }}
                            >
                              <option value="">{he.guestCooks.linkPlaceholder}</option>
                              {linkable.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          )}
                          {!linked && (
                            <button
                              type="button"
                              className="button-secondary small"
                              onClick={() => setEditing({ id: g.id, name: g.name })}
                            >
                              {he.guestCooks.rename}
                            </button>
                          )}
                          <button
                            type="button"
                            className="button-secondary small"
                            aria-label={he.guestCooks.removeOf(g.name)}
                            onClick={() => setConfirming(g.id)}
                          >
                            {he.guestCooks.remove}
                          </button>
                        </div>
                      ))}
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {!readOnly && (
        <form className="form guest-add" onSubmit={add}>
          <label className="field">
            <span>{he.guestCooks.name}</span>
            <input
              value={name}
              maxLength={LIMITS.guestCookNameMax}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(addProblem)}
              disabled={full}
            />
            {addProblem && <small className="error">{addProblem}</small>}
            {full && <small className="muted">{he.guestCooks.full}</small>}
          </label>
          <div className="form-actions">
            <button type="submit" className="button-primary" disabled={busy || full}>
              {he.guestCooks.add}
            </button>
          </div>
        </form>
      )}
      {failed && (
        <p className="error" role="alert">
          {he.guestCooks.error}
        </p>
      )}
    </SettingsCard>
  )
}
