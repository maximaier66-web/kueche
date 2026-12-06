// Die Rechenlogik der Einkaufsliste, ohne Datenbank und ohne Oberfläche.
// Dadurch lässt sie sich mit `npm test` prüfen.

export type CatKey =
  | 'obst' | 'brot' | 'kuehl' | 'fleisch' | 'trocken' | 'konserven' | 'gewuerze'
  | 'asia' | 'snacks' | 'getraenke' | 'tk' | 'haushalt' | 'sonst'

export const CATS: Record<CatKey, { n: string; e: string }> = {
  obst: { n: 'Obst & Gemüse', e: '🥬' },
  brot: { n: 'Brot & Backwaren', e: '🥖' },
  kuehl: { n: 'Kühlregal', e: '🧀' },
  fleisch: { n: 'Fleisch & Fisch', e: '🍗' },
  trocken: { n: 'Nudeln, Reis & Backen', e: '🍝' },
  konserven: { n: 'Konserven & Soßen', e: '🥫' },
  gewuerze: { n: 'Gewürze & Öl', e: '🧂' },
  asia: { n: 'Asia & International', e: '🥢' },
  snacks: { n: 'Süßes & Snacks', e: '🍫' },
  getraenke: { n: 'Getränke', e: '🧃' },
  tk: { n: 'Tiefkühl', e: '🧊' },
  haushalt: { n: 'Drogerie & Haushalt', e: '🧻' },
  sonst: { n: 'Sonstiges', e: '🛒' },
}

export const STORES = ['REWE', 'Aldi Süd', 'Edeka', 'Lidl'] as const
export type Store = (typeof STORES)[number]

// Reihenfolge geschätzt (ANNAHME), wird pro Laden einmal in der App angepasst
export const DEFAULT_ORDERS: Record<Store, CatKey[]> = {
  'REWE': ['obst', 'brot', 'kuehl', 'fleisch', 'trocken', 'konserven', 'gewuerze', 'asia', 'snacks', 'getraenke', 'tk', 'haushalt', 'sonst'],
  'Aldi Süd': ['obst', 'brot', 'trocken', 'konserven', 'gewuerze', 'asia', 'snacks', 'kuehl', 'fleisch', 'tk', 'getraenke', 'haushalt', 'sonst'],
  'Edeka': ['obst', 'brot', 'kuehl', 'fleisch', 'trocken', 'konserven', 'asia', 'gewuerze', 'snacks', 'getraenke', 'tk', 'haushalt', 'sonst'],
  'Lidl': ['obst', 'brot', 'kuehl', 'fleisch', 'trocken', 'konserven', 'gewuerze', 'asia', 'snacks', 'tk', 'getraenke', 'haushalt', 'sonst'],
}

/** Sorgt dafür, dass eine gespeicherte Reihenfolge alle Bereiche genau einmal enthält */
export function completeOrder(saved: string[] | undefined, store: Store): CatKey[] {
  const all = DEFAULT_ORDERS[store]
  if (!saved) return all
  const known = saved.filter((c): c is CatKey => c in CATS)
  const uniq = [...new Set(known)]
  return [...uniq, ...all.filter(c => !uniq.includes(c))]
}

export const norm = (s: string) => s.toLowerCase().trim().replace(/\s+/g, ' ')
export const itemKey = (name: string, unit: string) => `${norm(name)}|${unit || ''}`

