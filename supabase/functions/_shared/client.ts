import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const url = Deno.env.get('SUPABASE_URL')!
const publishableKeys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')!) as Record<string, string>
const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!) as Record<string, string>

export const adminClient = () => createClient(url, secretKeys.default, { auth: { autoRefreshToken: false, persistSession: false } })
export const userClient = (authorization: string) => createClient(url, publishableKeys.default, { global: { headers: { Authorization: authorization } }, auth: { autoRefreshToken: false, persistSession: false } })
