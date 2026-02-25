import { createClient } from '@supabase/supabase-js'

// Haetaan muuttujat Viten ympäristöstä
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Tarkistus logeihin (näkyy selaimen konsolissa, jos jokin puuttuu)
if (!supabaseUrl || !supabaseKey) {
  console.error("SUPABASE VIRHE: URL tai Key puuttuu! Tarkista Sliplanen asetukset.")
}

// Luodaan client. Käytetään tyhjää merkkijonoa fallbackina placeholderin sijaan, 
// jolloin virheilmoitus on selkeämpi.
export const supabase = createClient(
  supabaseUrl || '', 
  supabaseKey || ''
)