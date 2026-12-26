import type { User } from 'firebase/auth'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from './auth/useAuth'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { SideMenu } from './components/SideMenu'
import { useMediaQuery } from './hooks/useMediaQuery'
import { FoodsScreen } from './components/FoodsScreen'
import { JoinScreen } from './components/JoinScreen'
import { MealTemplatesSettings } from './components/MealTemplatesSettings'
import { NoAccessScreen } from './components/NoAccessScreen'
import { PlannersScreen } from './components/PlannersScreen'
import { ProfileSettings } from './components/ProfileSettings'
import { BackgroundSettings } from './components/BackgroundSettings'
import { ConnectionBanner } from './components/ConnectionBanner'
import { InstallCard } from './components/InstallCard'
import { SessionErrorScreen } from './components/SessionErrorScreen'
import { SettingsScreen } from './components/SettingsScreen'
import { DinersSettings } from './components/DinersSettings'
import { WeekLimitsSettings } from './components/WeekLimitsSettings'
import { GuestCooksSettings } from './components/GuestCooksSettings'
import { SharingSettings } from './components/SharingSettings'
import { SignInScreen } from './components/SignInScreen'
import { VerifyEmailScreen } from './components/VerifyEmailScreen'
import { WeekScreen } from './components/WeekScreen'
import {
  saveBackgroundToProfile,
  saveLayoutToProfile,
  saveStyleToProfile,
  saveThemePreferenceToProfile,
  selectPlanner,
} from './data/users'
import { he } from './i18n/he'
import { parseHash, parseJoinHash, useHash } from './routing/useHashRoute'
import { useSession } from './session/useSession'
import { normalizeTheme, type ThemePreference } from './theme/theme'
import { useTheme } from './theme/useTheme'
import { useBackground } from './theme/useBackground'
import { useStyle } from './theme/useStyle'
import {
  isLayoutPreference,
  isStylePreference,
  type LayoutPreference,
  type StylePreference,
} from './theme/styles'
import { BottomNav } from './components/BottomNav'
import { SigninsScreen } from './components/SigninsScreen'
import { countSignin, isAdmin } from './data/signins'
import { StyleSettings } from './components/StyleSettings'
import { NotificationSettings } from './components/NotificationSettings'
import { ReminderSettings } from './components/ReminderSettings'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { actionFor, emitShortcut, isTyping } from './shortcuts/shortcuts'
import { clearUndo, undoLast } from './shortcuts/undo'
import type { BackgroundPreference } from './theme/backgrounds'

export function App() {
  const {
    state,
    signIn,
    signOut,
    pendingLink,
    cancelLink,
    redirectError,
    sendVerification,
    checkVerified,
  } = useAuth()
  const style = useStyle()
  const theme = useTheme(style.preference)
  const background = useBackground(style.preference)

  if (state.status === 'signedIn') {
    // key: מצב נקי לכל משתמש שמתחבר
    return (
      <SignedInApp
        key={state.user.uid}
        user={state.user}
        theme={theme}
        style={style}
        background={background}
        signOut={signOut}
      />
    )
  }

  return (
    <div className="app">
      <Header kind="signedOut" theme={theme.preference} onThemeChange={theme.setPreference} />
      <main className="app-main">
        {state.status === 'unconfigured' && <p className="notice">{he.notConfigured}</p>}
        {state.status === 'loading' && <p className="notice">{he.loading}</p>}
        {state.status === 'signedOut' && (
          <SignInScreen
            onSignIn={signIn}
            pendingLink={pendingLink}
            onCancelLink={cancelLink}
            redirectError={redirectError}
          />
        )}
        {state.status === 'unverified' && (
          <VerifyEmailScreen
            email={state.user.email}
            onSend={sendVerification}
            onCheck={checkVerified}
            onSignOut={signOut}
          />
        )}
      </main>
      <Footer />
    </div>
  )
}

