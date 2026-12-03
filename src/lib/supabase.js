import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// Jika .env kosong, aplikasi berjalan dalam mode demo
export const supabaseUrl = url
export const supabaseKey = key
export const isDemo = !url || !key
export const supabase = isDemo ? null : createClient(url, key)
