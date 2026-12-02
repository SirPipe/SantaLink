-- SantaLink: security-first normalized schema. Run with Supabase CLI/SQL Editor.
create extension if not exists pgcrypto;

do $$ begin
  create type public.app_role as enum ('admin', 'participant');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.exchange_status as enum ('draft', 'registration_open', 'registration_closed', 'scheduled', 'drawing', 'drawn', 'completed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.wish_priority as enum ('low', 'medium', 'high');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.notification_status as enum ('queued', 'processing', 'delivered', 'failed', 'cancelled');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.notification_channel as enum ('internal', 'push', 'whatsapp', 'simulated');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 80),
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  avatar_path text,
  notification_consent boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(), name text not null check (char_length(name) between 2 and 100),
  photo_path text, owner_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade, role public.app_role not null default 'participant',
  joined_at timestamptz not null default now(), unique (family_id, profile_id)
);
create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict, token_hash text not null unique,
  expires_at timestamptz not null, revoked_at timestamptz, consumed_at timestamptz, consumed_by uuid references public.profiles(id),
  created_at timestamptz not null default now(), check (expires_at > created_at)
);
create table if not exists public.exchanges (
  id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade,
  name text not null check (char_length(name) between 3 and 100), status public.exchange_status not null default 'draft',
  draw_at timestamptz, delivery_at timestamptz not null, registration_deadline timestamptz not null,
  timezone text not null default 'America/Mexico_City', budget_min numeric(10,2) not null check (budget_min > 0), budget_max numeric(10,2) not null check (budget_max >= budget_min),
  location text, description text, rules text, drawing_started_at timestamptz, drawn_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (delivery_at > registration_deadline)
);
create table if not exists public.exchange_members (
  id uuid primary key default gen_random_uuid(), exchange_id uuid not null references public.exchanges(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade, confirmed_at timestamptz, opted_out_at timestamptz,
  created_at timestamptz not null default now(), unique (exchange_id, profile_id)
);
create table if not exists public.restrictions (
  id uuid primary key default gen_random_uuid(), exchange_id uuid not null references public.exchanges(id) on delete cascade,
  giver_id uuid not null references public.profiles(id) on delete cascade, receiver_id uuid not null references public.profiles(id) on delete cascade,
  reason text check (char_length(reason) <= 200), created_at timestamptz not null default now(),
  unique (exchange_id, giver_id, receiver_id), check (giver_id <> receiver_id)
);
-- Assignments are intentionally never readable directly by end-user roles.
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(), exchange_id uuid not null references public.exchanges(id) on delete cascade,
  giver_id uuid not null references public.profiles(id) on delete cascade, receiver_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), revealed_at timestamptz,
  unique (exchange_id, giver_id), unique (exchange_id, receiver_id), check (giver_id <> receiver_id)
);
create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(), exchange_id uuid not null references public.exchanges(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (exchange_id, profile_id)
);
create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(), wishlist_id uuid not null references public.wishlists(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120), description text check (char_length(description) <= 500), image_path text,
  estimated_price numeric(10,2) check (estimated_price > 0), purchase_url text check (purchase_url is null or purchase_url ~ '^https?://'),
  size text check (char_length(size) <= 60), color text check (char_length(color) <= 60), priority public.wish_priority not null default 'medium', is_favorite boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- Internal identity columns below are never exposed through direct SELECT/RLS.
