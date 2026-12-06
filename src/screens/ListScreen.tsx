import { useState, type FormEvent } from 'react'
import type { Ctx } from '../Kitchen'
import { addExtra, clearDone, removeRecipeFromList, setDone } from '../lib/api'
import { buildList, CATS, catOf, completeOrder, fmt, itemKey, parseLine, type Line } from '../lib/shopping'

export function ListScreen({ ctx }: { ctx: Ctx }) {
  const { data, hid } = ctx
  const [text, setText] = useState('')
  // Haken sofort zeigen, nicht erst nach der Antwort vom Server
  const [pending, setPending] = useState<Record<string, boolean>>({})

  const all = buildList(data.recipes, data.list, data.extras, data.marks, data.overrides)
    .map(l => (l.key in pending ? { ...l, done: pending[l.key] } : l))
  const open = all.filter(l => !l.done)
  const done = all.filter(l => l.done)
  const order = completeOrder(data.orders[ctx.store], ctx.store)
  const groups = order.map(c => ({ c, items: open.filter(l => l.cat === c) })).filter(g => g.items.length)
  const recipeById = new Map(data.recipes.map(r => [r.id, r]))

  async function tick(l: Line) {
    const next = !l.done
    setPending(p => ({ ...p, [l.key]: next }))
    await ctx.run(() => setDone(hid, l.key, next))
    setPending(p => { const { [l.key]: _, ...rest } = p; return rest })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const p = parseLine(text)
    if (!p) return
    const cat = catOf(p.name, data.overrides)
    const ok = await ctx.run(() => addExtra(hid, data, p), `Steht bei ${CATS[cat].n}. Über die drei Punkte kannst du das ändern.`)
    if (ok) { setText(''); ctx.setFlashKey(itemKey(p.name, p.unit)) }
  }

  function row(l: Line) {
    const merged = l.parts > 1 && l.amount != null
    const who = l.by.map(ctx.nameOf).filter(Boolean).join(' und ')
    const from = [l.srcs.join(', '), who && `von ${who}`].filter(Boolean).join(', ')
    return (
      <div key={l.key} className={`row${l.done ? ' done' : ''}${ctx.flashKey === l.key ? ' new' : ''}`}
        onAnimationEnd={() => ctx.flashKey === l.key && ctx.setFlashKey(null)}>
        <button className="tick" onClick={() => tick(l)} aria-label={`${l.name} abhaken`} aria-pressed={l.done}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
        </button>
        <button className="main" onClick={() => tick(l)} tabIndex={-1}>
          <span className="name">{l.name}</span>
          {from && <span className="from">{from}</span>}
        </button>
        {l.amount != null && (
          <span className={`amt${merged ? ' merged' : ''}`} title={merged ? 'Aus mehreren Rezepten zusammengezählt' : undefined}>{fmt(l.amount, l.unit)}</span>
        )}
        <button className="more" onClick={() => ctx.setSheet({ kind: 'cat', key: l.key })} aria-label={`Bereich für ${l.name} ändern`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
        </button>
      </div>
    )
  }

  return (
    <>
      <div className="listhead">
        <div>
          <h1>Einkaufen</h1>
          <div className="sub">
            {open.length ? `Noch ${open.length} ${open.length === 1 ? 'Sache' : 'Sachen'}` : all.length ? 'Alles im Wagen' : 'Nichts zu holen'}
            {done.length > 0 && `, ${done.length} im Wagen`}
          </div>
        </div>
        <button className="store" onClick={() => ctx.setSheet({ kind: 'store' })} aria-label={`Supermarkt: ${ctx.store}. Ändern`}>
          {ctx.store}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </div>

      <form className="addrow" onSubmit={submit}>
        <label className="sr" htmlFor="addIn">Etwas dazuschreiben</label>
        <input id="addIn" value={text} onChange={e => setText(e.target.value)} placeholder="Was fehlt noch? z. B. 1 l Hafermilch" autoComplete="off" enterKeyHint="done" />
        <button>Dazu</button>
      </form>

      {data.list.length > 0 && (
        <div className="for" aria-label="Rezepte auf der Liste">
          {data.list.map(e => {
            const r = recipeById.get(e.recipe_id)
            if (!r) return null
            return (
              <span className="forchip" key={e.id}>
                {r.emoji} {r.title}, {e.portions} P.
                <button onClick={() => ctx.run(() => removeRecipeFromList(hid, data, e.id), `${r.title} ist von der Liste.`)} aria-label={`${r.title} von der Liste nehmen`}>×</button>
              </span>
            )
          })}
        </div>
      )}

      {groups.map(g => (
        <section className="aisle" key={g.c}>
          <h2><span className="ae" aria-hidden="true">{CATS[g.c].e}</span>{CATS[g.c].n}<span className="n">{g.items.length}</span></h2>
          <div className="rows">{g.items.map(row)}</div>
        </section>
      ))}

      {!all.length && <p className="empty">Die Liste ist leer. Öffne ein Rezept und setze es auf die Liste, oder schreib oben etwas dazu.</p>}

      {done.length > 0 && (
        <details className="cart" open>
          <summary>Im Wagen ({done.length})</summary>
          <div className="rows">{done.map(row)}</div>
          <button className="textbtn" onClick={() => ctx.run(() => clearDone(hid, data), 'Abgehakte Sachen sind von der Liste.')}>Abgehakte entfernen</button>
        </details>
      )}
    </>
  )
}
