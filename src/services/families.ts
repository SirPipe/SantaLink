import { supabase } from '../lib/supabase'

const client = () => { if (!supabase) throw new Error('Supabase no está configurado.') ; return supabase }

export async function createFamily(name: string) {
  const active = client(); const { data: current } = await active.auth.getUser(); if (!current.user) throw new Error('Sesión requerida.')
  const { error } = await active.from('families').insert({ name: name.trim(), owner_id: current.user.id })
  if (error) throw error
}

export async function createPrivateInvitation(familyId: string, expiresAt: Date) {
  const { data, error } = await client().functions.invoke('create-invitation', { body: { familyId, expiresAt: expiresAt.toISOString() } })
  if (error) throw error
  return data as { url: string; expiresAt: string }
}

export async function revokeInvitation(invitationId: string) {
  const { error } = await client().from('invitations').update({ revoked_at: new Date().toISOString() }).eq('id', invitationId).is('consumed_at', null)
  if (error) throw error
}
