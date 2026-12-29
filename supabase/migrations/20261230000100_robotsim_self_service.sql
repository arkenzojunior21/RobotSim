-- No user ID parameter. Require a recent authenticated sign-in.
create or replace function public.delete_my_robotsim_account()
returns void language plpgsql security definer set search_path = ''
as $$
declare caller uuid := auth.uid();
begin
  if caller is null or not exists (
    select 1 from auth.users where id = caller and last_sign_in_at > now() - interval '10 minutes'
  ) then
    raise exception 'Please sign in again';
  end if;
  delete from auth.users where id = caller;
end;
$$;
revoke all on function public.delete_my_robotsim_account() from public, anon;
grant execute on function public.delete_my_robotsim_account() to authenticated;
