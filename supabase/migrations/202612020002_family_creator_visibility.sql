-- The creating owner may read its own family in the INSERT ... RETURNING path,
-- before the after-insert membership trigger becomes visible to RLS.
drop policy if exists family_select on public.families;
create policy family_select on public.families
  for select using (owner_id = auth.uid() or public.is_family_member(id));
