import type { User } from 'firebase/auth'
import { useState, type FormEvent } from 'react'
import { LIMITS, type PlannerWithId } from '../data/types'
import { createPlannerAndSelect } from '../data/users'
import { he } from '../i18n/he'

type Props = {
  user: User
  planners: PlannerWithId[]
  currentPlannerId?: string
  onSelect: (plannerId: string) => void
}

export function PlannersScreen({ user, planners, currentPlannerId, onSelect }: Props) {
  const [name, setName] = useState('')
  const [withSeed, setWithSeed] = useState(true)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const trimmed = name.trim()
  const valid = trimmed.length > 0 && trimmed.length <= LIMITS.plannerNameMax

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault()
    if (!valid) return
    setBusy(true)
    setFailed(false)
    try {
      await createPlannerAndSelect(user, trimmed, withSeed)
      setName('')
      window.location.hash = '#/'
    } catch (error) {
      console.error(error)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <section className="card">
        <h2>{he.planners.title}</h2>
        {planners.length === 0 ? (
          <p>{he.planners.noPlanner}</p>
        ) : (
          <>
            <p className="muted">{he.planners.intro}</p>
            <ul className="planner-list">
              {planners.map((p) => {
                const active = p.id === currentPlannerId
                return (
                  <li key={p.id} className={active ? 'active' : undefined}>
                    <div>
                      <strong>{p.name}</strong>
                      <span className="role-badge">{he.planners.roles[p.members[user.uid]]}</span>
                    </div>
                    {active ? (
                      <span className="badge">{he.planners.active}</span>
                    ) : (
                      <button
                        type="button"
                        className="button-secondary"
                        onClick={() => onSelect(p.id)}
                      >
                        {he.planners.open}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </section>

      <section className="card">
        <h2>{he.planners.createTitle}</h2>
        <form className="inline-form" onSubmit={handleCreate}>
          <input
            type="text"
            value={name}
            maxLength={LIMITS.plannerNameMax}
            placeholder={he.planners.namePlaceholder}
            aria-label={he.settings.name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="button-primary" disabled={!valid || busy}>
            {busy ? he.planners.creating : he.planners.create}
          </button>
        </form>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={withSeed}
            onChange={(e) => setWithSeed(e.target.checked)}
          />
          {he.planners.withSeed}
        </label>
        {failed && (
          <p className="error" role="alert">
            {he.settings.error}
          </p>
        )}
      </section>
    </div>
  )
}
