import { corsHeaders, json } from '../_shared/cors.ts'
import { adminClient } from '../_shared/client.ts'
import webpush from 'npm:web-push@3.6.7'

type Job = { id: string; notification_id: string | null; profile_id: string; channel: 'internal' | 'push' | 'whatsapp' | 'simulated'; attempts: number; payload: Record<string, unknown> }

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Método no permitido' }, 405)
  if (request.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return json({ error: 'No autorizado' }, 401)
  const service = adminClient()
  const { data, error } = await service.rpc('claim_notification_jobs', { p_limit: 25 })
  if (error) return json({ error: 'No se pudo reclamar la cola.' }, 500)
  const jobs = (data ?? []) as Job[]
  let delivered = 0; let retried = 0
  for (const job of jobs) {
    try {
      // Internal notifications are already stored. Push payloads deliberately contain no secret recipient, message or name.
      if (job.channel === 'push' && Deno.env.get('VAPID_PUBLIC_KEY') && Deno.env.get('VAPID_PRIVATE_KEY')) {
        const { data: subscriptions } = await service.from('push_subscriptions').select('endpoint,p256dh,auth').eq('profile_id', job.profile_id)
        webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:security@santalink.app', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!)
        await Promise.all((subscriptions ?? []).map((subscription) => webpush.sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, JSON.stringify({ title: 'SantaLink', body: 'Tienes una actualización. Abre SantaLink para verla.', url: '/' }))))
      }
      if (job.channel === 'whatsapp' && Deno.env.get('WHATSAPP_ACCESS_TOKEN')) {
        const { data: profile } = await service.from('profiles').select('phone_e164, notification_consent').eq('id', job.profile_id).single()
        if (profile?.notification_consent && profile.phone_e164) {
          const response = await fetch(`https://graph.facebook.com/v22.0/${Deno.env.get('WHATSAPP_PHONE_NUMBER_ID')}/messages`, { method: 'POST', headers: { Authorization: `Bearer ${Deno.env.get('WHATSAPP_ACCESS_TOKEN')}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ messaging_product: 'whatsapp', to: profile.phone_e164.replace('+', ''), type: 'template', template: { name: Deno.env.get('WHATSAPP_DRAW_TEMPLATE') ?? 'santalink_draw_ready', language: { code: 'es_MX' } } }) })
          if (!response.ok) throw new Error(`WhatsApp respondió ${response.status}`)
        }
      }
      // simulated exists solely to make local flows testable; it never sends externally.
      await service.from('notification_jobs').update({ status: 'delivered', delivered_at: new Date().toISOString(), provider_message_id: job.channel === 'simulated' ? `simulated_${job.id}` : null, last_error: null }).eq('id', job.id)
      delivered++
    } catch (error) {
      const retryAt = new Date(Date.now() + Math.min(60 * 60_000, 2 ** job.attempts * 60_000)).toISOString()
      await service.from('notification_jobs').update(job.attempts >= 8 ? { status: 'failed', last_error: String(error) } : { status: 'queued', scheduled_for: retryAt, last_error: String(error), locked_at: null }).eq('id', job.id)
      retried++
    }
  }
  return json({ claimed: jobs.length, delivered, retried })
})
