import { useAuth } from './auth/useAuth'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { HomeScreen } from './components/HomeScreen'
import { SignInScreen } from './components/SignInScreen'
import { he } from './i18n/he'

export function App() {
  const { state, signIn, signOut } = useAuth()

  return (
    <div className="app">
      <Header user={state.status === 'signedIn' ? state.user : undefined} onSignOut={signOut} />
      <main className="app-main">
        {state.status === 'unconfigured' && <p className="notice">{he.notConfigured}</p>}
        {state.status === 'loading' && <p className="notice">{he.loading}</p>}
        {state.status === 'signedOut' && <SignInScreen onSignIn={signIn} />}
        {state.status === 'signedIn' && <HomeScreen user={state.user} />}
      </main>
      <Footer />
    </div>
  )
}
