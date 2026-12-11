# Unsere Küche: Rezepte und gemeinsame Einkaufsliste

**React · TypeScript · Supabase (Postgres, Auth, Realtime) · Vercel**

Web-App für zwei Personen in einem Haushalt: Rezepte sammeln, mit einem Tipp auf die Einkaufsliste setzen, Mengen werden umgerechnet und zusammengezählt, und die Liste ist nach den Gängen im eigenen Supermarkt sortiert. Änderungen erscheinen sofort auf dem anderen Handy.

> TODO Max: 2–3 Screenshots (Rezepte, Einkaufsliste, Rezept einfügen). Die Live-Version ist privat im Einsatz, die Registrierung ist geschlossen.

## Problem
Rezepte aus Instagram-Videos landeten in WhatsApp und der Notizen-App. Dort gibt es keine Sortierung, kein Abhaken, und Mengen muss man selbst ausrechnen. Ein früherer Versuch speicherte Zutaten als freien Text; damit ließen sich weder Portionen umrechnen noch gleiche Zutaten zusammenzählen.

## Was die App kann (Version 1)
- **Haushalt:** gründen oder mit 6-stelligem Code beitreten (höchstens 2 Personen)
- **Rezepte:** anlegen, bearbeiten, löschen; Zutaten strukturiert mit Menge und Einheit
- **Instagram-Text einfügen:** Die App teilt eine kopierte Videobeschreibung nach Mustern in Zutaten und Schritte (ohne KI)
- **Einkaufsliste:** Rezept mit Portionszahl hinzufügen, gleiche Zutaten werden zusammengezählt, eigene Artikel ergänzen, abhaken
- **Supermarkt-Sortierung:** Bereiche (Obst, Kühlregal, …) werden erraten; Korrekturen merkt sich die App; Reihenfolge der Gänge pro Laden einstellbar
- **Live-Sync:** Was eine Person einträgt, sieht die andere sofort

## Vorgehen
1. **Interview** zu Ablauf und Ärgernissen, Lehren aus dem Vorgänger festgehalten
2. **Klickbarer Prototyp** (eine HTML-Datei) vor der eigentlichen App
3. **Machbarkeitstest Import:** 5 echte Instagram-Links geprüft. Bei 3 von 5 steht das Rezept vollständig in der Beschreibung; einmal nur als Einblendung im Video, einmal gar nicht. Die automatische Spracherkennung erfand bei einem Video ohne Sprache Sätze.
4. **Entscheidung:** Version 1 ohne KI-Import. Stattdessen Text einfügen und regelbasiert aufteilen. Gründe: laufende Kosten, unzuverlässige Quellen, und ob Instagram einem Server überhaupt antwortet, ist noch ungetestet.
5. **Bauen, live testen, veröffentlichen** (Vercel, automatischer Deploy bei jedem Push)

## Designentscheidungen
- **Die Datenbank schützt die Daten selbst, nicht nur die App.** Grundsatz: Alles ist zu, bis es gezielt geöffnet wird. Auch wer die App umgeht und die Datenbank direkt anspricht, sieht nur die Rezepte und Listen des eigenen Haushalts (Row Level Security). Einem Haushalt beitreten geht nur mit gültigem Code. Siehe `supabase/migrations/`.
- **Supermarkt-Bereich wird nicht gespeichert, sondern beim Anzeigen erraten.** So wirken verbesserte Regeln auch für alte Rezepte.
- **Rechnen und Speichern sind getrennt.** Das Umrechnen und Zusammenzählen (`src/lib/shopping.ts`) braucht keine Datenbank. Dadurch lässt es sich in Sekunden mit festen Beispielen testen, ohne Login und ohne echte Daten.
- **Ein Rezept steht höchstens einmal auf der Liste**, Portionen werden addiert statt doppelter Zeilen.

## Tests
- **Rechenlogik:** 7 automatische Tests mit festen Beispielen, z. B.: Feta-Pasta für 4 statt 2 Portionen macht aus 200 g Feta 400 g, Spaghetti aus zwei Rezepten landen in einer Zeile; ein eingefügter Instagram-Text wird richtig in Zutaten und Schritte geteilt. `npm test`
- **Live-Test gegen die echte Datenbank:** Ein Skript legt drei Testkonten an (zwei Haushaltsmitglieder, ein Fremder), spielt den Alltag durch und räumt danach auf. Geprüft wird unter anderem: Der Fremde sieht und ändert nichts, ohne Login sieht man nichts, ein Rezept lässt sich nicht in einen fremden Haushalt schieben, Live-Updates kommen an. `npm run test:live` (braucht Zugangsdaten, siehe `.env.example`)

## Grenzen
- Für einen Haushalt mit zwei Personen gebaut, nicht für viele Nutzer.
- Das Aufteilen eingefügter Texte klappt bei deutschen Beschreibungen gut, bei fremdsprachigen nicht.
- Kein Import per Link (siehe Vorgehen, Punkt 4).
- Gleiche Zutaten werden nur zusammengezählt, wenn Name und Einheit passen: „200 ml Sahne“ aus einem Rezept und „Sahne“ ohne Menge stehen getrennt auf der Liste, ebenso „Knoblauchzehen“ und „Knoblauch“.
- Kostenloser Supabase-Plan: Das Projekt pausiert nach einer Woche ohne Nutzung.
- **Mit Claude Code gebaut.** Anforderungen, Prototyp-Feedback, Machbarkeitstest, Entscheidungen und Tests habe ich festgelegt und geprüft; den Code habe ich nicht Zeile für Zeile selbst geschrieben.

## Nächste Schritte
- Prüfen, ob Instagram-Beschreibungen auch vom Server abrufbar sind; danach Link-Import mit KI
- Als App aufs Handy installierbar machen

## Lokal starten
1. `npm install`
2. `.env.example` zu `.env.local` kopieren und Supabase-Werte eintragen
3. Datenbank: Dateien aus `supabase/migrations/` im Supabase-SQL-Editor ausführen
4. `npm run dev`, dann http://localhost:3000

| Befehl | Was er tut |
|---|---|
| `npm run dev` | Startet die App zum Entwickeln |
| `npm test` | Prüft die Rechenlogik |
| `npm run build` | Prüft alle Typen und baut die fertige Version |
| `npm run lint` | Prüft den Code auf typische Fehler |

| Ordner/Datei | Inhalt |
|---|---|
| `src/App.tsx` | Login, dann Haushalt, dann die App |
| `src/Kitchen.tsx` | Daten laden, Live-Updates, welcher Bildschirm offen ist |
| `src/lib/shopping.ts` | Rechenlogik ohne Datenbank |
| `src/lib/api.ts` | Alle Zugriffe auf die Datenbank |
| `src/screens/`, `src/components/` | Bildschirme und Blätter |
| `supabase/migrations/` | Bauplan der Datenbank inkl. Zugriffsregeln |