// Stichwort-Regeln, die erste passende gewinnt (Reihenfolge ist wichtig: "Kokosmilch" soll zu Konserven, nicht zu Milch)
const RULES: [CatKey, RegExp][] = [
  ['haushalt', /klopapier|toilettenpapier|spülmittel|küchenrolle|müllbeutel|zahnpasta|shampoo|duschgel|waschmittel|schwamm|seife|alufolie|backpapier|frischhaltefolie/],
  ['tk', /\btk\b|tiefkühl|\beis\b|gefroren/],
  ['asia', /gochujang|soja|reispapier|currypaste|sesam|mirin|kimchi|nori|sriracha|reisnudel|fischsauce|kokosflocken/],
  ['gewuerze', /öl\b|\bsalz|pfeffer|kümmel|paprikapulver|zimt|chili|oregano|essig|brühe|gewürz|vanille|muskat|curry\b|kurkuma|minze getrocknet|getrocknete/],
  ['konserven', /\bdose|passiert|gehackte tomaten|kokosmilch|pesto|ketchup|senf|mayo|bohnen|kichererbsen|\bmais\b|oliven|tomatenmark|honig|marmelade|nutella|erdnussbutter/],
  ['getraenke', /wasser|saft|\bcola|bier|wein|kaffee|espresso|\btee\b|limo|sprudel|amaretto|rum\b/],
  ['kuehl', /milch|joghurt|skyr|quark|butter|sahne|käse|feta|mozzarella|parmesan|mascarpone|ricotta|\beier?\b|tofu|gnocchi|schmand|crème|creme fraiche|hefe/],
  ['fleisch', /hack|fleisch|hähnchen|huhn|\brind|schwein|lachs|fisch|garnele|speck|schinken|wurst|thunfisch/],
  ['brot', /brot|brötchen|toast|wrap|tortilla|baguette|löffelbiskuit/],
  ['trocken', /nudel|spaghetti|pasta|penne|\breis\b|linsen|mehl|zucker|haferflocken|kakao|backpulver|natron|couscous|bulgur|sirup|cornflakes|maisflakes|stärke|grieß|paniermehl/],
  ['snacks', /schokolade|chips|keks|gummi|riegel|kuvertüre/],
  ['obst', /tomate|gurke|paprika|zwiebel|knoblauch|kartoffel|salat|spinat|brokkoli|zucchini|pilz|champignon|lauch|ingwer|apfel|äpfel|banane|zitrone|limette|beere|avocado|karotte|möhre|kohl|rucola|basilikum|petersilie|koriander|minze|dill|schnittlauch|aubergine|kürbis|süßkartoffel|mango|orange|birne/],
]

export function guessCat(name: string): CatKey {
  const t = norm(name)
  return RULES.find(([, re]) => re.test(t))?.[0] ?? 'sonst'
}

/** Bereich einer Zutat: zuerst die gemerkte Korrektur, sonst geraten */
export function catOf(name: string, overrides: Record<string, string>): CatKey {
  const o = overrides[norm(name)]
  return o && o in CATS ? (o as CatKey) : guessCat(name)
}

// ---------- Mengen anzeigen ----------

function frac(a: number): string {
  const r = Math.max(0.25, Math.round(a * 4) / 4)
  const i = Math.floor(r)
  const f = ({ 0.25: '¼', 0.5: '½', 0.75: '¾' } as Record<number, string>)[r - i] ?? ''
  return `${i || ''}${f}` || '0'
}
const dec = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',')
const PLURAL: Record<string, string> = { Zehe: 'Zehen', Dose: 'Dosen', Prise: 'Prisen', Glas: 'Gläser', Packung: 'Packungen', Tasse: 'Tassen' }

export function fmt(a: number | null, u: string): string {
  if (a == null) return ''
  if (u === 'g') return a >= 1000 ? `${dec(a / 1000)} kg` : `${a < 20 ? Math.round(a) : Math.round(a / 5) * 5} g`
  if (u === 'ml') return a >= 1000 ? `${dec(a / 1000)} l` : `${a < 20 ? Math.round(a) : Math.round(a / 5) * 5} ml`
  const n = frac(a)
  const uu = a > 1 && PLURAL[u] ? PLURAL[u] : u
  return n + (uu ? ` ${uu}` : '')
}

// ---------- Eine Zeile verstehen: "500 g Gnocchi" -> {amount, unit, name} ----------

const UNITS: Record<string, string> = {
  g: 'g', gr: 'g', 'gr.': 'g', gramm: 'g', kg: 'kg', ml: 'ml', l: 'l', liter: 'l',
  el: 'EL', tl: 'TL', 'el.': 'EL', 'tl.': 'TL', zehe: 'Zehe', zehen: 'Zehe', dose: 'Dose', dosen: 'Dose',
  bund: 'Bund', prise: 'Prise', prisen: 'Prise', blatt: 'Blatt', glas: 'Glas', 'gläser': 'Glas',
  packung: 'Packung', packungen: 'Packung', pck: 'Packung', 'pck.': 'Packung', päckchen: 'Packung',
  tasse: 'Tasse', tassen: 'Tasse', becher: 'Becher', handvoll: 'Handvoll',
  stück: '', stk: '', 'stk.': '',
}
const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 }

export interface Parsed { amount: number | null; unit: string; name: string }

