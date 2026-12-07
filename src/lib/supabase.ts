import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { lerConfigSupabase } from './env'

const { url, anonKey } = lerConfigSupabase(import.meta.env)

// Tipos gerados do banco: rode `npm run db:types` depois de mudar uma migration.
export const supabase = createClient<Database>(url, anonKey)
