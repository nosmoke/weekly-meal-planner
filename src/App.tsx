import type { User } from 'firebase/auth'
import { useEffect, useRef } from 'react'
import { useAuth } from './auth/useAuth'
import { AppNav } from './components/AppNav'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { FoodsScreen } from './components/FoodsScreen'
import { HomeScreen } from './components/HomeScreen'
import { NoAccessScreen } from './components/NoAccessScreen'
import { PlannersScreen } from './components/PlannersScreen'
import { ProfileSettings } from './components/ProfileSettings'
import { SessionErrorScreen } from './components/SessionErrorScreen'
import { SettingsScreen } from './components/SettingsScreen'
import { SignInScreen } from './components/SignInScreen'
import { saveThemePreferenceToProfile, selectPlanner } from './data/users'
import { he } from './i18n/he'
import { useHashRoute } from './routing/useHashRoute'
import { useSession } from './session/useSession'
import type { ThemePreference } from './theme/theme'
import { useTheme } from './theme/useTheme'

export function App() {
  const { state, signIn, signOut } = useAuth()
  const theme = useTheme()

  if (state.status === 'signedIn') {
    // key: מצב נקי לכל משתמש שמתחבר
    return <SignedInApp key={state.user.uid} user={state.user} theme={theme} signOut={signOut} />
  }

  return (
    <div className="app">
      <Header theme={theme.preference} onThemeChange={theme.setPreference} />
      <main className="app-main">
        {state.status === 'unconfigured' && <p className="notice">{he.notConfigured}</p>}
        {state.status === 'loading' && <p className="notice">{he.loading}</p>}
        {state.status === 'signedOut' && <SignInScreen onSignIn={signIn} />}
      </main>
      <Footer />
    </div>
  )
}

type SignedInProps = {
  user: User
  theme: ReturnType<typeof useTheme>
  signOut: () => Promise<void>
}

function SignedInApp({ user, theme, signOut }: SignedInProps) {
  const session = useSession(user, theme.preference)
  const route = useHashRoute()

  // הבחירה שבפרופיל חלה בכל המכשירים (DESIGN §7). נטענת פעם אחת, בטעינת הפרופיל.
  const profileTheme = session.status === 'ready' ? session.profile.preferences.theme : undefined
  const syncedTheme = useRef(false)
  useEffect(() => {
    if (!profileTheme || syncedTheme.current) return
    syncedTheme.current = true
    if (profileTheme !== theme.preference) theme.setPreference(profileTheme)
  }, [profileTheme, theme])

  const changeTheme = (pref: ThemePreference) => {
    theme.setPreference(pref)
    if (session.status === 'ready' || session.status === 'noPlanner') {
      saveThemePreferenceToProfile(user.uid, pref).catch(console.error)
    }
  }

  const choosePlanner = (plannerId: string) => {
    selectPlanner(user.uid, plannerId).catch(console.error)
    window.location.hash = '#/'
  }

  return (
    <div className="app">
      <Header theme={theme.preference} onThemeChange={changeTheme} onSignOut={signOut}>
        {session.status === 'ready' && (
          <AppNav
            route={route}
            planners={session.planners}
            currentPlannerId={session.planner.id}
            onSelectPlanner={choosePlanner}
          />
        )}
      </Header>
      <main className="app-main">
        {session.status === 'checking' && <p className="notice">{he.loading}</p>}
        {session.status === 'error' && <SessionErrorScreen error={session.error} />}
        {session.status === 'notAllowed' && (
          <NoAccessScreen email={user.email ?? ''} onSignOut={signOut} />
        )}
        {session.status === 'noPlanner' && (
          <PlannersScreen user={user} planners={[]} onSelect={choosePlanner} />
        )}
        {session.status === 'ready' && route === 'home' && (
          <HomeScreen
            name={session.profile.displayName || user.email || ''}
            planner={session.planner}
          />
        )}
        {session.status === 'ready' && route === 'foods' && (
          <FoodsScreen
            uid={user.uid}
            planner={session.planner}
            role={session.role}
            planners={session.planners}
          />
        )}
        {session.status === 'ready' && route === 'planners' && (
          <PlannersScreen
            user={user}
            planners={session.planners}
            currentPlannerId={session.planner.id}
            onSelect={choosePlanner}
          />
        )}
        {session.status === 'ready' && route === 'settings' && (
          <div className="stack">
            <SettingsScreen
              key={session.planner.id}
              planner={session.planner}
              role={session.role}
            />
            <ProfileSettings uid={user.uid} profile={session.profile} />
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
