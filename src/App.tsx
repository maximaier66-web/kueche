// Der Türsteher: Wer bist du (Login)? Zu welchem Haushalt gehörst du?
// Erst wenn beides klar ist, geht es in die eigentliche App (Kitchen).
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { configured, friendlyError, supabase } from './lib/supabase'
import { myHouseholdId } from './lib/api'
import { AuthScreen } from './screens/AuthScreen'
import { OnboardingScreen } from './screens/OnboardingScreen'
import { Kitchen } from './Kitchen'

export function Loading({ text }: { text: string }) {
  return (
    <div className="center">
      <div className="big"><span className="pot" aria-hidden="true">🍲</span></div>
      <p className="sub" role="status">{text}</p>
    </div>
  )
}

/** undefined = wird noch geprüft, null = nicht eingeloggt */
function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  return session
}

function HouseholdGate({ userId }: { userId: string }) {
  const [hid, setHid] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    myHouseholdId(userId)
      .then(h => { if (active) setHid(h) })
      .catch(err => { if (active) setError(friendlyError(err)) })
    return () => { active = false }
  }, [userId])

  if (error) return <Loading text={`Das hat nicht geklappt: ${error}`} />
  if (hid === undefined) return <Loading text="Die Küche wird aufgeschlossen …" />
  if (hid === null) return <OnboardingScreen onDone={setHid} />
  return <Kitchen userId={userId} householdId={hid} />
}

export default function App() {
  const session = useSession()
  return (
    <div className="app">
      {!configured ? <Loading text="Die Zugangsdaten zur Datenbank fehlen noch (Datei .env.local)." />
        : session === undefined ? <Loading text="Einen Moment …" />
          : session === null ? <AuthScreen />
            : <HouseholdGate key={session.user.id} userId={session.user.id} />}
    </div>
  )
}