type SignedInProps = {
  user: User
  theme: ReturnType<typeof useTheme>
  style: ReturnType<typeof useStyle>
  background: ReturnType<typeof useBackground>
  signOut: () => Promise<void>
}

const MENU_ID = 'side-menu'
// מחשב וטאבלט: תפריט קבוע. טלפון (גם לרוחב, כשהמסך נמוך): מגירה
const WIDE_QUERY = '(min-width: 48rem) and (min-height: 30rem)'
const MENU_KEY = 'menuCollapsed'

function loadMenuCollapsed(): boolean {
  try {
    return localStorage.getItem(MENU_KEY) === '1'
  } catch {
    return false
  }
}

function saveMenuCollapsed(collapsed: boolean): void {
  try {
    if (collapsed) localStorage.setItem(MENU_KEY, '1')
    else localStorage.removeItem(MENU_KEY)
  } catch {
    // localStorage לא זמין
  }
}

function SignedInApp({ user, theme, style, background, signOut }: SignedInProps) {
  const hash = useHash()
  const route = parseHash(hash)
  const joinPlannerId = parseJoinHash(hash)

  // תפריט הצד: במסך רחב קבוע, מלא או מקופל לפס אייקונים (הבחירה נשמרת). בטלפון מגירה
  const wide = useMediaQuery(WIDE_QUERY)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(loadMenuCollapsed)
  const menuVisible = wide ? !collapsed : drawerOpen
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])
  const toggleMenu = () => {
    if (!wide) {
      setDrawerOpen((o) => !o)
      return
    }
    setCollapsed((c) => {
      saveMenuCollapsed(!c)
      return !c
    })
  }
  // קישור הצטרפות שנפתח בכניסה הראשונה: הפרופיל ייווצר עם ההצטרפות
  const [initialJoin] = useState(joinPlannerId)
  const session = useSession(user, theme.preference, initialJoin)

  // הבחירה שבפרופיל חלה בכל המכשירים (DESIGN §7). נטענת פעם אחת, בטעינת הפרופיל.
  const profileTheme =
    session.status === 'ready' ? normalizeTheme(session.profile.preferences.theme) : undefined
  const syncedTheme = useRef(false)
  useEffect(() => {
    if (!profileTheme || syncedTheme.current) return
    syncedTheme.current = true
    if (profileTheme !== theme.preference) theme.setPreference(profileTheme)
  }, [profileTheme, theme])

  // הרקע שבפרופיל, כמו ערכת הצבעים: נטען פעם אחת ואז חל בכל המכשירים
  const profileBackground =
    session.status === 'ready' ? session.profile.preferences.background : undefined
  const syncedBackground = useRef(false)
  useEffect(() => {
    if (!profileBackground || syncedBackground.current) return
    syncedBackground.current = true
    if (profileBackground !== background.preference) background.setPreference(profileBackground)
  }, [profileBackground, background])

  // הסגנון שבפרופיל, כמו ערכת הצבעים (DESIGN §7.2)
  const profileStyle = session.status === 'ready' ? session.profile.preferences.style : undefined
  const syncedStyle = useRef(false)
  useEffect(() => {
    if (!isStylePreference(profileStyle) || syncedStyle.current) return
    syncedStyle.current = true
    if (profileStyle !== style.preference) style.setPreference(profileStyle)
  }, [profileStyle, style])

  const profileLayout = session.status === 'ready' ? session.profile.preferences.layout : undefined
  const syncedLayout = useRef(false)
  useEffect(() => {
    if (!isLayoutPreference(profileLayout) || syncedLayout.current) return
    syncedLayout.current = true
    if (profileLayout !== style.layoutPreference) style.setLayoutPreference(profileLayout)
  }, [profileLayout, style])

  // מעקב כניסות (DESIGN §6.1): כל פתיחה נספרת פעם אחת, ובודקים פעם אחת אם המשתמש מנהל
  const ready = session.status === 'ready' || session.status === 'noPlanner'
  const [admin, setAdmin] = useState(false)
  useEffect(() => {
    if (!ready) return
    countSignin(user.uid, user.email ?? '').catch(console.error)
    let active = true
    isAdmin(user.uid).then((a) => active && setAdmin(a))
    return () => {
      active = false
    }
  }, [ready, user.uid, user.email])

  // קיצורי מקלדת (DESIGN §8.1): מאזין אחד לכל האפליקציה, והמסכים מאזינים לפעולות
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [toast, setToast] = useState<string>()
  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(undefined), 3000)
    return () => window.clearTimeout(id)
  }, [toast])
  const plannerId = session.status === 'ready' ? session.planner.id : undefined
  // ביטול חל רק על הלוח שבו נעשתה הפעולה
  useEffect(() => clearUndo(), [plannerId])
  const routeRef = useRef(route)
  useEffect(() => {
    routeRef.current = route
  }, [route])
  useEffect(() => {
    if (!plannerId) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || (event.repeat && event.code === 'KeyZ')) return
      if (isTyping(event.target) || document.querySelector('dialog[open]')) return
      const action = actionFor(event)
      if (!action) return
      const current = routeRef.current
      if ((action === 'prevWeek' || action === 'nextWeek') && current !== 'home') return
      event.preventDefault()
      if (action === 'help') {
        setShortcutsOpen(true)
        return
      }
      if (action === 'undo') {
        undoLast().then(
          (kind) => setToast(kind ? he.shortcuts.undone[kind] : he.shortcuts.nothingToUndo),
          (error) => {
            console.error(error)
            setToast(he.shortcuts.undoFailed)
          },
        )
        return
      }
      const target = action === 'search' ? 'foods' : 'home'
      if (current !== target) window.location.hash = target === 'foods' ? '#/foods' : '#/'
      emitShortcut(action)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [plannerId])

  const changeLayout = (pref: LayoutPreference) => {
    style.setLayoutPreference(pref)
    if (session.status === 'ready' || session.status === 'noPlanner') {
      saveLayoutToProfile(user.uid, pref).catch(console.error)
    }
  }

  const changeStyle = (pref: StylePreference) => {
    style.setPreference(pref)
    if (session.status === 'ready' || session.status === 'noPlanner') {
      saveStyleToProfile(user.uid, pref).catch(console.error)
    }
  }

  const changeBackground = (pref: BackgroundPreference) => {
    background.setPreference(pref)
    if (session.status === 'ready' || session.status === 'noPlanner') {
      saveBackgroundToProfile(user.uid, pref).catch(console.error)
    }
  }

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

  const finishJoin = (plannerId: string, outcome: 'joined' | 'open' | 'skip') => {
    if (outcome === 'open') selectPlanner(user.uid, plannerId).catch(console.error)
    if (session.status === 'firstJoin') session.finish(outcome === 'joined')
    window.location.hash = '#/'
  }

  return (
    <div className="app">
      <Header
        kind="signedIn"
        plannerName={session.status === 'ready' ? session.planner.name : undefined}
        planners={
          session.status === 'ready'
            ? { list: session.planners, currentId: session.planner.id, onSelect: choosePlanner }
            : undefined
        }
        menuOpen={menuVisible}
        onToggleMenu={toggleMenu}
        menuId={MENU_ID}
      />
      <div className="app-shell">
        <SideMenu
          id={MENU_ID}
          docked={wide}
          open={menuVisible}
          onClose={closeDrawer}
          route={route}
          planners={
            session.status === 'ready'
              ? {
                  list: session.planners,
                  currentId: session.planner.id,
                  onSelect: choosePlanner,
                }
              : undefined
          }
          admin={admin}
          onSignOut={signOut}
        />
        <div className="app-content">
          <main
            className={
              route === 'home'
                ? 'app-main wide'
                : route === 'settings'
                  ? 'app-main settings-main'
                  : 'app-main'
            }
          >
            <ConnectionBanner />
            {session.status === 'checking' && <p className="notice">{he.loading}</p>}
            {session.status === 'error' && <SessionErrorScreen error={session.error} />}
            {session.status === 'notAllowed' && (
              <NoAccessScreen email={user.email ?? ''} onSignOut={signOut} />
            )}
            {session.status === 'firstJoin' && (
              <JoinScreen
                user={user}
                plannerId={session.plannerId}
                planners={[]}
                profile={{
                  exists: false,
                  theme: theme.preference,
                  addToAllowlist: !session.allowlisted,
                }}
                onDone={(outcome) => finishJoin(session.plannerId, outcome)}
              />
            )}
            {(session.status === 'ready' || session.status === 'noPlanner') &&
              route === 'join' &&
              joinPlannerId && (
                <JoinScreen
                  key={joinPlannerId}
                  user={user}
                  plannerId={joinPlannerId}
                  planners={session.status === 'ready' ? session.planners : []}
                  profile={{ exists: true, displayName: session.profile.displayName }}
                  onDone={(outcome) => finishJoin(joinPlannerId, outcome)}
                />
              )}
            {session.status === 'noPlanner' && route !== 'join' && (
              <PlannersScreen user={user} planners={[]} onSelect={choosePlanner} />
            )}
            {session.status === 'ready' && route === 'home' && (
              <WeekScreen
                uid={user.uid}
                planner={session.planner}
                role={session.role}
                layout={style.layout}
                reminders={session.profile.preferences.reminders}
              />
            )}
            {admin && route === 'signins' && <SigninsScreen />}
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
              <div className="stack settings-columns">
                <section className="settings-group" aria-labelledby="settings-board">
                  <h2 id="settings-board">{he.settingsGroups.board(session.planner.name)}</h2>
                  <p className="muted small">{he.settingsGroups.boardHint}</p>
                  <SettingsScreen
                    key={session.planner.id}
                    planner={session.planner}
                    role={session.role}
                  />
                  <DinersSettings
                    key={`diners-${session.planner.id}`}
                    planner={session.planner}
                    role={session.role}
                  />
                  <MealTemplatesSettings
                    key={`templates-${session.planner.id}`}
                    planner={session.planner}
                    role={session.role}
                  />
                  <WeekLimitsSettings
                    key={`week-limits-${session.planner.id}`}
                    planner={session.planner}
                    role={session.role}
                  />
                  <GuestCooksSettings
                    uid={user.uid}
                    planner={session.planner}
                    role={session.role}
                  />
                  <SharingSettings
                    uid={user.uid}
                    displayName={session.profile.displayName}
                    planner={session.planner}
                    role={session.role}
                  />
                </section>
                <section className="settings-group" aria-labelledby="settings-personal">
                  <h2 id="settings-personal">{he.settingsGroups.personal}</h2>
                  <p className="muted small">{he.settingsGroups.personalHint}</p>
                  <ProfileSettings
                    user={{ uid: user.uid, email: user.email ?? '' }}
                    profile={session.profile}
                    planners={session.planners}
                  />
                  <StyleSettings
                    value={style.preference}
                    onChange={changeStyle}
                    layout={style.layoutPreference}
                    onLayoutChange={changeLayout}
                    theme={theme.preference}
                    onThemeChange={changeTheme}
                  />
                  <BackgroundSettings
                    value={background.preference}
                    style={style.preference}
                    onChange={changeBackground}
                  />
                  <ReminderSettings uid={user.uid} value={session.profile.preferences.reminders} />
                  <NotificationSettings
                    uid={user.uid}
                    email={session.profile.email}
                    value={session.profile.preferences.notifications}
                  />
                  <InstallCard />
                </section>
              </div>
            )}
          </main>
          <Footer />
        </div>
      </div>
      {shortcutsOpen && <ShortcutsDialog onClose={() => setShortcutsOpen(false)} />}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {session.status === 'ready' && !wide && <BottomNav layout={style.layout} route={route} />}
    </div>
  )
}
