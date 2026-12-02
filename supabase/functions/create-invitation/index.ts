import { corsHeaders, json } from '../_shared/cors.ts'
import { adminClient, userClient } from '../_shared/client.ts'
import { sha256Hex } from '../_shared/crypto.ts'

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Método no permitido' }, 405)
  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Sesión requerida' }, 401)
  try {
    const { familyId, expiresAt } = await request.json()
    if (typeof familyId !== 'string' || !/^[0-9a-f-]{36}$/i.test(familyId)) return json({ error: 'Familia no válida' }, 400)
    const expiration = new Date(expiresAt)
    if (Number.isNaN(expiration.valueOf()) || expiration <= new Date() || expiration > new Date(Date.now() + 90 * 24 * 60 * 60_000)) return json({ error: 'La expiración debe ser futura y menor a 90 días.' }, 400)
    const userScoped = userClient(authorization)
    const { data: identity } = await userScoped.auth.getUser()
    if (!identity.user) return json({ error: 'Sesión inválida' }, 401)
    const { data: membership } = await userScoped.from('family_members').select('role').eq('family_id', familyId).eq('profile_id', identity.user.id).maybeSingle()
    if (membership?.role !== 'admin') return json({ error: 'No autorizado' }, 403)
    const token = randomToken()
    const service = adminClient()
    const { error } = await service.from('invitations').insert({ family_id: familyId, created_by: identity.user.id, token_hash: await sha256Hex(token), expires_at: expiration.toISOString() })
    if (error) throw error
    const baseUrl = Deno.env.get('APP_ORIGIN') ?? 'http://localhost:5173'
    return json({ url: `${baseUrl}/invitacion/${token}`, expiresAt: expiration.toISOString() })
  } catch (error) {
    console.error('create-invitation', error)
    return json({ error: 'No fue posible crear la invitación.' }, 500)
  }
})
