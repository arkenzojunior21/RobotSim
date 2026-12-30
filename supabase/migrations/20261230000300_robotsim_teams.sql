create table public.robotsim_team_reports (
  match_id uuid not null,
  slot smallint not null check(slot between 0 and 3),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  alias text not null check(char_length(btrim(alias)) between 1 and 28),
  blue smallint not null check(blue between 0 and 999),
  purple smallint not null check(purple between 0 and 999),
  primary key(match_id,slot),
  unique(owner_id,match_id)
);
alter table public.robotsim_team_reports enable row level security;
revoke all on public.robotsim_team_reports from public, anon, authenticated;
grant select, insert, delete on public.robotsim_team_reports to authenticated;
create policy "Own team reports" on public.robotsim_team_reports for all to authenticated
  using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);

create function public.robotsim_team_standings()
returns table(pilot text, played bigint, wins bigint, draws bigint)
language sql stable security definer set search_path=''
as $$
  select max(alias), count(*),
         count(*) filter(where (slot%2=0 and blue>purple) or (slot%2=1 and purple>blue)),
         count(*) filter(where blue=purple)
  from public.robotsim_team_reports
  where auth.uid() is not null and match_id in (
    select match_id from public.robotsim_team_reports group by match_id,blue,purple having count(*)=4
  )
  group by owner_id order by 3 desc,4 desc,2 asc,1 limit 50
$$;
revoke all on function public.robotsim_team_standings() from public,anon,authenticated;
grant execute on function public.robotsim_team_standings() to authenticated;
