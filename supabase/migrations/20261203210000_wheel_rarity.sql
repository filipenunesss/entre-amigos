alter table public.wheel_options
  add column rarity text not null default 'normal' check (rarity in ('normal', 'hard', 'legendary'));

alter table public.wheel_spins
  add column rarity text not null default 'normal' check (rarity in ('normal', 'hard', 'legendary')),
  add column turn numeric check (turn is null or (turn >= 0 and turn < 1));

create function private.rarity_weight(p_rarity text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_rarity when 'hard' then 2 when 'legendary' then 1 else 6 end;
$$;

revoke all on function private.rarity_weight(text) from public, anon, authenticated;

create or replace function private.replace_wheel_options(p_group_id uuid, p_options jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  item jsonb;
  idx integer := 0;
begin
  if p_options is null or jsonb_typeof(p_options) <> 'array' then
    raise exception 'Opções inválidas';
  end if;
  if jsonb_array_length(p_options) > 12 then
    raise exception 'A roleta pode ter no máximo 12 opções';
  end if;
  delete from public.wheel_options where group_id = p_group_id;
  for item in select value from jsonb_array_elements(p_options) loop
    insert into public.wheel_options (group_id, label, game, position, rarity)
    values (
      p_group_id,
      nullif(trim(item ->> 'label'), ''),
      nullif(item ->> 'game', ''),
      idx,
      coalesce(nullif(item ->> 'rarity', ''), 'normal')
    );
    idx := idx + 1;
  end loop;
exception
  when unique_violation then
    raise exception 'A roleta tem opções repetidas';
  when check_violation then
    raise exception 'Opções inválidas';
end;
$$;

create or replace function private.wheel_json(p_group_id uuid)
returns json
language sql
stable
set search_path = ''
as $$
  select json_build_object(
    'options', coalesce((
      select json_agg(json_build_object('id', o.id, 'label', o.label, 'game', o.game, 'rarity', o.rarity) order by o.position)
      from public.wheel_options o
      where o.group_id = p_group_id
    ), '[]'::json),
    'spin', (
      select json_build_object(
        'id', s.id,
        'label', s.label,
        'game', s.game,
        'rarity', s.rarity,
        'option_index', s.option_index,
        'option_count', s.option_count,
        'landing', s.landing,
        'turn', s.turn,
        'created_at', s.created_at
      )
      from public.wheel_spins s
      where s.group_id = p_group_id
      order by s.created_at desc
      limit 1
    )
  );
$$;

create or replace function public.spin_wheel(p_admin_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  total integer;
  total_weight integer;
  roll numeric;
  picked record;
  landing numeric := 0.15 + random() * 0.7;
begin
  g := private.group_by_admin(p_admin_token);
  if g.game <> 'wheel' then
    raise exception 'Este grupo não é de roleta';
  end if;
  perform private.throttle('spin_wheel', 60, interval '10 minutes');

  select count(*), coalesce(sum(private.rarity_weight(rarity)), 0)
  into total, total_weight
  from public.wheel_options
  where group_id = g.id;
  if total < 2 then
    raise exception 'A roleta precisa de pelo menos 2 opções';
  end if;

  roll := random() * total_weight;

  select *
  into picked
  from (
    select o.*,
           private.rarity_weight(o.rarity) as weight,
           sum(private.rarity_weight(o.rarity)) over (order by o.position) as cumulative
    from public.wheel_options o
    where o.group_id = g.id
  ) ranked
  where ranked.cumulative > roll
  order by ranked.position
  limit 1;

  insert into public.wheel_spins (group_id, label, game, rarity, option_index, option_count, landing, turn)
  values (
    g.id,
    picked.label,
    picked.game,
    picked.rarity,
    picked.position,
    total,
    landing,
    (picked.cumulative - picked.weight + landing * picked.weight)::numeric / total_weight
  );

  return private.wheel_json(g.id);
end;
$$;
