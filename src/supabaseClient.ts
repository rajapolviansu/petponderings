import { createClient } from '@supabase/supabase-js'

const rawUrl =
  import.meta.env.VITE_SUPABASE_URL?.trim() ||
  import.meta.env.SUPABASE_URL?.trim()
const rawKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  import.meta.env.SUPABASE_ANON_KEY?.trim()

/** Kun false, kirjautuminen ja tietokanta eivät toimi — täytä .env ja käynnistä dev-palvelin uudelleen. */
export const isSupabaseConfigured = Boolean(rawUrl && rawKey)

// createClient kaatuu tyhjillä arvoilla; placeholderit sallivat Reactin mountata kehityksessä.
const PLACEHOLDER_URL = 'VITE_SUPABASE_URL'
const PLACEHOLDER_KEY = 'VITE_SUPABASE_ANON_KEY'

const supabaseUrl = rawUrl || PLACEHOLDER_URL
const supabaseKey = rawKey || PLACEHOLDER_KEY


export const supabase = createClient(supabaseUrl, supabaseKey)
