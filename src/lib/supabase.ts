import { createClient } from '@supabase/supabase-js'
import { lerConfigSupabase } from './env'

const { url, anonKey } = lerConfigSupabase(import.meta.env)

// Tipagem com os tipos gerados do banco entra na fase 1 (npm run db:types).
export const supabase = createClient(url, anonKey)