create table if not exists public.anonymous_threads (
  id uuid primary key default gen_random_uuid(), exchange_id uuid not null references public.exchanges(id) on delete cascade,
  assignment_id uuid not null unique references public.assignments(id) on delete cascade,
  giver_id uuid not null references public.profiles(id) on delete cascade, receiver_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), last_message_at timestamptz
);
create table if not exists public.anonymous_messages (
  id uuid primary key default gen_random_uuid(), thread_id uuid not null references public.anonymous_threads(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade, author_side text not null check (author_side in ('secret_santa', 'recipient')),
  body text not null check (char_length(body) between 1 and 1000), created_at timestamptz not null default now()
);
create table if not exists public.message_reports (
  id uuid primary key default gen_random_uuid(), message_id uuid not null references public.anonymous_messages(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade, reason text not null check (char_length(reason) between 3 and 500), created_at timestamptz not null default now(), unique(message_id, reporter_id)
);
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('registration','reminder','draw_started','draw_result','anonymous_message','delivery_reminder')),
  title text not null check (char_length(title) <= 120), body text not null check (char_length(body) <= 500), data jsonb not null default '{}'::jsonb,
  read_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.notification_jobs (
  id uuid primary key default gen_random_uuid(), notification_id uuid references public.notifications(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade, channel public.notification_channel not null,
  idempotency_key text not null unique, payload jsonb not null default '{}'::jsonb, status public.notification_status not null default 'queued', attempts smallint not null default 0 check (attempts between 0 and 8),
  scheduled_for timestamptz not null default now(), locked_at timestamptz, delivered_at timestamptz, provider_message_id text, last_error text, created_at timestamptz not null default now()
);
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique, p256dh text not null, auth text not null, user_agent text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(id) on delete set null, family_id uuid references public.families(id) on delete set null,
  exchange_id uuid references public.exchanges(id) on delete set null, action text not null, metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);

create index if not exists family_members_profile_idx on public.family_members(profile_id, family_id);
create index if not exists exchanges_family_status_idx on public.exchanges(family_id, status);
create index if not exists exchange_members_profile_idx on public.exchange_members(profile_id, exchange_id);
create index if not exists assignments_giver_idx on public.assignments(giver_id, exchange_id);
create index if not exists wishlist_items_wishlist_idx on public.wishlist_items(wishlist_id, priority);
create index if not exists messages_thread_created_idx on public.anonymous_messages(thread_id, created_at);
create index if not exists notifications_profile_created_idx on public.notifications(profile_id, created_at desc);
create index if not exists notification_jobs_queue_idx on public.notification_jobs(status, scheduled_for);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger families_touch before update on public.families for each row execute function public.touch_updated_at();
create trigger exchanges_touch before update on public.exchanges for each row execute function public.touch_updated_at();
create trigger wishlists_touch before update on public.wishlists for each row execute function public.touch_updated_at();
create trigger wishlist_items_touch before update on public.wishlist_items for each row execute function public.touch_updated_at();
create trigger push_subscriptions_touch before update on public.push_subscriptions for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.profiles (id, display_name) values (new.id, coalesce(nullif(left(new.raw_user_meta_data ->> 'display_name', 80), ''), 'Participante')) on conflict (id) do nothing; return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
create or replace function public.add_family_owner() returns trigger language plpgsql security definer set search_path = public as $$ begin insert into public.family_members(family_id, profile_id, role) values(new.id, new.owner_id, 'admin') on conflict do nothing; return new; end; $$;
create trigger family_owner_membership after insert on public.families for each row execute function public.add_family_owner();

create or replace function public.is_family_member(p_family_id uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from family_members where family_id = p_family_id and profile_id = auth.uid()) $$;
create or replace function public.is_family_admin(p_family_id uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from family_members where family_id = p_family_id and profile_id = auth.uid() and role = 'admin') $$;
create or replace function public.is_exchange_member(p_exchange_id uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from exchange_members where exchange_id = p_exchange_id and profile_id = auth.uid() and opted_out_at is null) $$;

alter table public.profiles enable row level security; alter table public.families enable row level security; alter table public.family_members enable row level security; alter table public.invitations enable row level security; alter table public.exchanges enable row level security; alter table public.exchange_members enable row level security; alter table public.restrictions enable row level security; alter table public.assignments enable row level security; alter table public.wishlists enable row level security; alter table public.wishlist_items enable row level security; alter table public.anonymous_threads enable row level security; alter table public.anonymous_messages enable row level security; alter table public.message_reports enable row level security; alter table public.notifications enable row level security; alter table public.notification_jobs enable row level security; alter table public.push_subscriptions enable row level security; alter table public.audit_logs enable row level security;

create policy profiles_self on public.profiles for select using (id = auth.uid());
create policy profiles_self_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy family_select on public.families for select using (public.is_family_member(id));
create policy family_insert on public.families for insert with check (owner_id = auth.uid());
create policy family_admin_write on public.families for update using (public.is_family_admin(id)) with check (public.is_family_admin(id));
create policy members_select on public.family_members for select using (profile_id = auth.uid() or public.is_family_admin(family_id));
create policy members_admin_mutate on public.family_members for all using (public.is_family_admin(family_id)) with check (public.is_family_admin(family_id));
create policy invitations_admin_only on public.invitations for all using (public.is_family_admin(family_id)) with check (public.is_family_admin(family_id));
create policy exchanges_select on public.exchanges for select using (public.is_family_member(family_id));
create policy exchanges_admin_mutate on public.exchanges for all using (public.is_family_admin(family_id)) with check (public.is_family_admin(family_id));
create policy exchange_members_select on public.exchange_members for select using (profile_id = auth.uid() or exists(select 1 from public.exchanges e where e.id = exchange_id and public.is_family_admin(e.family_id)));
create policy exchange_members_admin_mutate on public.exchange_members for all using (exists(select 1 from exchanges e where e.id = exchange_id and public.is_family_admin(e.family_id))) with check (exists(select 1 from exchanges e where e.id = exchange_id and public.is_family_admin(e.family_id)));
create policy restrictions_admin_only on public.restrictions for all using (exists(select 1 from exchanges e where e.id = exchange_id and public.is_family_admin(e.family_id))) with check (exists(select 1 from exchanges e where e.id = exchange_id and public.is_family_admin(e.family_id)));
create policy wishlists_owner_or_gifter on public.wishlists for select using (profile_id = auth.uid() or exists(select 1 from assignments a where a.exchange_id = wishlists.exchange_id and a.giver_id = auth.uid() and a.receiver_id = wishlists.profile_id));
create policy wishlists_owner_mutate on public.wishlists for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy wishlist_items_allowed_view on public.wishlist_items for select using (exists(select 1 from wishlists w where w.id = wishlist_id and (w.profile_id = auth.uid() or exists(select 1 from assignments a where a.exchange_id = w.exchange_id and a.giver_id = auth.uid() and a.receiver_id = w.profile_id))));
create policy wishlist_items_owner_mutate on public.wishlist_items for all using (exists(select 1 from wishlists w where w.id = wishlist_id and w.profile_id = auth.uid())) with check (exists(select 1 from wishlists w where w.id = wishlist_id and w.profile_id = auth.uid()));
create policy notification_self on public.notifications for select using (profile_id = auth.uid());
create policy notification_self_update on public.notifications for update using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy push_subscription_self on public.push_subscriptions for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());
-- No end-user policies for assignments, anonymous threads/messages, jobs, reports or audit logs.

