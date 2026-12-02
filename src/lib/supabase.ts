import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env, hasSupabaseConfiguration } from './env'

export const supabase: SupabaseClient | null = hasSupabaseConfiguration
  ? createClient(env.supabaseUrl!, env.supabaseAnonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      realtime: { params: { eventsPerSecond: 8 } },
    })
  : null
