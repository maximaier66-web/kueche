// Die eigentliche App: lädt die Daten, hört auf Änderungen von der anderen Person
// und entscheidet, welcher Bildschirm und welches Blatt (Sheet) gerade sichtbar ist.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loadAll, subscribe } from './lib/api'
import { friendlyError } from './lib/supabase'
import { buildList, STORES, type Store } from './lib/shopping'
import type { KitchenData } from './types'
import { Loading } from './App'
import { RecipesScreen } from './screens/RecipesScreen'
import { ListScreen } from './screens/ListScreen'
import { RecipeDetail } from './components/RecipeDetail'
import { RecipeForm } from './components/RecipeForm'
import { CatSheet } from './components/CatSheet'
import { StoreSheet } from './components/StoreSheet'
import { HouseholdSheet } from './components/HouseholdSheet'

export type SheetState =
  | { kind: 'detail'; id: string }
  | { kind: 'form'; id?: string }
  | { kind: 'cat'; key: string }
  | { kind: 'store' }
  | { kind: 'household' }
  | null

export interface Ctx {
  hid: string
  userId: string
  data: KitchenData
  /** Führt eine Änderung aus, lädt danach neu und zeigt Fehler als Hinweis */
  run: (action: () => Promise<unknown>, success?: string) => Promise<boolean>
  toast: (text: string) => void
  setSheet: (s: SheetState) => void
  nameOf: (userId: string | null) => string
  store: Store
  setStore: (s: Store) => void
  flashKey: string | null
  setFlashKey: (k: string | null) => void
}

function initialStore(): Store {
  const s = localStorage.getItem('kueche.store')
  return (STORES as readonly string[]).includes(s ?? '') ? (s as Store) : 'REWE'
}

export function Kitchen({ userId, householdId }: { userId: string; householdId: string }) {
  const [data, setData] = useState<KitchenData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'rezepte' | 'liste'>(() => (location.hash === '#liste' ? 'liste' : 'rezepte'))
  const [sheet, setSheet] = useState<SheetState>(null)
  const [toastText, setToastText] = useState<string | null>(null)
  const [store, setStoreState] = useState<Store>(initialStore)
  const [flashKey, setFlashKey] = useState<string | null>(null)
  const [online, setOnline] = useState(navigator.onLine)
  const toastTimer = useRef<number | undefined>(undefined)
  const prevExtras = useRef<Set<string> | null>(null)

  const toast = useCallback((text: string) => {
    setToastText(text)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastText(null), 3400)
  }, [])

  const reload = useCallback(async () => {
    try {
      const d = await loadAll(householdId)
      // Hat die andere Person etwas dazugeschrieben? Kurz Bescheid sagen.
      if (prevExtras.current) {
        const fresh = d.extras.filter(x => !prevExtras.current!.has(x.id) && x.added_by && x.added_by !== userId)
        if (fresh.length) {
          const who = d.members.find(m => m.user_id === fresh[0].added_by)?.display_name ?? 'Jemand'
          toast(fresh.length === 1 ? `${who} hat ${fresh[0].name} dazugeschrieben` : `${who} hat ${fresh.length} Sachen dazugeschrieben`)
        }
      }
      prevExtras.current = new Set(d.extras.map(x => x.id))
      setData(d)
      setError(null)
    } catch (err) {
      setError(friendlyError(err))
    }
  }, [householdId, userId, toast])

  // Erstes Laden, Live-Updates, und neu laden, wenn die App wieder in den Vordergrund kommt
  useEffect(() => {
    void reload()
    let timer: number | undefined
    const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(() => void reload(), 150) }
    const unsub = subscribe(soon)
    const onVisible = () => { if (document.visibilityState === 'visible') soon() }
    const onOnline = () => { setOnline(true); soon() }
    const onOffline = () => setOnline(false)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      unsub()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [reload])

  useEffect(() => { history.replaceState(null, '', tab === 'liste' ? '#liste' : '#') }, [tab])

  const run = useCallback(async (action: () => Promise<unknown>, success?: string) => {
    try {
      await action()
      await reload()
      if (success) toast(success)
      return true
    } catch (err) {
      toast(`Das hat nicht geklappt: ${friendlyError(err)}`)
      await reload()
      return false
    }
  }, [reload, toast])

  const setStore = useCallback((s: Store) => { setStoreState(s); localStorage.setItem('kueche.store', s) }, [])

  const openCount = useMemo(() => {
    if (!data) return 0
    return buildList(data.recipes, data.list, data.extras, data.marks, data.overrides).filter(l => !l.done).length
  }, [data])

  if (!data) return <Loading text={error ? `Das hat nicht geklappt: ${error}` : 'Die Küche wird aufgeschlossen …'} />

  const ctx: Ctx = {
    hid: householdId, userId, data, run, toast, setSheet, store, setStore, flashKey, setFlashKey,
    nameOf: (id: string | null) => data.members.find(m => m.user_id === id)?.display_name ?? '',
  }

  const close = () => setSheet(null)

  return (
    <>
      {!online && <div className="offline" role="status">Offline: Änderungen gehen gerade nicht</div>}
      <main className="screen" id="screen">
        {tab === 'rezepte' ? <RecipesScreen ctx={ctx} /> : <ListScreen ctx={ctx} />}
      </main>

      <nav className="nav" aria-label="Hauptmenü">
        <button aria-current={tab === 'rezepte' ? 'page' : undefined} onClick={() => { setTab('rezepte'); document.getElementById('screen')?.scrollTo(0, 0) }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2V5z" /><path d="M4 19a2 2 0 0 1 2-2h12" /><path d="M9 7h5" /></svg>
          Rezepte
        </button>
        <button className="add" aria-label="Rezept hinzufügen" onClick={() => setSheet({ kind: 'form' })}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
        <button aria-current={tab === 'liste' ? 'page' : undefined} onClick={() => { setTab('liste'); document.getElementById('screen')?.scrollTo(0, 0) }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" /><circle cx="10" cy="20.5" r="1.2" /><circle cx="17" cy="20.5" r="1.2" /></svg>
          <span>Einkaufen{openCount > 0 && <span className="count">{openCount}</span>}</span>
        </button>
      </nav>

      {sheet && <div className="scrim" onClick={close} />}
      {sheet?.kind === 'detail' && <RecipeDetail ctx={ctx} id={sheet.id} onClose={close} onAdded={() => setTab('liste')} />}
      {sheet?.kind === 'form' && <RecipeForm ctx={ctx} id={sheet.id} onClose={close} onSaved={id => { setTab('rezepte'); setSheet({ kind: 'detail', id }) }} />}
      {sheet?.kind === 'cat' && <CatSheet ctx={ctx} itemKey={sheet.key} onClose={close} />}
      {sheet?.kind === 'store' && <StoreSheet ctx={ctx} onClose={close} />}
      {sheet?.kind === 'household' && <HouseholdSheet ctx={ctx} onClose={close} />}

      {toastText && <div className="toast" role="status" aria-live="polite" key={toastText}>{toastText}</div>}
    </>
  )
}
