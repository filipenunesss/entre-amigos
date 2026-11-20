alter table private.daily_stats
  add column if not exists recoveries integer not null default 0,
  add column if not exists link_resets integer not null default 0;

create or replace function public.reset_participant_link(p_admin_token uuid, p_participant_id uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  p public.participants;
begin
  g := private.group_by_admin(p_admin_token);

  select * into p from public.participants
  where id = p_participant_id and group_id = g.id and not is_organizer
  for update;
  if not found then
    raise exception 'Participante não encontrado';
  end if;

  update public.participants
  set claim_token = gen_random_uuid(), claimed_at = null, access_token = gen_random_uuid()
  where id = p.id
  returning * into p;

  insert into private.daily_stats as s (day, link_resets) values (private.today_br(), 1)
  on conflict (day) do update set link_resets = s.link_resets + 1;

  return json_build_object('claim_token', p.claim_token);
end;
$$;

create or replace function public.recover_participant(p_invite_code text, p_name text, p_pin text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.participants;
begin
  perform private.throttle('recover_participant', 20, interval '1 hour');

  select pa.* into p
  from public.participants pa
  join public.groups g on g.id = pa.group_id
  where g.invite_code = upper(trim(p_invite_code))
    and lower(pa.name) = lower(trim(p_name))
  for update of pa;

  if not found or p.pin_hash is null or p_pin is null then
    return json_build_object('error', 'invalid');
  end if;

  if p.pin_locked_until is not null and p.pin_locked_until > now() then
    return json_build_object('error', 'locked');
  end if;

  if extensions.crypt(p_pin, p.pin_hash) <> p.pin_hash then
    update public.participants
    set pin_failures = case when pin_failures + 1 >= 5 then 0 else pin_failures + 1 end,
        pin_locked_until = case when pin_failures + 1 >= 5 then now() + interval '1 hour' else pin_locked_until end
    where id = p.id;
    return json_build_object('error', 'invalid');
  end if;

  update public.participants
  set pin_failures = 0, pin_locked_until = null
  where id = p.id;

  insert into private.daily_stats as s (day, recoveries) values (private.today_br(), 1)
  on conflict (day) do update set recoveries = s.recoveries + 1;

  return json_build_object('participant_token', p.access_token, 'group_name', (select name from public.groups where id = p.group_id));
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

create or replace function public.admin_list_groups(
  p_search text default null,
  p_status text default null,
  p_limit integer default 20,
  p_offset integer default 0,
  p_sort text default 'recent'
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
        (select count(*) from public.participants p where p.group_id = g.id and p.pin_hash is not null) as pins
      from public.groups g
      where (search is null or g.name ilike '%' || search || '%' or g.invite_code = upper(search))
        and (
          p_status is null
          or (p_status in ('open', 'drawn') and g.status = p_status)
          or (p_status = 'expiring' and private.group_expires_on(g) <= today + 14)
        )
    )
    select json_build_object(
      'total', (select count(*) from filtered),
      'groups', coalesce((
        select json_agg(json_build_object(
          'id', f.id,
          'name', f.name,
          'invite_code', f.invite_code,
          'status', f.status,
          'event_date', f.event_date,
          'budget_cents', f.budget_cents,
          'created_at', f.created_at,
          'drawn_at', f.drawn_at,
          'expires_on', f.expires_on,
          'participants', f.participants,
          'wishlists', f.wishlists,
          'revealed', f.revealed,
          'pins', f.pins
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