create or replace function public.create_wishlist_for_exchange_member() returns trigger language plpgsql security definer set search_path = public as $$ begin insert into public.wishlists(exchange_id, profile_id) values(new.exchange_id, new.profile_id) on conflict do nothing; return new; end $$;
create trigger exchange_member_wishlist after insert on public.exchange_members for each row execute function public.create_wishlist_for_exchange_member();

create or replace function public.get_family_roster(p_family_id uuid) returns table(display_name text, avatar_path text) language sql security definer set search_path = public as $$
  select p.display_name, p.avatar_path from public.family_members fm join public.profiles p on p.id = fm.profile_id where fm.family_id = p_family_id and public.is_family_member(p_family_id) order by p.display_name
$$;
create or replace function public.get_exchange_roster(p_exchange_id uuid) returns table(display_name text, confirmed boolean) language sql security definer set search_path = public as $$
  select p.display_name, em.confirmed_at is not null from public.exchange_members em join public.profiles p on p.id = em.profile_id where em.exchange_id = p_exchange_id and public.is_exchange_member(p_exchange_id) order by p.display_name
$$;

create or replace function public.redeem_invitation(p_token_hash text, p_display_name text, p_phone_e164 text, p_notification_consent boolean) returns uuid language plpgsql security definer set search_path = public as $$
declare invitation_row public.invitations; current_user_id uuid := auth.uid();
begin
  if current_user_id is null then raise exception 'Se requiere una sesión'; end if;
  if char_length(trim(p_display_name)) not between 2 and 80 or p_phone_e164 is null or p_phone_e164 !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'Datos de registro no válidos'; end if;
  select * into invitation_row from public.invitations where token_hash = p_token_hash and revoked_at is null and consumed_at is null and expires_at > now() for update;
  if not found then raise exception 'La invitación no es válida, fue revocada o expiró'; end if;
  update public.profiles set display_name = trim(p_display_name), phone_e164 = p_phone_e164, notification_consent = p_notification_consent where id = current_user_id;
  insert into public.family_members(family_id, profile_id, role) values(invitation_row.family_id, current_user_id, 'participant') on conflict do nothing;
  insert into public.exchange_members(exchange_id, profile_id)
    select id, current_user_id from public.exchanges where family_id = invitation_row.family_id and status = 'registration_open'
    on conflict do nothing;
  update public.invitations set consumed_at = now(), consumed_by = current_user_id where id = invitation_row.id;
  return invitation_row.family_id;
end; $$;