export function parseLine(line: string): Parsed | null {
  // Aufzählungszeichen und unsichtbare Zeichen (kommen aus Instagram-Texten mit) entfernen
  let s = line.replace(/[⁠​ ]/g, ' ').trim().replace(/^[-*•–]\s*/, '').trim()
  if (!s) return null
  // "300-400 g" -> größere Zahl nehmen, lieber etwas zu viel einkaufen
  s = s.replace(/^(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)/, '$2')
  // "1/2" -> "½"
  s = s.replace(/^1\/2\b/, '½').replace(/^1\/4\b/, '¼').replace(/^3\/4\b/, '¾')
  // "500g" -> "500 g"
  s = s.replace(/^(\d+(?:[.,]\d+)?)([a-zA-Zäöü]+\.?)(\s|$)/, '$1 $2$3')
  const m = s.match(/^(\d+(?:[.,]\d+)?|½|¼|¾)\s*(\S+)?\s*(.*)$/)
  let amount: number | null = null
  let unit = ''
  let name = s
  if (m) {
    amount = FRACTIONS[m[1]] ?? parseFloat(m[1].replace(',', '.'))
    const u = (m[2] || '').toLowerCase()
    if (u in UNITS && m[3]) { unit = UNITS[u]; name = m[3] }
    else name = `${m[2] || ''} ${m[3]}`.trim()
    if (unit === 'kg') { amount *= 1000; unit = 'g' }
    if (unit === 'l') { amount *= 1000; unit = 'ml' }
  }
  name = name.trim()
  if (!name) return null
  return { amount, unit, name: name.charAt(0).toUpperCase() + name.slice(1) }
}

/** Zurück in Text, für das Bearbeiten-Formular */
export function lineOf(i: { name: string; amount: number | null; unit: string }): string {
  if (i.amount == null) return i.name
  const a = String(Math.round(i.amount * 100) / 100).replace('.', ',')
  return [a, i.unit, i.name].filter(Boolean).join(' ')
}

// ---------- Eingefügten Text (z. B. Instagram-Beschreibung) aufteilen ----------

const ING_HEAD = /^(zutaten|ingredients|einkaufsliste|du brauchst|malzemeler)\b.*$/i
const STEP_HEAD = /^(zubereitung|anleitung|so geht|so gehts|so geht's|instructions|method|steps|schritte|directions)\b.*$/i
const SUB_HEAD = /^(für|fuer|for)\s.+:$|^[^\d].{0,30}:$/i
const NUMBERED = /^\s*(\d{1,2})[.)]\s+/

