create table private.daily_stats (
  day date primary key,
  groups_created integer not null default 0,
  participants_joined integer not null default 0,
  draws integer not null default 0,
  reveals integer not null default 0
);

create table private.admins (
  email text primary key check (email = lower(trim(email)))
);

revoke all on private.daily_stats, private.admins from public, anon, authenticated;

create function private.today_br()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

create function private.track_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := private.today_br();
begin
  if tg_table_name = 'groups' and tg_op = 'INSERT' then
    insert into private.daily_stats as s (day, groups_created) values (today, 1)
    on conflict (day) do update set groups_created = s.groups_created + 1;
  elsif tg_table_name = 'groups' and old.status <> 'drawn' and new.status = 'drawn' then
    insert into private.daily_stats as s (day, draws) values (today, 1)
    on conflict (day) do update set draws = s.draws + 1;
  elsif tg_table_name = 'participants' and tg_op = 'INSERT' then
    insert into private.daily_stats as s (day, participants_joined) values (today, 1)
    on conflict (day) do update set participants_joined = s.participants_joined + 1;
  elsif tg_table_name = 'participants' and old.revealed_at is null and new.revealed_at is not null then
    insert into private.daily_stats as s (day, reveals) values (today, 1)
    on conflict (day) do update set reveals = s.reveals + 1;
  end if;
  return null;
end;
$$;

revoke all on function private.today_br(), private.track_stats() from public, anon, authenticated;

create trigger groups_track_stats
after insert or update of status on public.groups
for each row execute function private.track_stats();

create trigger participants_track_stats
after insert or update of revealed_at on public.participants
for each row execute function private.track_stats();

insert into private.daily_stats (day, groups_created)
select (created_at at time zone 'America/Sao_Paulo')::date, count(*) from public.groups group by 1
on conflict (day) do update set groups_created = excluded.groups_created;

insert into private.daily_stats (day, participants_joined)
select (created_at at time zone 'America/Sao_Paulo')::date, count(*) from public.participants group by 1
on conflict (day) do update set participants_joined = excluded.participants_joined;

insert into private.daily_stats (day, draws)
select (drawn_at at time zone 'America/Sao_Paulo')::date, count(*) from public.groups where drawn_at is not null group by 1
on conflict (day) do update set draws = excluded.draws;

insert into private.daily_stats (day, reveals)
select (revealed_at at time zone 'America/Sao_Paulo')::date, count(*) from public.participants where revealed_at is not null group by 1
on conflict (day) do update set reveals = excluded.reveals;

create function public.get_admin_stats(p_days integer default 30)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  days integer := least(greatest(coalesce(p_days, 30), 7), 365);
  today date := private.today_br();
begin
  if not exists (
    select 1
    from auth.users u
    join private.admins a on a.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  ) then
    raise exception 'Acesso restrito';
  end if;

  return json_build_object(
    'totals', (
      select json_build_object(
        'groups_created', coalesce(sum(groups_created), 0),
        'participants_joined', coalesce(sum(participants_joined), 0),
        'draws', coalesce(sum(draws), 0),
        'reveals', coalesce(sum(reveals), 0),
        'since', min(day)
      )
      from private.daily_stats
    ),
    'active', (
      select json_build_object(
        'groups', count(*),
        'open', count(*) filter (where g.status = 'open'),
        'drawn', count(*) filter (where g.status = 'drawn'),
        'participants', coalesce(sum(c.total), 0),
        'avg_group_size', coalesce(round(avg(c.total), 1), 0)
      )
      from public.groups g
      left join lateral (select count(*) as total from public.participants p where p.group_id = g.id) c on true
    ),
    'days', (
      select json_agg(json_build_object(
        'day', d.day,
        'groups_created', coalesce(s.groups_created, 0),
        'participants_joined', coalesce(s.participants_joined, 0),
        'draws', coalesce(s.draws, 0),
        'reveals', coalesce(s.reveals, 0)
      ) order by d.day)
      from (select (today - offs)::date as day from generate_series(0, days - 1) as offs) d
      left join private.daily_stats s on s.day = d.day
    )
  );
end;
$$;

revoke all on function public.get_admin_stats(integer) from public, anon, authenticated;
grant execute on function public.get_admin_stats(integer) to authenticated;
