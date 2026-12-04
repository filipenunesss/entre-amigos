create or replace function public.admin_list_groups(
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
        ) as participant_names,
        (select count(*) from public.participants p where p.group_id = g.id and p.added_by_organizer and not p.is_organizer) as added_by_organizer,
        (select count(*) from public.exclusions e where e.group_id = g.id) as exclusions,
        (select count(distinct p.color_id) from public.participants p where p.group_id = g.id and p.color_id is not null) as colors_drawn,
        (select count(*) from public.wheel_options o where o.group_id = g.id and o.rarity = 'hard') as wheel_hard,
        (select count(*) from public.wheel_options o where o.group_id = g.id and o.rarity = 'legendary') as wheel_legendary,
        (select count(*) from public.wheel_options o where o.group_id = g.id and o.game is not null) as wheel_app_games,
        (select w.created_at from public.wheel_spins w where w.group_id = g.id order by w.created_at desc limit 1) as last_spin_at,
        (select coalesce(w.game, 'custom') from public.wheel_spins w where w.group_id = g.id order by w.created_at desc limit 1) as last_spin_game,
        (select w.rarity from public.wheel_spins w where w.group_id = g.id order by w.created_at desc limit 1) as last_spin_rarity,
        (select max(p.revealed_at) from public.participants p where p.group_id = g.id) as last_reveal_at,
        greatest(
          g.created_at,
          g.drawn_at,
          (select max(greatest(p.created_at, coalesce(p.revealed_at, p.created_at))) from public.participants p where p.group_id = g.id),
          (select max(w.created_at) from public.wheel_spins w where w.group_id = g.id)
        ) as last_activity_at,
        nullif(trim(g.notes), '') is not null as has_notes
      from public.groups g
      where not g.is_test
        and (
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
          'participant_names', f.participant_names,
          'added_by_organizer', f.added_by_organizer,
          'exclusions', f.exclusions,
          'colors_drawn', f.colors_drawn,
          'wheel_hard', f.wheel_hard,
          'wheel_legendary', f.wheel_legendary,
          'wheel_app_games', f.wheel_app_games,
          'last_spin_at', f.last_spin_at,
          'last_spin_game', f.last_spin_game,
          'last_spin_rarity', f.last_spin_rarity,
          'last_reveal_at', f.last_reveal_at,
          'last_activity_at', f.last_activity_at,
          'has_notes', f.has_notes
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
