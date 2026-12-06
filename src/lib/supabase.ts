// Die Verbindung zur Datenbank. Die Werte kommen aus .env.local (nicht in Git).
// Der "publishable key" ist öffentlich: Sicherheit kommt von den RLS-Regeln in der Datenbank.
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const configured = Boolean(url && key)

// Ohne Zugangsdaten zeigt die App einen Hinweis statt abzustürzen (siehe App.tsx)
export const supabase = createClient(url || 'https://fehlt.supabase.co', key || 'fehlt')

/** Übersetzt typische Fehlermeldungen von Supabase ins Deutsche */
export function friendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message
    : typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message)
      : String(err)
  const map: [RegExp, string][] = [
    [/Invalid login credentials/i, 'E-Mail oder Passwort stimmt nicht.'],
    [/Email not confirmed/i, 'Bitte bestätige zuerst deine E-Mail (Link im Postfach).'],
    [/User already registered/i, 'Diese E-Mail ist schon registriert. Bitte einloggen.'],
    [/Password should be at least/i, 'Das Passwort muss mindestens 8 Zeichen haben.'],
    [/Signups not allowed/i, 'Neue Konten sind abgeschaltet.'],
    [/rate limit/i, 'Zu viele Versuche. Bitte kurz warten und nochmal probieren.'],
    [/Failed to fetch|NetworkError|Load failed/i, 'Keine Verbindung. Bist du online?'],
  ]
  return map.find(([re]) => re.test(msg))?.[1] ?? msg
}
