create or replace function private.group_expires_on(g public.groups)
returns date
language sql
immutable
set search_path = ''
as $$
  select case
    when g.status = 'drawn' then coalesce(g.event_date, g.drawn_at::date) + 91
    when g.event_date is not null then g.event_date + 91
    else (g.created_at + interval '181 days')::date
  end
$$;

revoke all on function private.group_expires_on(public.groups) from public, anon, authenticated;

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
        'since', min(day)
      )
      from private.daily_stats
    ),
    'previous', (
      select json_build_object(
        'groups_created', coalesce(sum(groups_created), 0),
        'participants_joined', coalesce(sum(participants_joined), 0),
        'draws', coalesce(sum(draws), 0),
        'reveals', coalesce(sum(reveals), 0)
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
          count(*) filter (where p.revealed_at is not null) as revealed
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

drop function if exists public.admin_list_groups(text, text, integer, integer);

create function public.admin_list_groups(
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
        (select count(*) from public.participants p where p.group_id = g.id and p.revealed_at is not null) as revealed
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
          'revealed', f.revealed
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

create or replace function public.admin_run_cleanup()
returns json
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return private.cleanup_expired();
end;
$$;

revoke all on function
  public.admin_list_groups(text, text, integer, integer, text),
  public.admin_run_cleanup()
from public, anon, authenticated;

grant execute on function
  public.admin_list_groups(text, text, integer, integer, text),
  public.admin_run_cleanup()
to authenticated;
