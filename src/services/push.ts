import { supabase } from '../lib/supabase'

function base64UrlToUint8Array(value: string) {
  const padded = `${value}${'='.repeat((4 - value.length % 4) % 4)}`.replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(padded); return Uint8Array.from(raw, (character) => character.charCodeAt(0))
}

/** Registers a generic, non-secret Web Push subscription for the signed-in user. */
export async function enableWebPush(vapidPublicKey: string) {
  if (!supabase || !('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('Este navegador no admite notificaciones push.')
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('No se otorgó permiso de notificaciones.')
  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToUint8Array(vapidPublicKey) })
  const json = subscription.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error('No se pudo leer la suscripción push.')
  const { data: session } = await supabase.auth.getUser()
  if (!session.user) throw new Error('Sesión requerida.')
  const { error } = await supabase.from('push_subscriptions').upsert({ profile_id: session.user.id, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth, user_agent: navigator.userAgent }, { onConflict: 'endpoint' })
  if (error) throw error
}
