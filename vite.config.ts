import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Salli sekä VITE_* että SUPABASE_* (.env) — oletuksena Vite näyttää vain VITE_-muuttujat.
  envPrefix: ['VITE_', 'SUPABASE_'],
})
