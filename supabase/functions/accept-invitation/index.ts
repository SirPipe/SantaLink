import { corsHeaders, json } from '../_shared/cors.ts'
import { sha256Hex } from '../_shared/crypto.ts'
import { userClient } from '../_shared/client.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Método no permitido' }, 405)
  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Primero crea una sesión segura.' }, 401)
  try {
    const { token, displayName, phone, notificationConsent } = await request.json()
    if (typeof token !== 'string' || token.length < 32 || typeof displayName !== 'string' || typeof phone !== 'string' || notificationConsent !== true) return json({ error: 'Datos de invitación no válidos.' }, 400)
    const client = userClient(authorization)
    const { data: identity } = await client.auth.getUser()
    if (!identity.user) return json({ error: 'Sesión inválida.' }, 401)
    const normalizedPhone = phone.replace(/[ ()-]/g, '')
    const { data: familyId, error } = await client.rpc('redeem_invitation', { p_token_hash: await sha256Hex(token), p_display_name: displayName, p_phone_e164: normalizedPhone, p_notification_consent: true })
    if (error) return json({ error: error.message }, 422)
    return json({ familyId })
  } catch (error) {
    console.error('accept-invitation', error)
    return json({ error: 'No fue posible aceptar la invitación.' }, 500)
  }
})
