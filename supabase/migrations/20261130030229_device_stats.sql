create table private.device_stats (
  day date not null,
  role text not null check (role in ('organizer', 'participant')),
  device text not null check (device in ('mobile', 'tablet', 'desktop', 'unknown')),
  os text not null,
  total integer not null default 0,
  primary key (day, role, device, os)
);

revoke all on private.device_stats from public, anon, authenticated;

alter table public.participants add column device_tracked_at timestamptz;

create function private.parse_device(p_user_agent text)
returns table (device text, os text)
language sql
immutable
set search_path = ''
as $$
  select
    case
      when coalesce(p_user_agent, '') = '' then 'unknown'
      when p_user_agent ~* 'ipad|tablet|kindle|silk|playbook' or (p_user_agent ~* 'android' and p_user_agent !~* 'mobile') then 'tablet'
      when p_user_agent ~* 'mobi|iphone|ipod|android|windows phone' then 'mobile'
      when p_user_agent ~* 'windows|macintosh|mac os x|cros|linux|x11' then 'desktop'
      else 'unknown'
    end,
    case
      when p_user_agent ~* 'iphone|ipad|ipod' then 'iOS'
      when p_user_agent ~* 'android' then 'Android'
      when p_user_agent ~* 'windows' then 'Windows'
      when p_user_agent ~* 'macintosh|mac os x' then 'macOS'
      when p_user_agent ~* 'cros' then 'ChromeOS'
      when p_user_agent ~* 'linux|x11' then 'Linux'
      else 'Outro'
    end
$$;

create function private.track_device(p public.participants, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_agent text;
  info record;
begin
  if p.device_tracked_at is not null or private.is_test_group(p.group_id) then
    return;
  end if;

  begin
    user_agent := nullif(current_setting('request.headers', true), '')::json ->> 'user-agent';
  exception
    when others then user_agent := null;
  end;

  select * into info from private.parse_device(left(user_agent, 512));

  insert into private.device_stats as s (day, role, device, os, total)
  values (private.today_br(), p_role, info.device, info.os, 1)
  on conflict (day, role, device, os) do update set total = s.total + 1;

  update public.participants set device_tracked_at = now() where id = p.id;
exception
  when others then
    return;
end;
$$;

revoke all on function private.parse_device(text) from public, anon, authenticated;
revoke all on function private.track_device(public.participants, text) from public, anon, authenticated;

create or replace function private.insert_participant(p_group public.groups, p_name text, p_is_organizer boolean, p_added_by_organizer boolean)
returns public.participants
language plpgsql
set search_path = ''
as $$
declare
  p public.participants;
begin
  if (select count(*) from public.participants where group_id = p_group.id) >= 100 then
    raise exception 'O grupo atingiu o limite de 100 participantes';
  end if;
  insert into public.participants (group_id, name, is_organizer, added_by_organizer, claim_token, claimed_at)
  values (
    p_group.id,
    trim(p_name),
    p_is_organizer,
    p_added_by_organizer,
    case when p_added_by_organizer then gen_random_uuid() end,
    case when p_added_by_organizer then null else now() end
  )
  returning * into p;
  if not p_added_by_organizer then
    perform private.track_device(p, case when p_is_organizer then 'organizer' else 'participant' end);
  end if;
  return p;
exception
  when unique_violation then
    raise exception 'Já existe alguém com esse nome no grupo';
end;
$$;

create or replace function public.claim_participant(p_claim_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.participants;
begin
  perform private.throttle('claim_participant', 60, interval '10 minutes');

  select * into p from public.participants where claim_token = p_claim_token for update;
  if not found then
    raise exception 'Link de participante inválido';
  end if;
  if p.claimed_at is not null then
    raise exception 'Este link já foi usado. Se não foi você, peça para quem organiza gerar um novo';
  end if;

  update public.participants
  set access_token = gen_random_uuid(), claimed_at = now()
  where id = p.id
  returning * into p;

  perform private.track_device(p, 'participant');

  return json_build_object('participant_token', p.access_token);
end;
$$;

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
        'wishlists', coalesce(sum(c.wishlists), 0),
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
    'upcoming', coalesce((
      select json_agg(item order by item.event_date, item.name)
      from (
        select
          g.id,
          g.name,
          g.event_date,
          g.status,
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
        'link_resets', coalesce(s.link_resets, 0)
      ) order by d.day)
      from (select (today - offs)::date as day from generate_series(0, days - 1) as offs) d
      left join private.daily_stats s on s.day = d.day
    )
  );
end;
$$;
