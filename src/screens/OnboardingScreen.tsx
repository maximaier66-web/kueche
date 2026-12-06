import { useState, type FormEvent } from 'react'
import { createHousehold, joinHousehold } from '../lib/api'
import { friendlyError, supabase } from '../lib/supabase'

/** Erster Start: Küche gründen (Max) oder mit Code beitreten (Abby) */
export function OnboardingScreen({ onDone }: { onDone: (householdId: string) => void }) {
  const [name, setName] = useState('')
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      onDone(mode === 'create' ? await createHousehold(name) : await joinHousehold(code, name))
    } catch (err) {
      setError(friendlyError(err))
      setBusy(false)
    }
  }

  return (
    <div className="center">
      <div className="big sticker" aria-hidden="true">🧑‍🍳</div>
      <h1>Willkommen!</h1>
      <p className="sub">Noch ein Schritt, dann geht's los.</p>

      <form className="card" onSubmit={submit}>
        <div className="field">
          <label htmlFor="nm">Wie heißt du?</label>
          <input id="nm" required maxLength={30} value={name} onChange={e => setName(e.target.value)} placeholder="z. B. Max" />
        </div>
        <div className="tabs" role="group" aria-label="Neu oder beitreten">
          <button type="button" aria-pressed={mode === 'create'} onClick={() => setMode('create')}>Neue Küche</button>
          <button type="button" aria-pressed={mode === 'join'} onClick={() => setMode('join')}>Mit Code beitreten</button>
        </div>
        {mode === 'create'
          ? <p className="hint">Danach bekommst du einen Code, mit dem die zweite Person beitritt.</p>
          : (
            <div className="field">
              <label htmlFor="code">Einladungscode</label>
              <input id="code" required maxLength={6} value={code} autoCapitalize="characters"
                onChange={e => setCode(e.target.value.toUpperCase())} placeholder="z. B. 3F9A1C" />
            </div>
          )}
        <button className="btn blue" disabled={busy}>{busy ? 'Moment …' : mode === 'create' ? 'Küche gründen' : 'Beitreten'}</button>
        {error && <div className="msg err" role="alert">{error}</div>}
      </form>

      <button className="link" onClick={() => supabase.auth.signOut()}>Abmelden</button>
    </div>
  )
}
