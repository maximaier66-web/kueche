# Unsere Küche: die App

## So startest du die App auf deinem Laptop

1. Terminal in diesem Ordner (`kueche/app`) öffnen
2. Nur beim ersten Mal oder nach neuen Bausteinen: `npm install`
3. `npm run dev`
4. Im Browser http://localhost:3000 öffnen

Am Handy im gleichen WLAN: Die Adresse, die bei `npm run dev` unter "Network" steht (z. B. http://192.168.0.23:3000).

Die Zugangsdaten zur Datenbank stehen in `.env.local` (nicht in Git, Vorlage: `.env.example`). Fehlt die Datei, zeigt die App einen Hinweis.

## Datenbank einrichten oder ändern

Jede Änderung an der Datenbank ist eine Datei in `supabase/migrations/`. Einspielen, ohne Zusatzprogramme:
Supabase-Dashboard, links "SQL Editor", Inhalt der Datei einfügen, "Run". Jede Datei nur einmal, in der Reihenfolge der Namen.

## Nützliche Befehle

| Befehl | Was er tut |
|---|---|
| `npm run dev` | Startet die App zum Entwickeln |
| `npm test` | Prüft die Rechenlogik (Mengen, Bereiche, Zusammenzählen, Text aufteilen) |
| `npm run build` | Prüft alle Typen und baut die fertige Version (Ordner `dist`) |
| `npm run lint` | Lässt den "Lektor" über den Code laufen |

## Wo liegt was?

| Ordner/Datei | Inhalt |
|---|---|
| `src/App.tsx` | Türsteher: Login, dann Haushalt, dann die App |
| `src/Kitchen.tsx` | Schaltzentrale: Daten laden, Live-Updates, welcher Bildschirm und welches Blatt offen ist |
| `src/lib/shopping.ts` | Rechenlogik ohne Datenbank: Bereiche erraten, Mengen, Zusammenzählen, Text aufteilen |
| `src/lib/api.ts` | Alle Gespräche mit der Datenbank |
| `src/screens/` | Login, Willkommen, Rezepte, Einkaufsliste |
| `src/components/` | Blätter: Rezept ansehen, Rezept anlegen, Bereich ändern, Supermarkt, Eure Küche |
| `src/index.css` | Das ganze Design, Farben ganz oben |
| `supabase/migrations/` | Bauplan der Datenbank |

Gut zu wissen: `#liste` hinter der Adresse öffnet direkt die Einkaufsliste.
