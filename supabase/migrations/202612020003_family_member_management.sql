create or replace function public.get_family_management_members(p_family_id uuid)
returns table(profile_id uuid, display_name text, avatar_path text, role public.app_role, joined_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_family_admin(p_family_id) then raise exception 'No autorizado'; end if;
  return query
    select p.id, p.display_name, p.avatar_path, fm.role, fm.joined_at
    from public.family_members fm
    join public.profiles p on p.id = fm.profile_id
    where fm.family_id = p_family_id
    order by case when fm.role = 'admin' then 0 else 1 end, p.display_name;
end; $$;

create or replace function public.remove_family_member(p_family_id uuid, p_profile_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare is_owner boolean;
begin
  if not public.is_family_admin(p_family_id) then raise exception 'No autorizado'; end if;
  select owner_id = p_profile_id into is_owner from public.families where id = p_family_id for update;
  if not found then raise exception 'Familia no encontrada'; end if;
  if is_owner then raise exception 'No se puede eliminar a la persona propietaria de la familia'; end if;
  if exists (
    select 1 from public.exchange_members em
    join public.exchanges e on e.id = em.exchange_id
    where e.family_id = p_family_id and em.profile_id = p_profile_id and e.status in ('drawing', 'drawn', 'completed')
  ) then raise exception 'No se puede eliminar a una persona con un sorteo iniciado o finalizado'; end if;
  delete from public.exchange_members
    where profile_id = p_profile_id and exchange_id in (select id from public.exchanges where family_id = p_family_id);
  delete from public.family_members where family_id = p_family_id and profile_id = p_profile_id;
  if not found then raise exception 'La persona no pertenece a esta familia'; end if;
  insert into public.audit_logs(actor_id, family_id, action, metadata)
    values (auth.uid(), p_family_id, 'family_member_removed', jsonb_build_object('removed_profile_id', p_profile_id));
end; $$;

grant execute on function public.get_family_management_members(uuid), public.remove_family_member(uuid, uuid) to authenticated;
