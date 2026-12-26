-- Multiplayer backend. Run once in the SQL editor of a new Supabase project.
-- Visitors can only call the three plaza_* functions; the tables stay private.

create schema if not exists plaza;
revoke all on schema plaza from public, anon, authenticated;

create table plaza.live (
  sid uuid primary key,
  room int not null,
  seen timestamptz not null default now(),
  stamped timestamptz
);
create index live_room on plaza.live (room);
alter table plaza.live enable row level security;

create table plaza.postcards (
  no bigint generated always as identity primary key,
  made timestamptz not null default now()
);
alter table plaza.postcards enable row level security;

-- Called on arrival and every 45 s. Keeps you in your plaza, or finds one:
-- the plaza a friend's link asked for, else the busiest one with space.
-- 16 people per plaza. 190 in total leaves room within the 200 realtime
-- connections of the free plan; raise it if your plan allows more.
create function public.plaza_checkin(p_sid uuid, p_want int default null)
returns json language plpgsql security definer set search_path = '' as $$
declare cap constant int := 16; r int; n int;
begin
  if p_sid is null then raise exception 'missing id'; end if;
  perform pg_advisory_xact_lock(76202612);
  delete from plaza.live where seen < now() - interval '110 seconds';
  select room into r from plaza.live where sid = p_sid;
  if r is null then
    select count(*) into n from plaza.live;
    if n >= 190 then return json_build_object('room', null, 'online', n, 'full', true); end if;
    if p_want between 1 and 999 and (select count(*) from plaza.live where room = p_want) < cap then
      r := p_want;
    else
      select room into r from plaza.live group by room having count(*) < cap order by count(*) desc, room limit 1;
      if r is null then
        select min(g) into r from generate_series(1, 999) g where not exists (select 1 from plaza.live l where l.room = g);
      end if;
    end if;
    insert into plaza.live (sid, room) values (p_sid, r);
  else
    update plaza.live set seen = now() where sid = p_sid;
  end if;
  return json_build_object('room', r, 'online', (select count(*) from plaza.live), 'full', false);
end $$;

create function public.plaza_leave(p_sid uuid)
returns void language sql security definer set search_path = '' as $$
  delete from plaza.live where sid = p_sid;
$$;

-- The running number printed on postcards. Only for people who are here, at most one every 2 s.
create function public.plaza_stamp(p_sid uuid)
returns bigint language plpgsql security definer set search_path = '' as $$
declare k bigint;
begin
  update plaza.live set stamped = now(), seen = now()
    where sid = p_sid and (stamped is null or stamped < now() - interval '2 seconds');
  if not found then return null; end if;
  insert into plaza.postcards default values returning no into k;
  return k;
end $$;

revoke all on function public.plaza_checkin(uuid, int), public.plaza_leave(uuid), public.plaza_stamp(uuid) from public, authenticated;
grant execute on function public.plaza_checkin(uuid, int), public.plaza_leave(uuid), public.plaza_stamp(uuid) to anon;
