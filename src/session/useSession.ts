import type { User } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { isAllowed } from '../data/allowlist'
import { subscribeMyPlanners } from '../data/planners'
import type { PlannerWithId, Role, UserProfile } from '../data/types'
import { createProfileWithFirstPlanner, profileExists, subscribeProfile } from '../data/users'
import { he } from '../i18n/he'
import type { ThemePreference } from '../theme/theme'
import { pickPlanner } from './pickPlanner'

export type Session =
  | { status: 'checking' }
  | { status: 'notAllowed' }
  | { status: 'error'; error: Error }
  | { status: 'noPlanner'; profile: UserProfile }
  | {
      status: 'ready'
      profile: UserProfile
      planners: PlannerWithId[]
      planner: PlannerWithId
      role: Role
    }

/**
 * אחרי התחברות: בודק את רשימת המורשים, יוצר פרופיל ולוח ראשון בכניסה הראשונה,
 * ומאזין לפרופיל וללוחות של המשתמש.
 */
export function useSession(user: User, initialTheme: ThemePreference): Session {
  const [allowed, setAllowed] = useState<boolean>()
  const [bootstrapped, setBootstrapped] = useState(false)
  const [profile, setProfile] = useState<UserProfile>()
  const [planners, setPlanners] = useState<PlannerWithId[]>()
  const [error, setError] = useState<Error>()

  // 1. רשימת מורשים, ויצירת פרופיל ולוח ראשון אם צריך
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const ok = await isAllowed(user.email ?? '')
      if (cancelled) return
      setAllowed(ok)
      if (!ok) return
      if (!(await profileExists(user.uid))) {
        await createProfileWithFirstPlanner(user, he.planners.firstPlannerName, initialTheme)
      }
      if (!cancelled) setBootstrapped(true)
    })().catch((e: Error) => !cancelled && setError(e))
    return () => {
      cancelled = true
    }
    // initialTheme נקרא רק בכניסה הראשונה, ולכן הוא לא תלות
  }, [user]) // oxlint-disable-line react-hooks/exhaustive-deps

  // 2. האזנה לפרופיל וללוחות
  useEffect(() => {
    if (!bootstrapped) return
    const stopProfile = subscribeProfile(user.uid, setProfile, setError)
    const stopPlanners = subscribeMyPlanners(user.uid, setPlanners, setError)
    return () => {
      stopProfile()
      stopPlanners()
    }
  }, [bootstrapped, user.uid])

  if (error) return { status: 'error', error }
  if (allowed === false) return { status: 'notAllowed' }
  if (!profile || !planners) return { status: 'checking' }

  const planner = pickPlanner(planners, profile.defaultPlannerId)
  if (!planner) return { status: 'noPlanner', profile }
  return {
    status: 'ready',
    profile,
    planners,
    planner,
    role: planner.members[user.uid],
  }
}
