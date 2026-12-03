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
  delete from public.wheel_spins where group_id = p_group_id;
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

create or replace function public.continue_with_game(p_admin_token uuid, p_colors jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  chosen text;
begin
  g := private.group_by_admin(p_admin_token);
  if g.game <> 'wheel' then
    raise exception 'Este grupo não é de roleta';
  end if;
  select s.game into chosen
  from public.wheel_spins s
  where s.group_id = g.id
    and exists (select 1 from public.wheel_options o where o.group_id = g.id and o.game = s.game)
  order by s.created_at desc
  limit 1;
  if chosen is null then
    raise exception 'A roleta não caiu em um jogo do entramigos';
  end if;
  if chosen = 'colors' and (select count(*) from public.participants where group_id = g.id) > 30 then
    raise exception 'O amigo das cores aceita até 30 participantes';
  end if;
  update public.groups set game = chosen where id = g.id;
  if chosen = 'colors' and p_colors is not null then
    perform private.replace_colors(g.id, p_colors);
  end if;
end;
$$;

create or replace function public.create_group(
  p_name text,
  p_organizer_name text,
  p_event_date date default null,
  p_budget_cents integer default null,
  p_notes text default null,
  p_game text default 'secret',
  p_colors jsonb default null
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  p public.participants;
  code text;
begin
  perform private.throttle('create_group', 30, interval '1 hour');

  loop
    code := private.generate_invite_code();
    exit when not exists (select 1 from public.groups where invite_code = code);
  end loop;

  insert into public.groups (name, event_date, budget_cents, notes, invite_code, game)
  values (trim(p_name), p_event_date, p_budget_cents, nullif(trim(p_notes), ''), code, coalesce(p_game, 'secret'))
  returning * into g;

  if g.game = 'colors' and p_colors is not null then
    perform private.replace_colors(g.id, p_colors);
  end if;

  if g.game = 'wheel' then
    perform private.replace_wheel_options(g.id, '[{"game":"secret"},{"game":"colors"}]'::jsonb);
  end if;

  p := private.insert_participant(g, p_organizer_name, true, false);

  return json_build_object(
    'group_id', g.id,
    'admin_token', g.admin_token,
    'invite_code', g.invite_code,
    'participant_token', p.access_token
  );
end;
$$;
