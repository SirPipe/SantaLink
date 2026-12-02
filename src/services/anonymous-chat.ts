import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { AnonymousMessage } from '../types/domain'
import { messageSchema } from '../validations'

export async function listAnonymousMessages(threadId: string): Promise<AnonymousMessage[]> {
  if (!supabase) throw new Error('Supabase no está configurado.')
  const { data, error } = await supabase.rpc('get_anonymous_messages', { p_thread_id: threadId })
  if (error) throw error
  return (data ?? []).map((row: { id: string; body: string; created_at: string; author_alias: string }) => ({ id: row.id, body: row.body, sentAt: row.created_at, author: row.author_alias === 'Tú' ? 'me' : 'secret-santa' }))
}

export async function postAnonymousMessage(threadId: string, body: string) {
  if (!supabase) throw new Error('Supabase no está configurado.')
  const parsed = messageSchema.parse({ body })
  const { data, error } = await supabase.functions.invoke('send-anonymous-message', { body: { threadId, body: parsed.body } })
  if (error) throw error
  return data
}

/** Event payload is deliberately content-free; refresh via the sanitized RPC after receiving it. */
export function subscribeToAnonymousThread(threadId: string, onMessage: () => void): RealtimeChannel | null {
  if (!supabase) return null
  return supabase.channel(`anonymous:${threadId}`, { config: { private: true } }).on('broadcast', { event: 'message' }, onMessage).subscribe()
}