create or replace function public.start_secure_draw(p_exchange_id uuid) returns integer language plpgsql security definer set search_path = public as $$
declare v_family uuid; v_status public.exchange_status; giver_ids uuid[]; receiver_ids uuid[]; attempt int; has_violation boolean; assignment_count int;
begin
  select family_id, status into v_family, v_status from public.exchanges where id = p_exchange_id for update;
  if not found then raise exception 'Intercambio no encontrado'; end if;
  if not public.is_family_admin(v_family) then raise exception 'No autorizado'; end if;
  if v_status in ('drawing','drawn','completed') then raise exception 'El sorteo ya fue iniciado o finalizado'; end if;
  if v_status not in ('registration_closed','scheduled') then raise exception 'Cierra el registro o programa el sorteo antes de iniciarlo'; end if;
  if exists(select 1 from public.assignments where exchange_id = p_exchange_id) then raise exception 'El sorteo ya existe'; end if;
  perform pg_advisory_xact_lock(hashtext(p_exchange_id::text));
  select array_agg(profile_id order by gen_random_uuid()) into giver_ids from public.exchange_members where exchange_id = p_exchange_id and confirmed_at is not null and opted_out_at is null;
  if coalesce(array_length(giver_ids, 1), 0) < 2 then raise exception 'Se requieren dos participantes confirmados'; end if;
  update public.exchanges set status = 'drawing', drawing_started_at = now() where id = p_exchange_id;
  for attempt in 1..5000 loop
    select array_agg(member_id order by gen_random_uuid()) into receiver_ids from unnest(giver_ids) as member_id;
    select exists(select 1 from unnest(giver_ids, receiver_ids) as pair(giver_id, receiver_id) where pair.giver_id = pair.receiver_id or exists(select 1 from public.restrictions r where r.exchange_id = p_exchange_id and r.giver_id = pair.giver_id and r.receiver_id = pair.receiver_id)) into has_violation;
    if not has_violation then
      insert into public.assignments(exchange_id, giver_id, receiver_id) select p_exchange_id, pair.giver_id, pair.receiver_id from unnest(giver_ids, receiver_ids) as pair(giver_id, receiver_id);
      insert into public.anonymous_threads(exchange_id, assignment_id, giver_id, receiver_id) select a.exchange_id, a.id, a.giver_id, a.receiver_id from public.assignments a where a.exchange_id = p_exchange_id;
      get diagnostics assignment_count = row_count;
      update public.exchanges set status = 'drawn', drawn_at = now() where id = p_exchange_id;
      insert into public.audit_logs(actor_id, family_id, exchange_id, action, metadata) values(auth.uid(), v_family, p_exchange_id, 'draw_completed', jsonb_build_object('assignment_count', assignment_count));
      return assignment_count;
    end if;
  end loop;
  update public.exchanges set status = 'registration_closed' where id = p_exchange_id;
  raise exception 'No existe una configuración de sorteo válida con las restricciones actuales';
end; $$;

