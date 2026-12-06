import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // Port 3000, weil Supabase die Bestätigungs-Links standardmäßig dorthin schickt.
  // host: true, damit du die App im gleichen WLAN auch am Handy öffnen kannst.
  server: { port: 3000, host: true },
})