/** Teilt einen Rezepttext in Zutaten- und Schritt-Zeilen. Ohne KI, nur nach Mustern. */
export function splitRecipeText(text: string): { ingredients: string[]; steps: string[] } {
  const lines = text
    .replace(/[⁠​]/g, '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l && !/^#\S/.test(l)) // Hashtag-Zeilen weg
  const iHead = lines.findIndex(l => ING_HEAD.test(l))
  const sHead = lines.findIndex(l => STEP_HEAD.test(l))
  const firstNumbered = lines.findIndex((l, ix) => ix > iHead && NUMBERED.test(l))

  let ing: string[] = []
  let steps: string[] = []
  if (iHead >= 0) {
    const end = [sHead, firstNumbered].filter(x => x > iHead).sort((a, b) => a - b)[0] ?? lines.length
    ing = lines.slice(iHead + 1, end)
    const stepStart = sHead > iHead ? sHead + 1 : end
    steps = lines.slice(stepStart)
  } else {
    // Keine Überschrift: Zeilen mit Menge vorne sind Zutaten, nummerierte Zeilen sind Schritte
    ing = lines.filter(l => !NUMBERED.test(l) && /^[-*•–]?\s*(\d|½|¼|¾)/.test(l))
    steps = lines.filter(l => NUMBERED.test(l))
    if (sHead >= 0) steps = lines.slice(sHead + 1)
  }
  // Lange ganze Sätze im Zutaten-Block sind eigentlich Zubereitung
  const isSentence = (l: string) => l.length > 70 && /[.!]\s*\S*$/.test(l)
  if (ing.some(isSentence)) {
    steps = [...ing.filter(isSentence), ...steps]
    ing = ing.filter(l => !isSentence(l))
  }
  // Zwischenüberschriften ("Für die Soße:") und Leerkram entfernen
  ing = ing.filter(l => !SUB_HEAD.test(l) && !STEP_HEAD.test(l))
  steps = steps.map(l => l.replace(NUMBERED, '').replace(/^[-*•–]\s*/, '').trim()).filter(l => l && !SUB_HEAD.test(l) && l.length > 3)
  return { ingredients: ing, steps }
}

// ---------- Die Liste zusammenrechnen ----------

export interface Ingredient { name: string; amount: number | null; unit: string }
export interface RecipeLike { id: string; title: string; portions: number; ingredients: Ingredient[] }
export interface ListRecipeLike { recipe_id: string; portions: number }
export interface ExtraLike { id: string; name: string; amount: number | null; unit: string; added_by: string | null }

export interface Line {
  key: string
  name: string
  unit: string
  amount: number | null
  cat: CatKey
  /** Kurznamen der Rezepte, aus denen die Zeile kommt */
  srcs: string[]
  /** Wer die Zeile von Hand dazugeschrieben hat (User-IDs) */
  by: string[]
  /** Aus wie vielen Quellen zusammengezählt */
  parts: number
  extraIds: string[]
  done: boolean
}

export function buildList(
  recipes: RecipeLike[],
  listRecipes: ListRecipeLike[],
  extras: ExtraLike[],
  marks: Record<string, 'done' | 'hidden'>,
  overrides: Record<string, string>,
): Line[] {
  const byId = new Map(recipes.map(r => [r.id, r]))
  const map = new Map<string, Line>()
  const add = (it: { name: string; amount: number | null; unit: string; src?: string; by?: string | null; extraId?: string }) => {
    const key = itemKey(it.name, it.unit)
    if (marks[key] === 'hidden') return
    let m = map.get(key)
    if (!m) {
      m = { key, name: it.name, unit: it.unit || '', amount: null, cat: catOf(it.name, overrides), srcs: [], by: [], parts: 0, extraIds: [], done: marks[key] === 'done' }
      map.set(key, m)
    }
    if (it.amount != null) m.amount = (m.amount ?? 0) + it.amount
    if (it.src && !m.srcs.includes(it.src)) m.srcs.push(it.src)
    if (it.extraId) {
      m.extraIds.push(it.extraId)
      if (it.by && !m.by.includes(it.by)) m.by.push(it.by)
    }
    m.parts++
  }
  for (const e of listRecipes) {
    const r = byId.get(e.recipe_id)
    if (!r) continue
    const f = e.portions / r.portions
    for (const i of r.ingredients) add({ name: i.name, amount: i.amount == null ? null : i.amount * f, unit: i.unit, src: r.title })
  }
  for (const x of extras) add({ name: x.name, amount: x.amount, unit: x.unit, by: x.added_by, extraId: x.id })
  return [...map.values()]
}

/** Alle Schlüssel, die die Liste ohne Haken-Zustand hätte (zum Aufräumen alter Haken) */
export function liveKeys(recipes: RecipeLike[], listRecipes: ListRecipeLike[], extras: ExtraLike[]): Set<string> {
  const byId = new Map(recipes.map(r => [r.id, r]))
  const keys = new Set<string>()
  for (const e of listRecipes) byId.get(e.recipe_id)?.ingredients.forEach(i => keys.add(itemKey(i.name, i.unit)))
  for (const x of extras) keys.add(itemKey(x.name, x.unit))
  return keys
}

// ---------- Kleinigkeiten für Rezepte ----------

export const COLORS = ['#FFD9D2', '#FFF1C7', '#E3E9FF', '#D6F2E4', '#FFE6C9', '#F3DDF7']
export const EMOJIS = ['🍝', '🍅', '🥘', '🍛', '🥗', '🍲', '🥟', '🌮', '🍳', '🥞', '🍰', '🍫', '🥔', '🍜', '🥪', '🍽️']

const EMOJI_GUESS: [RegExp, string][] = [
  [/pasta|nudel|spaghetti|gnocchi|lasagne/, '🍝'], [/tiramisu|kuchen|torte|cake|kek/, '🍰'],
  [/curry|dal/, '🍛'], [/suppe|eintopf/, '🍲'], [/salat|bowl/, '🥗'], [/dumpling|manti|maultasche|gyoza/, '🥟'],
  [/taco|wrap|burrito/, '🌮'], [/ei\b|eier|shakshuka|omelett/, '🍳'], [/pancake|pfannkuchen/, '🥞'],
  [/schoko/, '🍫'], [/kartoffel/, '🥔'], [/ramen|udon|pho/, '🍜'], [/sandwich|toast/, '🥪'], [/tomate/, '🍅'],
]
export function guessEmoji(title: string): string {
  const t = norm(title)
  return EMOJI_GUESS.find(([re]) => re.test(t))?.[1] ?? '🍽️'
}

export type Source = 'insta' | 'tiktok' | 'web' | 'eigen'
export const SRC_LABEL: Record<Source, string> = { tiktok: 'TikTok', insta: 'Instagram', eigen: 'Eigenes', web: 'Website' }
export function sourceOf(url: string): Source {
  if (!url.trim()) return 'eigen'
  if (/instagram\.com/i.test(url)) return 'insta'
  if (/tiktok\.com/i.test(url)) return 'tiktok'
  return 'web'
}
