create table private.game_stats (
  day date not null,
  game text not null check (game in ('secret', 'colors', 'wheel')),
  groups_created integer not null default 0,
  participants_joined integer not null default 0,
  draws integer not null default 0,
  reveals integer not null default 0,
  spins integer not null default 0,
  hard_hits integer not null default 0,
  legendary_hits integer not null default 0,
  from_wheel integer not null default 0,
  primary key (day, game)
);

alter table private.game_stats enable row level security;
revoke all on private.game_stats from public, anon, authenticated;

create function private.bump_game_stat(p_game text, p_column text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_column not in ('groups_created', 'participants_joined', 'draws', 'reveals', 'spins', 'hard_hits', 'legendary_hits', 'from_wheel') then
    raise exception 'invalid stat';
  end if;
  execute format(
    'insert into private.game_stats as s (day, game, %1$I) values ($1, $2, 1)
     on conflict (day, game) do update set %1$I = s.%1$I + 1',
    p_column
  ) using private.today_br(), p_game;
end;
$$;

revoke all on function private.bump_game_stat(text, text) from public, anon, authenticated;

create or replace function private.track_group_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := private.today_br();
begin
  if new.name like 'Teste E2E %' then
    return null;
  end if;
  if tg_op = 'INSERT' then
    insert into private.daily_stats as s (day, groups_created) values (today, 1)
    on conflict (day) do update set groups_created = s.groups_created + 1;
    perform private.bump_game_stat(new.game, 'groups_created');
    return null;
  end if;
  if old.status <> 'drawn' and new.status = 'drawn' then
    insert into private.daily_stats as s (day, draws) values (today, 1)
    on conflict (day) do update set draws = s.draws + 1;
    perform private.bump_game_stat(new.game, 'draws');
  end if;
  if old.game = 'wheel' and new.game <> 'wheel' then
    perform private.bump_game_stat(new.game, 'from_wheel');
  end if;
  return null;
end;
$$;

drop trigger groups_track_stats on public.groups;
create trigger groups_track_stats
after insert or update of status, game on public.groups
for each row execute function private.track_group_stats();

create or replace function private.track_participant_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := private.today_br();
  g public.groups;
begin
  select * into g from public.groups where id = new.group_id;
  if not found or g.name like 'Teste E2E %' then
    return null;
  end if;
  if tg_op = 'INSERT' then
    insert into private.daily_stats as s (day, participants_joined) values (today, 1)
    on conflict (day) do update set participants_joined = s.participants_joined + 1;
    perform private.bump_game_stat(g.game, 'participants_joined');
  elsif old.revealed_at is null and new.revealed_at is not null then
    insert into private.daily_stats as s (day, reveals) values (today, 1)
    on conflict (day) do update set reveals = s.reveals + 1;
    perform private.bump_game_stat(g.game, 'reveals');
  end if;
  return null;
end;
$$;

create function private.track_spin_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_test_group(new.group_id) then
    return null;
  end if;
  perform private.bump_game_stat('wheel', 'spins');
  if new.rarity = 'hard' then
    perform private.bump_game_stat('wheel', 'hard_hits');
  elsif new.rarity = 'legendary' then
    perform private.bump_game_stat('wheel', 'legendary_hits');
  end if;
  return null;
end;
$$;

revoke all on function private.track_spin_stats() from public, anon, authenticated;

create trigger wheel_spins_track_stats
after insert on public.wheel_spins
for each row execute function private.track_spin_stats();

insert into private.game_stats (day, game, groups_created)
select (created_at at time zone 'America/Sao_Paulo')::date, case when game = 'wheel' or not exists (select 1 from public.wheel_options o where o.group_id = g.id) then game else 'wheel' end, count(*)
from public.groups g
where name not like 'Teste E2E %'
group by 1, 2
on conflict (day, game) do update set groups_created = excluded.groups_created;

insert into private.game_stats as s (day, game, participants_joined)
select (p.created_at at time zone 'America/Sao_Paulo')::date, g.game, count(*)
from public.participants p
join public.groups g on g.id = p.group_id
where g.name not like 'Teste E2E %'
group by 1, 2
on conflict (day, game) do update set participants_joined = excluded.participants_joined;

insert into private.game_stats as s (day, game, draws)
select (g.drawn_at at time zone 'America/Sao_Paulo')::date, g.game, count(*)
from public.groups g
where g.drawn_at is not null and g.name not like 'Teste E2E %'
group by 1, 2
on conflict (day, game) do update set draws = excluded.draws;

insert into private.game_stats as s (day, game, reveals)
select (p.revealed_at at time zone 'America/Sao_Paulo')::date, g.game, count(*)
from public.participants p
join public.groups g on g.id = p.group_id
where p.revealed_at is not null and g.name not like 'Teste E2E %'
group by 1, 2
on conflict (day, game) do update set reveals = excluded.reveals;

insert into private.game_stats as s (day, game, spins, hard_hits, legendary_hits)
select (w.created_at at time zone 'America/Sao_Paulo')::date, 'wheel', count(*), count(*) filter (where w.rarity = 'hard'), count(*) filter (where w.rarity = 'legendary')
from public.wheel_spins w
join public.groups g on g.id = w.group_id
where g.name not like 'Teste E2E %'
group by 1
on conflict (day, game) do update set spins = excluded.spins, hard_hits = excluded.hard_hits, legendary_hits = excluded.legendary_hits;

create or replace function public.get_admin_stats(p_days integer default 30)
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
  perform private.require_admin();

  return json_build_object(
    'totals', (
      select json_build_object(
        'groups_created', coalesce(sum(groups_created), 0),
        'participants_joined', coalesce(sum(participants_joined), 0),
        'draws', coalesce(sum(draws), 0),
        'reveals', coalesce(sum(reveals), 0),
        'recoveries', coalesce(sum(recoveries), 0),
        'link_resets', coalesce(sum(link_resets), 0),
        'since', min(day)
      )
      from private.daily_stats
    ),
    'previous', (
      select json_build_object(
        'groups_created', coalesce(sum(groups_created), 0),
        'participants_joined', coalesce(sum(participants_joined), 0),
        'draws', coalesce(sum(draws), 0),
        'reveals', coalesce(sum(reveals), 0),
        'recoveries', coalesce(sum(recoveries), 0),
        'link_resets', coalesce(sum(link_resets), 0)
      )
      from private.daily_stats
      where day between today - (days * 2) + 1 and today - days
    ),
    'active', (
      select json_build_object(
        'groups', count(*),
        'open', count(*) filter (where g.status = 'open'),
        'drawn', count(*) filter (where g.status = 'drawn'),
        'participants', coalesce(sum(c.total), 0),
        'wishlists', coalesce(sum(c.wishlists) filter (where g.game = 'secret'), 0),
        'secret_participants', coalesce(sum(c.total) filter (where g.game = 'secret'), 0),
        'revealed', coalesce(sum(c.revealed), 0),
        'with_pin', coalesce(sum(c.pins), 0),
        'drawn_participants', coalesce(sum(c.total) filter (where g.status = 'drawn'), 0),
        'avg_group_size', coalesce(round(avg(c.total), 1), 0),
        'avg_budget_cents', coalesce(round(avg(g.budget_cents) filter (where g.budget_cents is not null)), 0),
        'with_date', count(*) filter (where g.event_date is not null),
        'expiring', count(*) filter (where private.group_expires_on(g) <= today + 14)
      )
      from public.groups g
      left join lateral (
        select
          count(*) as total,
          count(*) filter (where nullif(trim(p.wishlist), '') is not null) as wishlists,
          count(*) filter (where p.revealed_at is not null) as revealed,
          count(*) filter (where p.pin_hash is not null) as pins
        from public.participants p
        where p.group_id = g.id
      ) c on true
    ),
    'games', (
      select json_agg(json_build_object(
        'game', k.game,
        'period', json_build_object(
          'groups_created', coalesce(per.groups_created, 0),
          'participants_joined', coalesce(per.participants_joined, 0),
          'draws', coalesce(per.draws, 0),
          'reveals', coalesce(per.reveals, 0),
          'spins', coalesce(per.spins, 0),
          'hard_hits', coalesce(per.hard_hits, 0),
          'legendary_hits', coalesce(per.legendary_hits, 0),
          'from_wheel', coalesce(per.from_wheel, 0)
        ),
        'previous', json_build_object(
          'groups_created', coalesce(prev.groups_created, 0),
          'participants_joined', coalesce(prev.participants_joined, 0),
          'draws', coalesce(prev.draws, 0),
          'reveals', coalesce(prev.reveals, 0),
          'spins', coalesce(prev.spins, 0)
        ),
        'total', json_build_object(
          'groups_created', coalesce(tot.groups_created, 0),
          'participants_joined', coalesce(tot.participants_joined, 0),
          'draws', coalesce(tot.draws, 0),
          'reveals', coalesce(tot.reveals, 0),
          'spins', coalesce(tot.spins, 0),
          'hard_hits', coalesce(tot.hard_hits, 0),
          'legendary_hits', coalesce(tot.legendary_hits, 0),
          'from_wheel', coalesce(tot.from_wheel, 0)
        ),
        'active', json_build_object(
          'groups', coalesce(act.groups, 0),
          'open', coalesce(act.open, 0),
          'drawn', coalesce(act.drawn, 0),
          'participants', coalesce(act.participants, 0),
          'drawn_participants', coalesce(act.drawn_participants, 0),
          'revealed', coalesce(act.revealed, 0),
          'avg_group_size', coalesce(act.avg_group_size, 0)
        )
      ) order by k.position)
      from (values ('secret', 1), ('colors', 2), ('wheel', 3)) as k(game, position)
      left join lateral (
        select sum(s.groups_created) as groups_created, sum(s.participants_joined) as participants_joined, sum(s.draws) as draws, sum(s.reveals) as reveals,
               sum(s.spins) as spins, sum(s.hard_hits) as hard_hits, sum(s.legendary_hits) as legendary_hits, sum(s.from_wheel) as from_wheel
        from private.game_stats s where s.game = k.game and s.day > today - days
      ) per on true
      left join lateral (
        select sum(s.groups_created) as groups_created, sum(s.participants_joined) as participants_joined, sum(s.draws) as draws, sum(s.reveals) as reveals, sum(s.spins) as spins
        from private.game_stats s where s.game = k.game and s.day between today - (days * 2) + 1 and today - days
      ) prev on true
      left join lateral (
        select sum(s.groups_created) as groups_created, sum(s.participants_joined) as participants_joined, sum(s.draws) as draws, sum(s.reveals) as reveals,
               sum(s.spins) as spins, sum(s.hard_hits) as hard_hits, sum(s.legendary_hits) as legendary_hits, sum(s.from_wheel) as from_wheel
        from private.game_stats s where s.game = k.game
      ) tot on true
      left join lateral (
        select
          count(*) as groups,
          count(*) filter (where g.status = 'open') as open,
          count(*) filter (where g.status = 'drawn') as drawn,
          coalesce(sum(c.total), 0) as participants,
          coalesce(sum(c.total) filter (where g.status = 'drawn'), 0) as drawn_participants,
          coalesce(sum(c.revealed), 0) as revealed,
          round(avg(c.total), 1) as avg_group_size
        from public.groups g
        left join lateral (
          select count(*) as total, count(*) filter (where p.revealed_at is not null) as revealed
          from public.participants p where p.group_id = g.id
        ) c on true
        where g.game = k.game
      ) act on true
    ),
    'game_since', (select min(day) from private.game_stats),
    'wheel', (
      select json_build_object(
        'groups', count(*),
        'spun', count(*) filter (where exists (select 1 from public.wheel_spins w where w.group_id = g.id)),
        'avg_options', coalesce(round(avg(o.total), 1), 0),
        'with_rarity', count(*) filter (where o.rare > 0),
        'with_custom', count(*) filter (where o.custom > 0),
        'with_app_games', count(*) filter (where o.app_games > 0),
        'rarity_options', json_build_object(
          'normal', coalesce(sum(o.total - o.rare), 0),
          'hard', coalesce(sum(o.hard), 0),
          'legendary', coalesce(sum(o.legendary), 0)
        )
      )
      from public.groups g
      left join lateral (
        select
          count(*) as total,
          count(*) filter (where wo.rarity <> 'normal') as rare,
          count(*) filter (where wo.rarity = 'hard') as hard,
          count(*) filter (where wo.rarity = 'legendary') as legendary,
          count(*) filter (where wo.label is not null) as custom,
          count(*) filter (where wo.game is not null) as app_games
        from public.wheel_options wo where wo.group_id = g.id
      ) o on true
      where g.game = 'wheel'
    ),
    'upcoming', coalesce((
      select json_agg(item order by item.event_date, item.name)
      from (
        select
          g.id,
          g.name,
          g.event_date,
          g.status,
          g.game,
          (select count(*) from public.participants p where p.group_id = g.id) as participants,
          (select count(*) from public.participants p where p.group_id = g.id and p.revealed_at is not null) as revealed
        from public.groups g
        where g.event_date >= today
        order by g.event_date, g.name
        limit 5
      ) item
    ), '[]'::json),
    'cleanup', (
      select json_build_object(
        'last_run', max(d.start_time),
        'last_status', (array_agg(d.status order by d.start_time desc))[1]
      )
      from cron.job_run_details d
      join cron.job j on j.jobid = d.jobid
      where j.jobname = 'cleanup-expired-groups'
    ),
    'devices', coalesce((
      select json_agg(json_build_object('role', d.role, 'device', d.device, 'os', d.os, 'total', d.total))
      from (
        select role, device, os, sum(total)::integer as total
        from private.device_stats
        where day > today - days
        group by role, device, os
      ) d
    ), '[]'::json),
    'days', (
      select json_agg(json_build_object(
        'day', d.day,
        'groups_created', coalesce(s.groups_created, 0),
        'participants_joined', coalesce(s.participants_joined, 0),
        'draws', coalesce(s.draws, 0),
        'reveals', coalesce(s.reveals, 0),
        'recoveries', coalesce(s.recoveries, 0),
        'link_resets', coalesce(s.link_resets, 0),
        'spins', coalesce((select sum(gs.spins) from private.game_stats gs where gs.day = d.day), 0),
        'by_game', (
          select coalesce(json_object_agg(gs.game, json_build_object(
            'groups_created', gs.groups_created,
            'participants_joined', gs.participants_joined,
            'draws', gs.draws,
            'reveals', gs.reveals,
            'spins', gs.spins
          )), '{}'::json)
          from private.game_stats gs where gs.day = d.day
        )
      ) order by d.day)
      from (select (today - offs)::date as day from generate_series(0, days - 1) as offs) d
      left join private.daily_stats s on s.day = d.day
    )
  );
end;
$$;

drop function public.admin_list_groups(text, text, integer, integer, text);

create function public.admin_list_groups(
  p_search text default null,
  p_status text default null,
  p_limit integer default 20,
  p_offset integer default 0,
  p_sort text default 'recent',
  p_game text default null
)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  search text := nullif(trim(p_search), '');
  page_size integer := least(greatest(coalesce(p_limit, 20), 1), 100);
  today date := private.today_br();
begin
  perform private.require_admin();

  return (
    with filtered as (
      select
        g.*,
        private.group_expires_on(g) as expires_on,
        (select count(*) from public.participants p where p.group_id = g.id) as participants,
        (select count(*) from public.participants p where p.group_id = g.id and nullif(trim(p.wishlist), '') is not null) as wishlists,
        (select count(*) from public.participants p where p.group_id = g.id and p.revealed_at is not null) as revealed,
        (select count(*) from public.participants p where p.group_id = g.id and p.pin_hash is not null) as pins,
        (select count(*) from public.wheel_options o where o.group_id = g.id) as wheel_options,
        (select count(*) from public.wheel_spins w where w.group_id = g.id) as wheel_spins,
        (select count(*) from public.group_colors c where c.group_id = g.id) as colors,
        exists (select 1 from public.wheel_options o where o.group_id = g.id) and g.game <> 'wheel' as from_wheel,
        (select p.name from public.participants p where p.group_id = g.id and p.is_organizer order by p.created_at limit 1) as organizer,
        (
          select coalesce(json_agg(p.name order by p.is_organizer desc, p.created_at), '[]'::json)
          from public.participants p
          where p.group_id = g.id
        ) as participant_names
      from public.groups g
      where (
          search is null
          or g.name ilike '%' || search || '%'
          or g.invite_code = upper(search)
          or exists (
            select 1 from public.participants p
            where p.group_id = g.id and p.is_organizer and p.name ilike '%' || search || '%'
          )
        )
        and (
          p_status is null
          or (p_status in ('open', 'drawn') and g.status = p_status)
          or (p_status = 'expiring' and private.group_expires_on(g) <= today + 14)
        )
        and (p_game is null or g.game = p_game)
    )
    select json_build_object(
      'total', (select count(*) from filtered),
      'groups', coalesce((
        select json_agg(json_build_object(
          'id', f.id,
          'name', f.name,
          'invite_code', f.invite_code,
          'status', f.status,
          'game', f.game,
          'event_date', f.event_date,
          'budget_cents', f.budget_cents,
          'created_at', f.created_at,
          'drawn_at', f.drawn_at,
          'expires_on', f.expires_on,
          'participants', f.participants,
          'wishlists', f.wishlists,
          'revealed', f.revealed,
          'pins', f.pins,
          'wheel_options', f.wheel_options,
          'wheel_spins', f.wheel_spins,
          'colors', f.colors,
          'from_wheel', f.from_wheel,
          'organizer', f.organizer,
          'participant_names', f.participant_names
        ) order by f.position)
        from (
          select
            filtered.*,
            row_number() over (
              order by
                case when p_sort = 'exchange' then filtered.event_date end asc nulls last,
                case when p_sort = 'size' then filtered.participants end desc,
                case when p_sort = 'expiring' then filtered.expires_on end asc,
                filtered.created_at desc
            ) as position
          from filtered
          order by position
          limit page_size
          offset greatest(coalesce(p_offset, 0), 0)
        ) f
      ), '[]'::json)
    )
  );
end;
$$;

revoke all on function public.admin_list_groups(text, text, integer, integer, text, text) from public, anon, authenticated;
grant execute on function public.admin_list_groups(text, text, integer, integer, text, text) to authenticated;
