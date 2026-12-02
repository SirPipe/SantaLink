-- Return only the wishlist of the authenticated giver's assigned recipient.
-- No recipient profile identifier or unrelated wishlist is exposed.
create or replace function public.get_my_recipient_wishlist(p_exchange_id uuid)
returns table(
  id uuid,
  title text,
  description text,
  image_path text,
  estimated_price numeric,
  purchase_url text,
  size text,
  color text,
  priority public.wish_priority,
  is_favorite boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recipient_id uuid;
begin
  select receiver_id into v_recipient_id
  from public.assignments
  where exchange_id = p_exchange_id and giver_id = auth.uid();

  if v_recipient_id is null then
    raise exception 'Tu asignación aún no está disponible';
  end if;

  return query
    select wi.id, wi.title, wi.description, wi.image_path, wi.estimated_price,
      wi.purchase_url, wi.size, wi.color, wi.priority, wi.is_favorite
    from public.wishlists w
    join public.wishlist_items wi on wi.wishlist_id = w.id
    where w.exchange_id = p_exchange_id and w.profile_id = v_recipient_id
    order by wi.is_favorite desc, wi.priority, wi.created_at desc;
end;
$$;

grant execute on function public.get_my_recipient_wishlist(uuid) to authenticated;

-- RLS on notifications restricts each realtime subscriber to their own rows.
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
end;
$$;
