create table public.motor_profiles (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  profile_id uuid not null,
  settings jsonb not null check (jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 2048),
  primary key (owner_id, profile_id)
);
alter table public.motor_profiles enable row level security;
revoke all on public.motor_profiles from anon, authenticated;
grant select, insert, update on public.motor_profiles to authenticated;
create policy "Players read their own motors" on public.motor_profiles
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Players add their own motors" on public.motor_profiles
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Players edit their own motors" on public.motor_profiles
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
