-- Private notification topics are scoped to exactly one authenticated profile.
drop policy if exists notification_realtime_receive on realtime.messages;
create policy notification_realtime_receive
on realtime.messages
for select
to authenticated
using (
  (select realtime.topic()) = ('notifications:' || (select auth.uid())::text)
);
