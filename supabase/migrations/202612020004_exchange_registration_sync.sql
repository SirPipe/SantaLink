-- A family member only becomes eligible for a draw after the registration window is opened.
-- This repairs existing exchanges and lets an administrator reopen registration safely.
create or replace function public.sync_exchange_members_from_family(p_exchange_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_family_id uuid;
  v_status public.exchange_status;
  v_inserted integer;
begin
  select family_id, status
    into v_family_id, v_status
    from public.exchanges
    where id = p_exchange_id
    for update;

  if not found then
    raise exception 'Intercambio no encontrado';
  end if;
  if not public.is_family_admin(v_family_id) then
    raise exception 'No autorizado';
  end if;
  if v_status <> 'registration_open' then
    raise exception 'Abre el registro antes de incorporar integrantes';
  end if;

  insert into public.exchange_members(exchange_id, profile_id)
    select p_exchange_id, fm.profile_id
    from public.family_members fm
    where fm.family_id = v_family_id
    on conflict (exchange_id, profile_id) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

-- Ensure every existing exchange member owns a wishlist. The trigger keeps this true for future rows.
insert into public.wishlists(exchange_id, profile_id)
  select em.exchange_id, em.profile_id
  from public.exchange_members em
  on conflict (exchange_id, profile_id) do nothing;

grant execute on function public.sync_exchange_members_from_family(uuid) to authenticated;
