import { useState, type FormEvent } from 'react'
import { friendlyError, supabase } from '../lib/supabase'

/** Login und Registrierung mit E-Mail und Passwort */
export function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({
          email, password, options: { emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        if (!data.session) {
          setMessage({ ok: true, text: 'Fast geschafft! Bestätige deine E-Mail über den Link im Postfach und logge dich dann hier ein.' })
          setMode('login')
        }
      }
    } catch (err) {
      setMessage({ ok: false, text: friendlyError(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="center">
      <div className="big sticker" aria-hidden="true">🍅</div>
      <h1>Unsere Küche</h1>
      <p className="sub">{mode === 'login' ? 'Rezepte sammeln, zusammen einkaufen' : 'Neues Konto anlegen'}</p>

      <form className="card" onSubmit={submit}>
        <div className="field">
          <label htmlFor="email">E-Mail</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pw">Passwort</label>
          <input id="pw" type="password" required minLength={8}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password} onChange={e => setPassword(e.target.value)} />
          {mode === 'signup' && <p className="hint">Mindestens 8 Zeichen. Am besten aus dem Passwort-Manager.</p>}
        </div>
        <button className="btn blue" disabled={busy}>{busy ? 'Moment …' : mode === 'login' ? 'Einloggen' : 'Registrieren'}</button>
        {message && <div className={`msg ${message.ok ? 'ok' : 'err'}`} role="status">{message.text}</div>}
      </form>

      <button className="link" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage(null) }}>
        {mode === 'login' ? 'Noch kein Konto? Registrieren' : 'Schon ein Konto? Einloggen'}
      </button>
    </div>
  )
}