create or replace function public.get_my_assignment(p_exchange_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare result jsonb;
begin
  if not public.is_exchange_member(p_exchange_id) then raise exception 'No autorizado'; end if;
  select jsonb_build_object('recipientName', p.display_name, 'revealedAt', a.revealed_at) into result from public.assignments a join public.profiles p on p.id = a.receiver_id where a.exchange_id = p_exchange_id and a.giver_id = auth.uid();
  if result is null then raise exception 'El resultado aún no está disponible'; end if;
  update public.assignments set revealed_at = coalesce(revealed_at, now()) where exchange_id = p_exchange_id and giver_id = auth.uid();
  return result;
end; $$;

create or replace function public.confirm_exchange_participation(p_exchange_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists(select 1 from public.exchanges where id = p_exchange_id and status = 'registration_open' and registration_deadline > now()) then raise exception 'El registro no está disponible'; end if;
  update public.exchange_members set confirmed_at = now(), opted_out_at = null where exchange_id = p_exchange_id and profile_id = auth.uid();
  if not found then raise exception 'No perteneces a este intercambio'; end if;
end; $$;

create or replace function public.get_my_anonymous_threads(p_exchange_id uuid) returns table(id uuid, unread_count bigint, last_message_at timestamptz) language sql security definer set search_path = public as $$
  select t.id, count(m.id) filter(where m.author_id <> auth.uid()) as unread_count, t.last_message_at from public.anonymous_threads t left join public.anonymous_messages m on m.thread_id = t.id where t.exchange_id = p_exchange_id and (t.giver_id = auth.uid() or t.receiver_id = auth.uid()) group by t.id, t.last_message_at
$$;
create or replace function public.get_anonymous_messages(p_thread_id uuid) returns table(id uuid, body text, created_at timestamptz, author_alias text) language sql security definer set search_path = public as $$
  select m.id, m.body, m.created_at, case when m.author_id = auth.uid() then 'Tú' else 'Santa secreto' end from public.anonymous_messages m join public.anonymous_threads t on t.id = m.thread_id where m.thread_id = p_thread_id and (t.giver_id = auth.uid() or t.receiver_id = auth.uid()) order by m.created_at asc
$$;
create or replace function public.send_anonymous_message(p_thread_id uuid, p_body text) returns jsonb language plpgsql security definer set search_path = public as $$
declare own_side text; new_id uuid;
begin
  if char_length(trim(p_body)) not between 1 and 1000 then raise exception 'Mensaje no válido'; end if;
  select case when giver_id = auth.uid() then 'secret_santa' when receiver_id = auth.uid() then 'recipient' else null end into own_side from public.anonymous_threads where id = p_thread_id for update;
  if own_side is null then raise exception 'No autorizado'; end if;
  if exists(select 1 from public.anonymous_messages where thread_id = p_thread_id and author_id = auth.uid() and created_at > now() - interval '3 seconds') then raise exception 'Espera antes de enviar otro mensaje'; end if;
  insert into public.anonymous_messages(thread_id, author_id, author_side, body) values(p_thread_id, auth.uid(), own_side, trim(p_body)) returning id into new_id;
  update public.anonymous_threads set last_message_at = now() where id = p_thread_id;
  return jsonb_build_object('id', new_id, 'createdAt', now());
end; $$;
create or replace function public.report_anonymous_message(p_message_id uuid, p_reason text) returns void language plpgsql security definer set search_path = public as $$
begin
  if char_length(trim(p_reason)) not between 3 and 500 then raise exception 'Reporte no válido'; end if;
  if not exists(select 1 from public.anonymous_messages m join public.anonymous_threads t on t.id=m.thread_id where m.id=p_message_id and (t.giver_id=auth.uid() or t.receiver_id=auth.uid())) then raise exception 'No autorizado'; end if;
  insert into public.message_reports(message_id, reporter_id, reason) values(p_message_id, auth.uid(), trim(p_reason)) on conflict do nothing;
end; $$;

create or replace function public.claim_notification_jobs(p_limit integer default 25) returns setof public.notification_jobs language plpgsql security definer set search_path = public as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Solo disponible para el procesador de cola'; end if;
  return query update public.notification_jobs set status = 'processing', attempts = attempts + 1, locked_at = now() where id in (select id from public.notification_jobs where status = 'queued' and scheduled_for <= now() order by scheduled_for for update skip locked limit greatest(1, least(p_limit, 100))) returning *;
end; $$;

revoke all on function public.start_secure_draw(uuid) from public;
grant execute on function public.start_secure_draw(uuid), public.get_family_roster(uuid), public.get_exchange_roster(uuid), public.get_my_assignment(uuid), public.confirm_exchange_participation(uuid), public.get_my_anonymous_threads(uuid), public.get_anonymous_messages(uuid), public.send_anonymous_message(uuid, text), public.report_anonymous_message(uuid, text) to authenticated;
grant execute on function public.redeem_invitation(text, text, text, boolean) to authenticated;
revoke all on function public.claim_notification_jobs(integer) from public;
grant execute on function public.claim_notification_jobs(integer) to service_role;

-- Private Realtime Broadcast: only an event id/timestamp is broadcast. Message bodies are read through the sanitized RPC.
alter table realtime.messages enable row level security;
create policy anonymous_broadcast_receive on realtime.messages for select to authenticated using (
  realtime.messages.extension = 'broadcast' and split_part(realtime.topic(), ':', 1) = 'anonymous' and exists (
    select 1 from public.anonymous_threads t where t.id::text = split_part(realtime.topic(), ':', 2) and (t.giver_id = auth.uid() or t.receiver_id = auth.uid())
  )
);
create policy anonymous_broadcast_send on realtime.messages for insert to authenticated with check (
  realtime.messages.extension = 'broadcast' and split_part(realtime.topic(), ':', 1) = 'anonymous' and exists (
    select 1 from public.anonymous_threads t where t.id::text = split_part(realtime.topic(), ':', 2) and (t.giver_id = auth.uid() or t.receiver_id = auth.uid())
  )
);

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values ('family-photos','family-photos',false,5242880,array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values ('wishlist-images','wishlist-images',false,5242880,array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
create policy family_photo_read on storage.objects for select using (bucket_id = 'family-photos' and public.is_family_member((storage.foldername(name))[1]::uuid));
create policy family_photo_admin_write on storage.objects for all using (bucket_id = 'family-photos' and public.is_family_admin((storage.foldername(name))[1]::uuid)) with check (bucket_id = 'family-photos' and public.is_family_admin((storage.foldername(name))[1]::uuid));
create policy wishlist_image_owner on storage.objects for all using (bucket_id = 'wishlist-images' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id = 'wishlist-images' and (storage.foldername(name))[1] = auth.uid()::text);
