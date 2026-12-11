// Prüft die echte Datenbank mit drei Test-Konten (Hubby, Wifey, ein Fremder) und räumt danach alles weg.
// Aufruf: node --env-file=.env.local scripts/test-live.mjs
// Braucht SUPABASE_ACCESS_TOKEN: holt damit den geheimen Schlüssel nur in den Speicher, gibt ihn nie aus.
// Test-Konten werden als Admin angelegt, dadurch geht keine Bestätigungs-Mail raus.
import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'

const url = process.env.VITE_SUPABASE_URL
const pub = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
const ref = url.match(/https:\/\/([a-z0-9]+)\./)[1]
const token = process.env.SUPABASE_ACCESS_TOKEN.trim()

const keys = await (await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=true`, { headers: { Authorization: `Bearer ${token}` } })).json()
const secret = keys.find(k => k.type === 'secret')?.api_key ?? keys.find(k => k.name === 'service_role')?.api_key
if (!secret) throw new Error('Geheimer Schlüssel nicht gefunden')
const admin = createClient(url, secret, { auth: { persistSession: false } })

async function sql(query) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }),
  })
  return r.json()
}

let failed = 0
const ok = (cond, text) => { console.log(`${cond ? '✔' : '✖'} ${text}`); if (!cond) failed++ }

const pw = randomBytes(12).toString('hex')
const users = {}
const clients = {}
async function makeUser(name) {
  const email = `test-${name}-${Date.now()}@kueche-test.invalid`
  const { data, error } = await admin.auth.admin.createUser({ email, password: pw, email_confirm: true })
  if (error) throw error
  users[name] = data.user.id
  const c = createClient(url, pub, { auth: { persistSession: false } })
  const s = await c.auth.signInWithPassword({ email, password: pw })
  if (s.error) throw s.error
  clients[name] = c
}

const created = []
try {
  for (const n of ['hubby', 'wifey', 'fremd']) await makeUser(n)
  const { hubby: A, wifey: B, fremd: C } = clients

  // Haushalt
  const { data: hid, error: e1 } = await A.rpc('create_household', { p_display_name: 'Testhubby' })
  ok(!e1 && hid, 'Hubby gründet die Küche')
  created.push(hid)
  const { data: hh } = await A.from('households').select('invite_code').eq('id', hid).single()
  ok(hh?.invite_code?.length === 6, `Einladungscode sichtbar für Hubby (${hh?.invite_code?.length} Zeichen)`)
  const { error: e2 } = await B.rpc('join_household', { p_code: hh.invite_code.toLowerCase(), p_display_name: 'Testwifey' })
  ok(!e2, 'Wifey tritt mit Code bei (auch klein geschrieben)')
  const { data: hidC } = await C.rpc('create_household', { p_display_name: 'Fremd' })
  created.push(hidC)
  const { error: e3 } = await C.rpc('join_household', { p_code: hh.invite_code, p_display_name: 'Fremd' })
  ok(e3 && /schon in einem Haushalt|voll/.test(e3.message), `Fremder kommt nicht rein: "${e3?.message}"`)
  const { data: mem } = await B.from('household_members').select('display_name').eq('household_id', hid)
  ok(mem?.length === 2, 'Wifey sieht beide Mitglieder')

  // Live-Update: Wifey hört zu, Hubby schreibt
  let heard = false
  // Erst schreiben, wenn die Datenbank-Seite bestätigt hat ("Subscribed to PostgreSQL")
  const ready = new Promise(res => {
    const ch2 = B.channel('t')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'list_extras' }, () => { heard = true })
      .on('system', {}, p => { if (p.extension === 'postgres_changes' && p.status === 'ok') res(ch2) })
    ch2.subscribe()
  })
  const ch = await Promise.race([ready, new Promise(r => setTimeout(() => r(null), 10000))])
  ok(!!ch, 'Live-Verbindung steht')

  // Rezepte
  const { data: rec, error: e4 } = await A.from('recipes').insert({
    household_id: hid, title: 'Test-Tiramisu', source: 'insta', source_url: 'https://www.instagram.com/p/Ddl8TrnqziA/', portions: 4,
    emoji: '🍰', color: '#FFF1C7', ingredients: [{ name: 'Mascarpone', amount: 750, unit: 'g' }, { name: 'Zucker', amount: 150, unit: 'g' }], steps: ['Alles verrühren.'],
  }).select('id, created_by').single()
  ok(!e4 && rec?.created_by === users.hubby, 'Hubby speichert ein Rezept, "von Hubby" stimmt')
  const { data: seenB } = await B.from('recipes').select('id')
  ok(seenB?.length === 1, 'Wifey sieht das Rezept')
  const { data: seenC } = await C.from('recipes').select('id')
  ok(seenC?.length === 0, 'Der Fremde sieht es nicht')
  const { error: e5 } = await C.from('recipes').insert({ household_id: hid, title: 'Eindringling' })
  ok(!!e5, 'Der Fremde kann nichts in eure Küche schreiben')
  const { error: e6 } = await C.from('list_recipes').insert({ household_id: hidC, recipe_id: rec.id, portions: 2 })
  ok(!!e6, 'Der Fremde kann euer Rezept nicht auf seine Liste setzen')
  const { error: e6b } = await B.from('recipes').update({ title: 'Tiramisu von Wifey' }).eq('id', rec.id)
  ok(!e6b, 'Wifey kann das Rezept bearbeiten')
  const { error: e6c } = await B.from('recipes').update({ household_id: hidC }).eq('id', rec.id)
  ok(!!e6c, 'Ein Rezept kann nicht in einen anderen Haushalt verschoben werden')

  // Liste
  const { error: e7 } = await B.from('list_recipes').insert({ household_id: hid, recipe_id: rec.id, portions: 2 })
  ok(!e7, 'Wifey setzt das Rezept auf die Liste')
  const { error: e8 } = await A.from('list_extras').insert({ household_id: hid, name: 'Klopapier', amount: null, unit: '' })
  ok(!e8, 'Hubby schreibt Klopapier dazu')
  const { error: e9 } = await B.from('list_marks').upsert({ household_id: hid, item_key: 'mascarpone|g', state: 'done' })
  ok(!e9, 'Wifey hakt Mascarpone ab')
  const { error: e10 } = await A.from('cat_overrides').upsert({ household_id: hid, name_key: 'klopapier', cat: 'haushalt' })
  ok(!e10, 'Bereich merken klappt')
  const { error: e11 } = await A.from('store_orders').upsert({ household_id: hid, store: 'REWE', aisles: ['kuehl', 'obst'] })
  ok(!e11, 'Reihenfolge der Gänge speichern klappt')
  const { data: marksC } = await C.from('list_marks').select('item_key')
  ok(marksC?.length === 0, 'Der Fremde sieht eure Haken nicht')

  await new Promise(r => setTimeout(r, 3000))
  ok(heard, 'Live-Update: Wifeys Handy merkt sofort, dass Hubby etwas dazugeschrieben hat')
  if (ch) await B.removeChannel(ch)

  // Nicht eingeloggt
  const anon = createClient(url, pub, { auth: { persistSession: false } })
  const { data: anonR } = await anon.from('recipes').select('id')
  ok(!anonR || anonR.length === 0, 'Ohne Login sieht man nichts')
  const { error: e12 } = await anon.rpc('create_household', { p_display_name: 'x' })
  ok(!!e12, 'Ohne Login kann man keine Küche gründen')

  // Löschen eines Rezepts nimmt es auch von der Liste
  await A.from('recipes').delete().eq('id', rec.id)
  const { data: listAfter } = await A.from('list_recipes').select('id').eq('household_id', hid)
  ok(listAfter?.length === 0, 'Gelöschtes Rezept verschwindet auch von der Liste')
} finally {
  // Aufräumen: Test-Haushalte und Test-Konten weg
  // Konten löschen (nimmt die Mitgliedschaften mit), dann verwaiste Küchen per SQL entfernen.
  // Über die Tabellen-Schnittstelle geht das nicht: Rechte haben bewusst nur eingeloggte Nutzer.
  for (const id of Object.values(users)) await admin.auth.admin.deleteUser(id)
  const ids = created.filter(Boolean).map(h => `'${h}'`).join(',')
  if (ids) await sql(`delete from public.households where id in (${ids})`)
  const rest = await sql('select count(*)::int as n from public.households')
  console.log(`Aufgeräumt. Küchen in der Datenbank: ${rest?.[0]?.n}`)
}
console.log(failed ? `${failed} Prüfung(en) fehlgeschlagen` : 'Alles in Ordnung')
process.exitCode = failed ? 1 : 0
