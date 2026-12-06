// Alle Gespräche mit der Datenbank an einem Ort
import { supabase } from './supabase'
import { itemKey, liveKeys, type CatKey, type Ingredient, type Parsed, type Store } from './shopping'
import type { KitchenData, Recipe, RecipeDraft } from '../types'

function check<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw res.error
  return res.data as T
}

// ---------- Haushalt ----------

export async function myHouseholdId(userId: string): Promise<string | null> {
  const rows = check(await supabase.from('household_members').select('household_id').eq('user_id', userId).limit(1))
  return rows?.[0]?.household_id ?? null
}

export async function createHousehold(displayName: string): Promise<string> {
  return check(await supabase.rpc('create_household', { p_display_name: displayName })) as string
}

export async function joinHousehold(code: string, displayName: string): Promise<string> {
  return check(await supabase.rpc('join_household', { p_code: code, p_display_name: displayName })) as string
}

// ---------- Alles laden ----------

export async function loadAll(hid: string): Promise<KitchenData> {
  const [h, members, recipes, list, extras, marks, overrides, orders] = await Promise.all([
    supabase.from('households').select('id, name, invite_code').eq('id', hid).single(),
    supabase.from('household_members').select('user_id, display_name').eq('household_id', hid).order('joined_at'),
    supabase.from('recipes').select('id, title, source, source_url, minutes, portions, emoji, color, ingredients, steps, created_by, created_at').eq('household_id', hid).order('created_at', { ascending: false }),
    supabase.from('list_recipes').select('id, recipe_id, portions, added_by').eq('household_id', hid).order('created_at'),
    supabase.from('list_extras').select('id, name, amount, unit, added_by, created_at').eq('household_id', hid).order('created_at'),
    supabase.from('list_marks').select('item_key, state').eq('household_id', hid),
    supabase.from('cat_overrides').select('name_key, cat').eq('household_id', hid),
    supabase.from('store_orders').select('store, aisles').eq('household_id', hid),
  ])
  return {
    household: check(h),
    members: check(members),
    recipes: (check(recipes) as Recipe[]).map(r => ({
      ...r,
      ingredients: (r.ingredients ?? []).map(i => ({ ...i, amount: i.amount == null ? null : Number(i.amount) })),
    })),
    list: check(list),
    extras: check(extras).map(x => ({ ...x, amount: x.amount == null ? null : Number(x.amount) })),
    marks: Object.fromEntries(check(marks).map(m => [m.item_key, m.state as 'done' | 'hidden'])),
    overrides: Object.fromEntries(check(overrides).map(o => [o.name_key, o.cat])),
    orders: Object.fromEntries(check(orders).map(o => [o.store, o.aisles])),
  }
}

/** Meldet sich, sobald jemand im Haushalt etwas ändert. Gibt eine Abmelde-Funktion zurück. */
export function subscribe(onChange: () => void): () => void {
  const tables = ['recipes', 'list_recipes', 'list_extras', 'list_marks', 'cat_overrides', 'store_orders', 'household_members']
  let ch = supabase.channel('kueche')
  for (const table of tables) {
    ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange())
  }
  ch.subscribe()
  return () => { void supabase.removeChannel(ch) }
}

// ---------- Rezepte ----------

export async function saveRecipe(hid: string, draft: RecipeDraft, id?: string): Promise<string> {
  const row = { ...draft, household_id: hid }
  if (id) {
    check(await supabase.from('recipes').update(draft).eq('id', id))
    return id
  }
  const { data: res, error } = await supabase.from('recipes').insert(row).select('id').single()
  if (error || !res) throw error ?? new Error('Rezept wurde nicht gespeichert')
  return res.id as string
}

export async function deleteRecipe(id: string) {
  check(await supabase.from('recipes').delete().eq('id', id))
}

// ---------- Einkaufsliste ----------

