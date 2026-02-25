import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

// Jos muuttujat puuttuvat, createClient antaa selkeän virheen
export const supabase = createClient(supabaseUrl, supabaseKey)