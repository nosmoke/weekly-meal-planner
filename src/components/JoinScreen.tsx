import type { User } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { acceptInvite, loadMyInvite, type InviteWithId } from '../data/sharing'
import type { PlannerWithId } from '../data/types'
import { he } from '../i18n/he'
import type { ThemePreference } from '../theme/theme'

type Props = {
  user: User
  plannerId: string
  /** הלוחות שלי. ריק בכניסה הראשונה, כשעדיין אין פרופיל. */
  planners: PlannerWithId[]
  profile:
    | { exists: true; displayName: string }
    | { exists: false; theme: ThemePreference; addToAllowlist: boolean }
  /** joined: הצטרף עכשיו. open: כבר חבר, פותח את הלוח. skip: ממשיך בלי להצטרף. */
  onDone: (outcome: 'joined' | 'open' | 'skip') => void
}

type Loaded =
  { status: 'loading' } | { status: 'notFound' } | { status: 'pending'; invite: InviteWithId }

/** מסך קישור ההצטרפות (#/join/{plannerId}). DESIGN §6, "זרימת שיתוף". */
export function JoinScreen({ user, plannerId, planners, profile, onDone }: Props) {
  const email = user.email ?? ''
  const alreadyMember = planners.some((p) => p.id === plannerId)
  const [loaded, setLoaded] = useState<{ key: string; value: Loaded }>()
  const [joining, setJoining] = useState(false)
  const [failed, setFailed] = useState(false)

  const key = `${plannerId}:${email}`
  const state: Loaded = loaded?.key === key ? loaded.value : { status: 'loading' }

  useEffect(() => {
    if (alreadyMember) return
    let cancelled = false
    loadMyInvite(plannerId, email)
      .then((invite) => {
        if (cancelled) return
        const value: Loaded =
          invite?.status === 'pending' ? { status: 'pending', invite } : { status: 'notFound' }
        setLoaded({ key: `${plannerId}:${email}`, value })
      })
      .catch((error: unknown) => {
        console.error(error)
        // אין הזמנה ואין גישה ללוח: הכללים מחזירים permission-denied
        if (!cancelled) setLoaded({ key: `${plannerId}:${email}`, value: { status: 'notFound' } })
      })
    return () => {
      cancelled = true
    }
  }, [plannerId, email, alreadyMember])

  const join = async (invite: InviteWithId) => {
    setJoining(true)
    setFailed(false)
    try {
      await acceptInvite(user, plannerId, invite, profile)
      onDone('joined')
    } catch (error) {
      console.error(error)
      setFailed(true)
      setJoining(false)
    }
  }

  return (
    <section className="card centered join">
      <h2>{he.join.title}</h2>
      {alreadyMember ? (
        <>
          <p>{he.join.alreadyMember}</p>
          <button type="button" className="button-primary" onClick={() => onDone('open')}>
            {he.join.open}
          </button>
        </>
      ) : state.status === 'loading' ? (
        <p className="muted">{he.join.loading}</p>
      ) : state.status === 'pending' ? (
        <>
          <p>{he.join.invited(state.invite.plannerName, state.invite.invitedByName)}</p>
          <p>
            {he.join.role(he.planners.roles[state.invite.role])}{' '}
            <span className="muted">{he.sharing.roleHints[state.invite.role]}</span>
          </p>
          <div className="form-actions centered-actions">
            <button
              type="button"
              className="button-primary"
              disabled={joining}
              onClick={() => join(state.invite)}
            >
              {joining ? he.join.joining : he.join.accept}
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={joining}
              onClick={() => onDone('skip')}
            >
              {he.join.decline}
            </button>
          </div>
          {failed && (
            <p className="error" role="alert">
              {he.join.error}
            </p>
          )}
        </>
      ) : (
        <>
          <p>{he.join.notFound(email)}</p>
          <button type="button" className="button-primary" onClick={() => onDone('skip')}>
            {he.join.continue}
          </button>
        </>
      )}
    </section>
  )
}