/** Rezept auf die Liste. Steht es schon drauf, werden die Portionen addiert. */
export async function addRecipeToList(hid: string, data: KitchenData, recipeId: string, portions: number): Promise<{ total: number; existed: boolean }> {
  const recipe = data.recipes.find(r => r.id === recipeId)
  // Schon weggeräumte Zutaten dieses Rezepts wieder sichtbar machen
  const keys = (recipe?.ingredients ?? []).map(i => itemKey(i.name, i.unit)).filter(k => data.marks[k] === 'hidden')
  if (keys.length) check(await supabase.from('list_marks').delete().eq('household_id', hid).in('item_key', keys))

  const existing = data.list.find(e => e.recipe_id === recipeId)
  if (existing) {
    const total = Math.min(100, existing.portions + portions)
    check(await supabase.from('list_recipes').update({ portions: total }).eq('id', existing.id))
    return { total, existed: true }
  }
  check(await supabase.from('list_recipes').insert({ household_id: hid, recipe_id: recipeId, portions }))
  return { total: portions, existed: false }
}

export async function removeRecipeFromList(hid: string, data: KitchenData, listId: string) {
  check(await supabase.from('list_recipes').delete().eq('id', listId))
  await cleanupMarks(hid, { ...data, list: data.list.filter(e => e.id !== listId) })
}

export async function addExtra(hid: string, data: KitchenData, p: Parsed) {
  const key = itemKey(p.name, p.unit)
  if (data.marks[key]) check(await supabase.from('list_marks').delete().eq('household_id', hid).eq('item_key', key))
  check(await supabase.from('list_extras').insert({ household_id: hid, name: p.name, amount: p.amount, unit: p.unit }))
}

export async function deleteExtras(hid: string, data: KitchenData, ids: string[]) {
  check(await supabase.from('list_extras').delete().in('id', ids))
  await cleanupMarks(hid, { ...data, extras: data.extras.filter(x => !ids.includes(x.id)) })
}

export async function setDone(hid: string, key: string, done: boolean) {
  if (done) check(await supabase.from('list_marks').upsert({ household_id: hid, item_key: key, state: 'done' }))
  else check(await supabase.from('list_marks').delete().eq('household_id', hid).eq('item_key', key))
}

/** "Abgehakte entfernen": Extras löschen, Rezept-Zutaten verstecken, leere Rezepte von der Liste nehmen */
export async function clearDone(hid: string, data: KitchenData) {
  const done = Object.entries(data.marks).filter(([, s]) => s === 'done').map(([k]) => k)
  if (!done.length) return
  const extraIds = data.extras.filter(x => done.includes(itemKey(x.name, x.unit))).map(x => x.id)
  if (extraIds.length) check(await supabase.from('list_extras').delete().in('id', extraIds))
  check(await supabase.from('list_marks').upsert(done.map(k => ({ household_id: hid, item_key: k, state: 'hidden' }))))

  const hidden = new Set([...done, ...Object.entries(data.marks).filter(([, s]) => s === 'hidden').map(([k]) => k)])
  const byId = new Map(data.recipes.map(r => [r.id, r]))
  const finished = data.list.filter(e => (byId.get(e.recipe_id)?.ingredients ?? []).every((i: Ingredient) => hidden.has(itemKey(i.name, i.unit))))
  if (finished.length) check(await supabase.from('list_recipes').delete().in('id', finished.map(e => e.id)))

  const marks = Object.fromEntries([...hidden].map(k => [k, 'hidden' as const]))
  await cleanupMarks(hid, {
    ...data,
    marks,
    list: data.list.filter(e => !finished.includes(e)),
    extras: data.extras.filter(x => !extraIds.includes(x.id)),
  })
}

/** Haken löschen, zu denen es keine Zeile mehr gibt (sonst wäre "Feta" beim nächsten Mal schon abgehakt) */
async function cleanupMarks(hid: string, data: KitchenData) {
  const live = liveKeys(data.recipes, data.list, data.extras)
  const stale = Object.keys(data.marks).filter(k => !live.has(k))
  if (stale.length) check(await supabase.from('list_marks').delete().eq('household_id', hid).in('item_key', stale))
}

// ---------- Bereiche und Läden ----------

export async function setOverride(hid: string, nameKey: string, cat: CatKey) {
  check(await supabase.from('cat_overrides').upsert({ household_id: hid, name_key: nameKey, cat }))
}

export async function setOrder(hid: string, store: Store, aisles: string[]) {
  check(await supabase.from('store_orders').upsert({ household_id: hid, store, aisles }))
}
