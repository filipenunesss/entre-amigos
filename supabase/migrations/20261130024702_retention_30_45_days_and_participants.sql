create or replace function private.cleanup_expired()
returns json
language plpgsql
set search_path = ''
as $$
declare
  removed_groups integer;
  removed_limits integer;
begin
  delete from public.groups
  where (status = 'drawn' and coalesce(event_date, drawn_at::date) < current_date - 45)
     or (status = 'open' and greatest(created_at::date, coalesce(event_date, created_at::date)) < current_date - 30);
  get diagnostics removed_groups = row_count;

  delete from private.rate_limits where window_start < now() - interval '1 day';
  get diagnostics removed_limits = row_count;

  return json_build_object('groups', removed_groups, 'rate_limits', removed_limits);
end;
$$;

revoke all on function private.cleanup_expired() from public, anon, authenticated;

create or replace function private.group_expires_on(g public.groups)
returns date
language sql
immutable
set search_path = ''
as $$
  select case
    when g.status = 'drawn' then coalesce(g.event_date, g.drawn_at::date) + 46
    else greatest(g.created_at::date, coalesce(g.event_date, g.created_at::date)) + 31
  end
$$;

revoke all on function private.group_expires_on(public.groups) from public, anon, authenticated;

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
        (select count(*) from public.participants p where p.group_id = g.id and p.pin_hash is not null) as pins,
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
          'pins', f.pins,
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
