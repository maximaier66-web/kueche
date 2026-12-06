// Prüft die Rechenlogik. Starten mit: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildList, catOf, completeOrder, fmt, guessCat, parseLine, splitRecipeText } from './shopping.ts'

test('Zeilen verstehen', () => {
  assert.deepEqual(parseLine('500 g Gnocchi'), { amount: 500, unit: 'g', name: 'Gnocchi' })
  assert.deepEqual(parseLine('1 kg Mehl'), { amount: 1000, unit: 'g', name: 'Mehl' })
  assert.deepEqual(parseLine('- ⁠300-400 gr Hackfleisch'), { amount: 400, unit: 'g', name: 'Hackfleisch' })
  assert.deepEqual(parseLine('750g Mascarpone'), { amount: 750, unit: 'g', name: 'Mascarpone' })
  assert.deepEqual(parseLine('2 Zehen Knoblauch'), { amount: 2, unit: 'Zehe', name: 'Knoblauch' })
  assert.deepEqual(parseLine('½ TL Salz'), { amount: 0.5, unit: 'TL', name: 'Salz' })
  assert.deepEqual(parseLine('2 Eier'), { amount: 2, unit: '', name: 'Eier' })
  assert.deepEqual(parseLine('Klopapier'), { amount: null, unit: '', name: 'Klopapier' })
  assert.equal(parseLine('   '), null)
})

test('Mengen anzeigen', () => {
  assert.equal(fmt(400, 'g'), '400 g')
  assert.equal(fmt(1250, 'g'), '1,3 kg')
  assert.equal(fmt(1.5, 'Zehe'), '1½ Zehen')
  assert.equal(fmt(0.5, 'TL'), '½ TL')
  assert.equal(fmt(3, ''), '3')
})

test('Bereiche raten', () => {
  assert.equal(guessCat('Kokosmilch'), 'konserven')
  assert.equal(guessCat('Hafermilch'), 'kuehl')
  assert.equal(guessCat('Olivenöl'), 'gewuerze')
  assert.equal(guessCat('Klopapier'), 'haushalt')
  assert.equal(guessCat('Mascarpone'), 'kuehl')
  assert.equal(catOf('Feta', { feta: 'sonst' }), 'sonst')
})

test('Gleiche Zutaten werden zusammengezählt und Portionen umgerechnet', () => {
  const recipes = [
    { id: 'a', title: 'Feta-Pasta', portions: 2, ingredients: [{ name: 'Spaghetti', amount: 250, unit: 'g' }, { name: 'Feta', amount: 200, unit: 'g' }] },
    { id: 'b', title: 'Gochujang', portions: 2, ingredients: [{ name: 'spaghetti', amount: 200, unit: 'g' }] },
  ]
  const lines = buildList(recipes, [{ recipe_id: 'a', portions: 4 }, { recipe_id: 'b', portions: 2 }], [], {}, {})
  const spa = lines.find(l => l.key === 'spaghetti|g')!
  assert.equal(spa.amount, 700)
  assert.equal(spa.parts, 2)
  assert.deepEqual(spa.srcs, ['Feta-Pasta', 'Gochujang'])
  assert.equal(lines.find(l => l.key === 'feta|g')!.amount, 400)
})

test('Versteckte Zeilen fallen weg, abgehakte sind markiert', () => {
  const extras = [{ id: 'x', name: 'Bananen', amount: 6, unit: '', added_by: 'u1' }, { id: 'y', name: 'Klopapier', amount: null, unit: '', added_by: 'u2' }]
  const lines = buildList([], [], extras, { 'bananen|': 'done', 'klopapier|': 'hidden' }, {})
  assert.equal(lines.length, 1)
  assert.equal(lines[0].done, true)
  assert.deepEqual(lines[0].by, ['u1'])
})

test('Eingefügten Instagram-Text aufteilen', () => {
  const text = `Bis heute sind meine Fake Manti beliebt! 🇹🇷

Zutaten:

- 300-400 gr Hackfleisch
- ⁠1 große Zwiebel
- ⁠Handvoll Petersilie

1. Zwiebel feinraspeln und ausdrücken
2. ⁠Fleisch, Zwiebel und Petersilie vermischen

#manti #rezept`
  const r = splitRecipeText(text)
  assert.deepEqual(r.ingredients, ['- 300-400 gr Hackfleisch', '- 1 große Zwiebel', '- Handvoll Petersilie'])
  assert.deepEqual(r.steps, ['Zwiebel feinraspeln und ausdrücken', 'Fleisch, Zwiebel und Petersilie vermischen'])

  const r2 = splitRecipeText('Zutaten:\n750g Mascarpone\nFür die Creme:\n200ml Sahne\n\nZubereitung:\nAlles verrühren.\nKalt stellen.')
  assert.deepEqual(r2.ingredients, ['750g Mascarpone', '200ml Sahne'])
  assert.deepEqual(r2.steps, ['Alles verrühren.', 'Kalt stellen.'])
})

test('Gespeicherte Reihenfolge wird vervollständigt', () => {
  const o = completeOrder(['kuehl', 'obst', 'quatsch', 'kuehl'], 'REWE')
  assert.equal(o[0], 'kuehl')
  assert.equal(o[1], 'obst')
  assert.equal(o.length, 13)
})
