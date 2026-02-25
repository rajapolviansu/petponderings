import { createClient } from '@supabase/supabase-js'

// Käytetään varalta tyhjiä merkkijonoja, jos muuttujia ei löydy
const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL || ''
const supabaseKey = import.meta.env?.VITE_SUPABASE_ANON_KEY || ''

// Tarkistetaan onko meillä oikeasti osoite (pitää alkaa https)
const isValidUrl = supabaseUrl.startsWith('https');

export const supabase = createClient(
  isValidUrl ? supabaseUrl : 'https://placeholder.supabase.co',
  supabaseKey || 'placeholder'
)