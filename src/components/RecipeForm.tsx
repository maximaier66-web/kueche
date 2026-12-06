import { useState } from 'react'
import type { Ctx } from '../Kitchen'
import { saveRecipe } from '../lib/api'
import { CATS, catOf, COLORS, EMOJIS, fmt, guessEmoji, lineOf, parseLine, sourceOf, splitRecipeText } from '../lib/shopping'
import { Sheet, Stepper } from './Sheet'

/** Neues Rezept anlegen oder ein bestehendes bearbeiten */
export function RecipeForm({ ctx, id, onClose, onSaved }: { ctx: Ctx; id?: string; onClose: () => void; onSaved: (id: string) => void }) {
  const existing = id ? ctx.data.recipes.find(r => r.id === id) : undefined
  const [url, setUrl] = useState(existing?.source_url ?? '')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [portions, setPortions] = useState(existing?.portions ?? 2)
  const [minutes, setMinutes] = useState(existing?.minutes ? String(existing.minutes) : '')
  const [emoji, setEmoji] = useState<string | null>(existing?.emoji ?? null)
  const [ings, setIngs] = useState(existing ? existing.ingredients.map(lineOf).join('\n') : '')
  const [steps, setSteps] = useState(existing ? existing.steps.join('\n') : '')
  const [pasteOpen, setPasteOpen] = useState(!existing)
  const [pasted, setPasted] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const lines = ings.split('\n').map(parseLine).filter(p => p !== null)
  const shownEmoji = emoji ?? guessEmoji(title)

  function applyPaste() {
    const r = splitRecipeText(pasted)
    if (!r.ingredients.length && !r.steps.length) {
      setError('Darin habe ich keine Zutaten gefunden. Trag sie unten von Hand ein.')
      return
    }
    setIngs(r.ingredients.join('\n'))
    setSteps(r.steps.join('\n'))
    // Erste Zeile ohne Emoji als Namensvorschlag, wenn noch keiner da ist
    if (!title.trim()) {
      const first = pasted.split('\n').map(l => l.trim()).find(Boolean) ?? ''
      // Emojis, Flaggen (🇹🇷 sind zwei "Regional Indicator"-Zeichen) und Verbinder entfernen
      if (first.length <= 60) setTitle(first.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u{FE0F}\u{200D}]/gu, '').replace(/[!.]+$/, '').trim())
    }
    setPasteOpen(false)
    setError(null)
    ctx.toast(`${r.ingredients.length} Zutaten und ${r.steps.length} Schritte erkannt. Kurz prüfen.`)
  }

  async function save() {
    setError(null)
    if (!title.trim()) { setError('Gib dem Rezept einen Namen.'); return }
    if (!lines.length) { setError('Trag mindestens eine Zutat ein.'); return }
    const u = url.trim()
    if (u && !/^https?:\/\//i.test(u)) { setError('Der Link muss mit https:// anfangen.'); return }
    const min = parseInt(minutes, 10)
    setBusy(true)
    let newId = id
    const ok = await ctx.run(async () => {
      newId = await saveRecipe(ctx.hid, {
        title: title.trim().slice(0, 80),
        source: sourceOf(u),
        source_url: u || null,
        minutes: Number.isFinite(min) && min > 0 ? Math.min(min, 1440) : null,
        portions,
        emoji: shownEmoji,
        color: existing?.color ?? COLORS[ctx.data.recipes.length % COLORS.length],
        ingredients: lines.slice(0, 80).map(l => ({ name: l.name.slice(0, 80), amount: l.amount, unit: l.unit })),
        steps: steps.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 60),
      }, id)
    }, existing ? 'Gespeichert.' : `Gespeichert: ${title.trim()}`)
    setBusy(false)
    if (ok && newId) onSaved(newId)
  }

  return (
    <Sheet label={existing ? 'Rezept bearbeiten' : 'Neues Rezept'} onClose={onClose}
      foot={<button className="btn" onClick={save} disabled={busy}>{busy ? 'Moment …' : 'Rezept speichern'}</button>}>
      <h2>{existing ? 'Bearbeiten' : 'Neues Rezept'}</h2>

      {pasteOpen ? (
        <div className="paste">
          <b>Text aus Instagram einfügen</b>
          <div>Im Video auf „…“ und die Beschreibung kopieren, hier einfügen. Die App sortiert Zutaten und Schritte.</div>
          <textarea rows={5} value={pasted} onChange={e => setPasted(e.target.value)} placeholder="Zutaten:&#10;750 g Mascarpone&#10;…" aria-label="Rezepttext einfügen" />
          <div className="row2">
            <button type="button" onClick={applyPaste} disabled={!pasted.trim()}>Aufteilen</button>
            <button type="button" className="plain" onClick={() => setPasteOpen(false)}>Selbst eintragen</button>
          </div>
        </div>
      ) : (
        <button type="button" className="linkbtn" style={{ marginTop: 12 }} onClick={() => setPasteOpen(true)}>Text aus Instagram einfügen</button>
      )}

      <div className="field">
        <label htmlFor="ti">Name</label>
        <input id="ti" value={title} onChange={e => setTitle(e.target.value)} placeholder="z. B. Omas Linsensuppe" maxLength={80} />
      </div>

      <div className="field">
        <span className="lbl">Bild</span>
        <div className="emojis" role="group" aria-label="Bild auswählen">
          {[...new Set([shownEmoji, ...EMOJIS])].map(e => (
            <button type="button" key={e} aria-pressed={e === shownEmoji} onClick={() => setEmoji(e)}>{e}</button>
          ))}
        </div>
      </div>

      <Stepper label="Reicht für" value={portions} onChange={setPortions} />

      <div className="field">
        <label htmlFor="zu">Zutaten, eine pro Zeile</label>
        <textarea id="zu" rows={6} value={ings} onChange={e => setIngs(e.target.value)} placeholder={'200 g Nudeln\n2 Zehen Knoblauch'} />
        {lines.length > 0 && (
          <div className="parsed" aria-label="So versteht die App die Zutaten">
            {lines.map((l, ix) => {
              const c = catOf(l.name, ctx.data.overrides)
              return <div key={ix}><span className="pa">{l.amount != null ? fmt(l.amount, l.unit) : 'nach Gefühl'}</span><span>{l.name}</span><span className="pc">{CATS[c].e} {CATS[c].n}</span></div>
            })}
          </div>
        )}
      </div>

      <div className="field">
        <label htmlFor="st">Zubereitung, ein Schritt pro Zeile</label>
        <textarea id="st" rows={4} value={steps} onChange={e => setSteps(e.target.value)} />
      </div>

      <div className="field">
        <label htmlFor="url">Link zum Original (optional)</label>
        <input id="url" type="url" inputMode="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://www.instagram.com/…" />
      </div>

      <div className="field">
        <label htmlFor="min">Dauer in Minuten (optional)</label>
        <input id="min" type="number" inputMode="numeric" min={1} max={1440} value={minutes} onChange={e => setMinutes(e.target.value)} />
      </div>

      {error && <div className="msg err" role="alert">{error}</div>}
    </Sheet>
  )
}
