import { corsHeaders, json } from '../_shared/cors.ts'
import { adminClient, userClient } from '../_shared/client.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Método no permitido' }, 405)
  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Sesión requerida' }, 401)
  try {
    const { threadId, body } = await request.json()
    if (typeof threadId !== 'string' || typeof body !== 'string') return json({ error: 'Mensaje no válido' }, 400)
    const client = userClient(authorization)
    const { data, error } = await client.rpc('send_anonymous_message', { p_thread_id: threadId, p_body: body })
    if (error) return json({ error: error.message }, 422)
    // Broadcast contains no identity, body, profile id or delivery metadata.
    const channel = adminClient().channel(`anonymous:${threadId}`, { config: { private: true } })
    await channel.send({ type: 'broadcast', event: 'message', payload: { id: data.id, createdAt: data.createdAt } })
    await channel.unsubscribe()
    return json(data)
  } catch (error) {
    console.error('send-anonymous-message', error)
    return json({ error: 'No se pudo enviar el mensaje.' }, 500)
  }
})
