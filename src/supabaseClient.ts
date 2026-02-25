import { createClient } from '@supabase/supabase-js'

// Haetaan muuttujat turvallisesti
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ""
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ""

// Tarkistetaan onko tiedot oikeasti olemassa
export const isConfigured = supabaseUrl.includes("supabase.co") && supabaseKey.length > 20

// Luodaan client vain jos tiedot ovat järkeviä, muuten käytetään feikkiä ettei kaadu
export const supabase = createClient(
  isConfigured ? supabaseUrl : "https://placeholder.supabase.co",
  isConfigured ? supabaseKey : "placeholder"
)