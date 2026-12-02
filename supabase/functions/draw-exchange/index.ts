import { corsHeaders, json } from '../_shared/cors.ts'
import { adminClient, userClient } from '../_shared/client.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Método no permitido' }, 405)
  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Sesión requerida' }, 401)
  try {
    const { exchangeId } = await request.json()
    if (typeof exchangeId !== 'string' || !/^[0-9a-f-]{36}$/i.test(exchangeId)) return json({ error: 'Intercambio no válido' }, 400)
    const client = userClient(authorization)
    const { data: identity, error: identityError } = await client.auth.getUser()
    if (identityError || !identity.user) return json({ error: 'Sesión inválida' }, 401)
    const { data: assignmentCount, error: drawError } = await client.rpc('start_secure_draw', { p_exchange_id: exchangeId })
    if (drawError) return json({ error: drawError.message }, 422)

    // Queue only generic, lock-screen-safe content. Delivery is another worker/function.
    const service = adminClient()
    const { data: members, error: membersError } = await service.from('exchange_members').select('profile_id').eq('exchange_id', exchangeId).not('confirmed_at', 'is', null).is('opted_out_at', null)
    if (membersError) throw membersError
    const rows = (members ?? []).flatMap(({ profile_id }) => {
      const notificationId = crypto.randomUUID()
      return [
        { id: notificationId, profile_id, kind: 'draw_result', title: 'Tu misión navideña está lista', body: 'Entra a SantaLink para descubrirla.', data: { exchangeId } },
        { notification_id: notificationId, profile_id, channel: 'internal', idempotency_key: `draw:${exchangeId}:${profile_id}:internal`, payload: { exchangeId } },
        { notification_id: notificationId, profile_id, channel: 'push', idempotency_key: `draw:${exchangeId}:${profile_id}:push`, payload: { exchangeId } },
        { notification_id: notificationId, profile_id, channel: Deno.env.get('WHATSAPP_ACCESS_TOKEN') ? 'whatsapp' : 'simulated', idempotency_key: `draw:${exchangeId}:${profile_id}:message`, payload: { exchangeId } },
      ]
    })
    const notifications = rows.filter((_, index) => index % 4 === 0)
    const jobs = rows.filter((_, index) => index % 4 !== 0)
    const notificationResult = await service.from('notifications').insert(notifications)
    if (notificationResult.error) throw notificationResult.error
    const jobResult = await service.from('notification_jobs').insert(jobs)
    if (jobResult.error) throw jobResult.error
    return json({ exchangeId, assignmentCount, notificationJobsQueued: jobs.length })
  } catch (error) {
    console.error('draw-exchange', error)
    return json({ error: 'No fue posible iniciar el sorteo.' }, 500)
  }
})
