-- Private, explicit snapshot. Neither contact codes nor scores belong in an auth token.
create table public.robotsim_library (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=65536)
);
alter table public.robotsim_library enable row level security;
revoke all on public.robotsim_library from public, anon, authenticated;
grant select, insert, update, delete on public.robotsim_library to authenticated;
create policy "Own library" on public.robotsim_library for all to authenticated
  using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);

-- Only matching, independent reports on opposite sides contribute. This is
-- community confirmation, not a server simulation or anti-cheat guarantee.
create table public.robotsim_reports (
  match_id uuid not null,
  sport text not null check(sport in ('Sumo','Soccer')),
  side smallint not null check(side in (0,1)),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  alias text not null check(char_length(btrim(alias)) between 1 and 28),
  blue smallint not null check(blue between 0 and 999),
  purple smallint not null check(purple between 0 and 999),
  check(sport<>'Sumo' or (greatest(blue,purple)=2 and least(blue,purple)<2)),
  primary key(match_id,side),
  unique(owner_id,match_id)
);
alter table public.robotsim_reports enable row level security;
revoke all on public.robotsim_reports from public, anon, authenticated;
grant select, insert, delete on public.robotsim_reports to authenticated;
create policy "Own reports" on public.robotsim_reports for all to authenticated
  using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);

-- Expose only aggregate standings to signed-in participants, never IDs or raw reports.
create function public.robotsim_standings(game text)
returns table(pilot text, played bigint, wins bigint, draws bigint)
language sql stable security definer set search_path=''
as $$
  select max(a.alias),count(*),
         count(*) filter(where (a.side=0 and a.blue>a.purple) or (a.side=1 and a.purple>a.blue)),
         count(*) filter(where a.blue=a.purple)
  from public.robotsim_reports a
  join public.robotsim_reports b on a.match_id=b.match_id and a.side<>b.side
    and a.sport=b.sport and a.blue=b.blue and a.purple=b.purple and a.owner_id<>b.owner_id
  where auth.uid() is not null and a.sport=game
  group by a.owner_id order by 3 desc,4 desc,2 asc,1 limit 50
$$;
revoke all on function public.robotsim_standings(text) from public,anon,authenticated;
grant execute on function public.robotsim_standings(text) to authenticated;
