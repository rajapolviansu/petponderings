import { createClient } from '@supabase/supabase-js'

const rawUrl =
  import.meta.env.VITE_SUPABASE_URL?.trim() ||
  import.meta.env.SUPABASE_URL?.trim()
const rawKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  import.meta.env.SUPABASE_ANON_KEY?.trim()

/** Kun false, kirjautuminen ja tietokanta eivät toimi — täytä .env ja käynnistä dev-palvelin uudelleen. */
export const isSupabaseConfigured = Boolean(rawUrl && rawKey)

// createClient vaatii syntaktisesti kelvollisen HTTP(S)-osoitteen myös silloin,
// kun oikeat .env-arvot puuttuvat ja UI näyttää konfiguraatiovaroituksen.
const PLACEHOLDER_URL = 'http://localhost:54321'
const PLACEHOLDER_KEY = 'missing-supabase-anon-key'

const supabaseUrl = rawUrl || PLACEHOLDER_URL
const supabaseKey = rawKey || PLACEHOLDER_KEY


export const supabase = createClient(supabaseUrl, supabaseKey)

export const getAuthRedirectUrl = () => {
  const redirectUrl = new URL(window.location.href)
  redirectUrl.search = ""
  redirectUrl.hash = ""
  return redirectUrl.toString()
}
