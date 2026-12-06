import type { Ctx } from '../Kitchen'
import { supabase } from '../lib/supabase'
import { Sheet } from './Sheet'

/** Wer ist in der Küche, Einladungscode, Abmelden */
export function HouseholdSheet({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const { data } = ctx
  const full = data.members.length >= 2

  return (
    <Sheet label="Eure Küche" onClose={onClose}>
      <h2>Eure Küche</h2>
      <p className="hint">Dabei: {data.members.map(m => m.display_name).join(' und ')}</p>
      {!full && (
        <>
          <h3>Zweite Person einladen</h3>
          <p className="hint" style={{ marginTop: -4 }}>Sie registriert sich in der App, wählt „Mit Code beitreten“ und gibt diesen Code ein:</p>
          <div className="code" aria-label={`Einladungscode ${data.household.invite_code.split('').join(' ')}`}>{data.household.invite_code}</div>
        </>
      )}
      <h3>Aufs Handy holen</h3>
      <p className="hint" style={{ marginTop: -4 }}>
        iPhone: in Safari auf Teilen, dann „Zum Home-Bildschirm“.<br />
        Android: in Chrome oben rechts auf ⋮, dann „App installieren“ oder „Zum Startbildschirm hinzufügen“.
      </p>
      <button className="btn ghost" style={{ marginTop: 22 }} onClick={() => supabase.auth.signOut()}>Abmelden</button>
    </Sheet>
  )
}
