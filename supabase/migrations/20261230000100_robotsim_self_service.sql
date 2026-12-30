-- No user ID parameter. Require a recent authenticated sign-in.
create or replace function public.delete_my_robotsim_account()
returns void language plpgsql security definer set search_path = ''
as $$
declare caller uuid := auth.uid();
begin
  if caller is null or not exists (
    select 1 from auth.sessions s
    where s.user_id = caller and s.id = (auth.jwt()->>'session_id')::uuid
      and s.created_at > now() - interval '10 minutes'
  ) then
    raise exception 'Please sign in again';
  end if;
  delete from auth.users where id = caller;
end;
$$;
revoke all on function public.delete_my_robotsim_account() from public, anon;
grant execute on function public.delete_my_robotsim_account() to authenticated;

create or replace function public.robotsim_self_service_enabled()
returns boolean language sql stable security invoker set search_path = ''
as $$ select auth.uid() is not null $$;
revoke all on function public.robotsim_self_service_enabled() from public, anon;
grant execute on function public.robotsim_self_service_enabled() to authenticated;
