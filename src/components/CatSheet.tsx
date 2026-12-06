import type { Ctx } from '../Kitchen'
import { deleteExtras, setOverride } from '../lib/api'
import { buildList, CATS, completeOrder, norm } from '../lib/shopping'
import { Sheet } from './Sheet'

/** "Wo liegt Feta?" Bereich einer Zeile ändern, die App merkt es sich */
export function CatSheet({ ctx, itemKey, onClose }: { ctx: Ctx; itemKey: string; onClose: () => void }) {
  const { data } = ctx
  const line = buildList(data.recipes, data.list, data.extras, data.marks, data.overrides).find(l => l.key === itemKey)
  if (!line) return null
  const order = completeOrder(data.orders[ctx.store], ctx.store)
  const onlyExtra = line.extraIds.length > 0 && line.srcs.length === 0

  async function pick(c: (typeof order)[number]) {
    onClose()
    await ctx.run(() => setOverride(ctx.hid, norm(line!.name), c), `Gemerkt: ${line!.name} liegt bei ${CATS[c].n}`)
  }

  return (
    <Sheet label="Bereich ändern" onClose={onClose}>
      <h2>Wo liegt {line.name}?</h2>
      <p className="hint">Die App merkt sich das fürs nächste Mal, auch für {data.members.length > 1 ? 'euch beide' : 'die anderen'}.</p>
      <div className="catgrid">
        {order.map(c => (
          <button key={c} aria-pressed={line.cat === c} onClick={() => pick(c)}>
            <span aria-hidden="true">{CATS[c].e}</span>{CATS[c].n}
          </button>
        ))}
      </div>
      {onlyExtra && (
        <button className="textbtn" style={{ marginTop: 8 }}
          onClick={() => { onClose(); void ctx.run(() => deleteExtras(ctx.hid, data, line.extraIds), `${line.name} ist von der Liste.`) }}>
          Von der Liste nehmen
        </button>
      )}
    </Sheet>
  )
}
