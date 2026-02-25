import { createClient } from '@supabase/supabase-js'

// Haetaan ympäristömuuttujat .env-tiedostosta
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Tarkistus, jotta sovellus ei kaadu mystisesti jos avaimet puuttuvat
if (!supabaseUrl || !supabaseKey) {
  console.error("Supabase-asetukset puuttuvat! Tarkista .env-tiedosto.")
}

export const supabase = createClient(supabaseUrl, supabaseKey)
