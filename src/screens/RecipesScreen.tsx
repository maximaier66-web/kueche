import { useState } from 'react'
import type { Ctx } from '../Kitchen'
import { norm, SRC_LABEL, type Source } from '../lib/shopping'

export function RecipesScreen({ ctx }: { ctx: Ctx }) {
  const { data } = ctx
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Source | 'alle'>('alle')

  const nq = norm(q)
  const shown = data.recipes.filter(r =>
    (filter === 'alle' || r.source === filter) &&
    (!nq || norm(r.title).includes(nq) || r.ingredients.some(i => norm(i.name).includes(nq))))
  const onList = new Set(data.list.map(e => e.recipe_id))
  // Filter nur für Quellen zeigen, die es auch gibt
  const sources = (['insta', 'tiktok', 'web', 'eigen'] as Source[]).filter(s => data.recipes.some(r => r.source === s))
  const initials = data.members.map(m => m.display_name.charAt(0).toUpperCase())
  const names = data.members.map(m => m.display_name).join(' und ')

  return (
    <>
      <div className="cloth gingham">
        <button className="who" onClick={() => ctx.setSheet({ kind: 'household' })} aria-label="Eure Küche: Einladungscode und Abmelden">
          {initials.map((i, ix) => <span className="av" key={ix} aria-hidden="true">{i}</span>)}
        </button>
      </div>
      <div className="label">
        <h1>Rezepte</h1>
        <p className="sub">
          {data.recipes.length === 0 ? 'Noch leer, legt los!'
            : `${data.recipes.length} gesammelt${names ? ` von ${names}` : ''}`}
        </p>
        <label className="search">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <span className="sr">Suchen</span>
          <input type="search" placeholder="Rezept oder Zutat suchen" value={q} onChange={e => setQ(e.target.value)} />
        </label>
      </div>

      {sources.length > 1 && (
        <div className="chips" role="group" aria-label="Filter">
          <button className="chip" aria-pressed={filter === 'alle'} onClick={() => setFilter('alle')}>Alle</button>
          {sources.map(s => (
            <button key={s} className="chip" aria-pressed={filter === s} onClick={() => setFilter(s)}>
              {s === 'eigen' ? 'Eigene' : SRC_LABEL[s]}
            </button>
          ))}
        </div>
      )}

      {data.recipes.length === 0 ? (
        <p className="empty">Tipp unten auf das rote Plus und leg euer erstes Rezept an.<br />Tipp: Bei Instagram die Beschreibung kopieren und einfügen, die App sortiert Zutaten und Schritte.</p>
      ) : shown.length ? (
        <div className="grid">
          {shown.map(r => (
            <button key={r.id} className="tile" style={{ background: r.color }} onClick={() => ctx.setSheet({ kind: 'detail', id: r.id })}>
              <span className="src">{SRC_LABEL[r.source]}</span>
              {onList.has(r.id) && <span className="onlist">Auf der Liste</span>}
              <span className="emoji sticker" aria-hidden="true">{r.emoji}</span>
              <span className="t">{r.title}</span>
              <span className="m">{[r.minutes && `${r.minutes} Min`, `${r.portions} ${r.portions > 1 ? 'Portionen' : 'Portion'}`].filter(Boolean).join(', ')}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="empty">Kein Rezept mit „{q}“. Probier eine Zutat, zum Beispiel „Feta“.</p>
      )}
    </>
  )
}
