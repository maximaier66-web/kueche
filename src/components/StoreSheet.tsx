import { useState } from 'react'
import type { Ctx } from '../Kitchen'
import { setOrder } from '../lib/api'
import { CATS, completeOrder, STORES } from '../lib/shopping'
import { Sheet } from './Sheet'

/** Supermarkt wählen und die Reihenfolge der Gänge einstellen */
export function StoreSheet({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const saved = completeOrder(ctx.data.orders[ctx.store], ctx.store)
  // Lokale Kopie, damit das Verschieben sofort sichtbar ist
  const [local, setLocal] = useState<{ store: string; order: string[] } | null>(null)
  const order = local && local.store === ctx.store ? local.order : saved

  function move(ix: number, d: number) {
    const o = [...order]
    const j = ix + d
    ;[o[ix], o[j]] = [o[j], o[ix]]
    setLocal({ store: ctx.store, order: o })
    void ctx.run(() => setOrder(ctx.hid, ctx.store, o))
  }

  return (
    <Sheet label="Supermarkt" onClose={onClose} foot={<button className="btn blue" onClick={onClose}>Fertig</button>}>
      <h2>Supermarkt</h2>
      <div className="seg" role="group" aria-label="Laden auswählen">
        {STORES.map(s => <button key={s} className="chip" aria-pressed={ctx.store === s} onClick={() => ctx.setStore(s)}>{s}</button>)}
      </div>
      <h3>Reihenfolge der Gänge</h3>
      <p className="hint" style={{ marginTop: -4 }}>Sortiert sie einmal so, wie ihr durch diesen Laden lauft. Die Liste folgt dann dieser Reihenfolge, für euch beide.</p>
      <ol className="order">
        {order.map((c, ix) => {
          const cat = CATS[c as keyof typeof CATS]
          return (
            <li key={c}>
              <span className="pos">{ix + 1}</span>
              <span aria-hidden="true">{cat.e}</span>
              <span className="nm">{cat.n}</span>
              <button onClick={() => move(ix, -1)} disabled={ix === 0} aria-label={`${cat.n} nach oben`}>▲</button>
              <button onClick={() => move(ix, 1)} disabled={ix === order.length - 1} aria-label={`${cat.n} nach unten`}>▼</button>
            </li>
          )
        })}
      </ol>
    </Sheet>
  )
}
