import { useState } from 'react'
import type { Ctx } from '../Kitchen'
import { addRecipeToList, deleteRecipe } from '../lib/api'
import { fmt, SRC_LABEL } from '../lib/shopping'
import { Sheet, Stepper } from './Sheet'

export function RecipeDetail({ ctx, id, onClose, onAdded }: { ctx: Ctx; id: string; onClose: () => void; onAdded: () => void }) {
  const r = ctx.data.recipes.find(x => x.id === id)
  const [portions, setPortions] = useState(r?.portions ?? 2)
  const [busy, setBusy] = useState(false)
  if (!r) return null
  const f = portions / r.portions
  const by = ctx.nameOf(r.created_by)

  async function add() {
    setBusy(true)
    let res: { total: number; existed: boolean } | null = null
    const ok = await ctx.run(async () => { res = await addRecipeToList(ctx.hid, ctx.data, r!.id, portions) })
    setBusy(false)
    if (!ok || !res) return
    const { total, existed } = res as { total: number; existed: boolean }
    onClose()
    onAdded()
    ctx.toast(existed ? `${r!.title} stand schon auf der Liste. Jetzt für ${total} Portionen.` : `${r!.title} ist auf der Liste.`)
  }

  async function remove() {
    if (!window.confirm(`„${r!.title}“ wirklich löschen? Das gilt auch für ${ctx.data.members.length > 1 ? 'euch beide' : 'alle'}.`)) return
    if (await ctx.run(() => deleteRecipe(r!.id), 'Rezept gelöscht.')) onClose()
  }

  return (
    <Sheet label={r.title} onClose={onClose}
      hero={
        <div className="hero gingham">
          <div style={{ position: 'absolute', inset: 0, background: r.color, opacity: 0.82 }} />
          <span className="emoji sticker" aria-hidden="true">{r.emoji}</span>
        </div>
      }
      foot={<button className="btn" onClick={add} disabled={busy}>Auf die Liste, {portions} {portions > 1 ? 'Portionen' : 'Portion'}</button>}>
      <h2>{r.title}</h2>
      <div className="srcline">
        <span className="pill">{SRC_LABEL[r.source]}</span>
        {by && <span>von {by}</span>}
        {r.minutes && <span>{r.minutes} Min</span>}
        {r.source_url && <a className="linkbtn" href={r.source_url} target="_blank" rel="noopener noreferrer">Original öffnen</a>}
      </div>

      <Stepper label="Portionen" value={portions} onChange={setPortions} />

      <h3>Zutaten</h3>
      {r.ingredients.length ? (
        <ul className="ings">
          {r.ingredients.map((i, ix) => (
            <li key={ix}><span className="a">{fmt(i.amount == null ? null : i.amount * f, i.unit) || 'nach Gefühl'}</span><span>{i.name}</span></li>
          ))}
        </ul>
      ) : <p className="hint">Keine Zutaten eingetragen.</p>}

      {r.steps.length > 0 && (
        <>
          <h3>So geht's</h3>
          <ol className="steps">{r.steps.map((s, ix) => <li key={ix}><span>{s}</span></li>)}</ol>
        </>
      )}

      <div className="actions">
        <button className="linkbtn" onClick={() => ctx.setSheet({ kind: 'form', id: r.id })}>Bearbeiten</button>
        <button className="linkbtn muted" onClick={remove}>Löschen</button>
      </div>
    </Sheet>
  )
}
