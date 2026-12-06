// Führt eine SQL-Datei (oder mit -e einen SQL-Text) im Supabase-Projekt aus.
// Läuft über die Management API mit SUPABASE_ACCESS_TOKEN aus .env.local, als Datenbank-Admin.
// Aufruf: node --env-file=.env.local scripts/sb-sql.mjs <datei.sql>
//         node --env-file=.env.local scripts/sb-sql.mjs -e "select 1"
import { readFileSync } from 'node:fs'

const ref = process.env.VITE_SUPABASE_URL?.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
const token = process.env.SUPABASE_ACCESS_TOKEN?.trim()
const [flag, arg] = process.argv.slice(2)
const query = flag === '-e' ? arg : flag ? readFileSync(flag, 'utf8') : null
if (!ref || !token || !query) {
  console.error('Aufruf: node --env-file=.env.local scripts/sb-sql.mjs <datei.sql> | -e "<sql>"')
  process.exit(1)
}
const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query }),
})
const text = await res.text()
console.log(res.status, text.slice(0, 4000))
if (!res.ok) process.exitCode = 2
