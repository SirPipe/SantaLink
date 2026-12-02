import { supabase } from '../lib/supabase'
import { invitationSchema } from '../validations'

const client = () => { if (!supabase) throw new Error('Configura Supabase para usar autenticación.') ; return supabase }

export async function signInAdministrator(email: string, password: string) {
  const { data, error } = await client().auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signUpAdministrator(email: string, password: string, displayName: string) {
  const { data, error } = await client().auth.signUp({ email, password, options: { data: { display_name: displayName }, emailRedirectTo: window.location.origin } })
  if (error) throw error
  return data
}

/** Participant access begins with an Auth session; the phone is never used as a credential. */
export async function createParticipantSession() {
  const { data, error } = await client().auth.signInAnonymously({ options: { data: { onboarding: 'participant' } } })
  if (error) throw error
  return data
}

export async function acceptInvitation(token: string, input: { displayName: string; phone: string; notificationConsent: boolean }) {
  const parsed = invitationSchema.parse(input)
  const { data, error } = await client().functions.invoke('accept-invitation', { body: { token, ...parsed } })
  if (error) {
    const response = error.context
    if (response instanceof Response) {
      const payload = await response.clone().json().catch(() => null) as { error?: unknown } | null
      if (typeof payload?.error === 'string') throw new Error(payload.error)
    }
    throw error
  }
  return data as { familyId: string }
}

export async function signOutAndClearPrivateState() {
  const active = client()
  await active.auth.signOut({ scope: 'local' })
  sessionStorage.clear()
  localStorage.removeItem('santalink:last-private-route')
}
