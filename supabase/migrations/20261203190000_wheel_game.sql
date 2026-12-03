alter table public.groups drop constraint groups_game_check;
alter table public.groups add constraint groups_game_check check (game in ('secret', 'colors', 'wheel'));
alter table public.groups add column live_channel uuid not null default gen_random_uuid();

create table public.wheel_options (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  label text check (label is null or char_length(label) between 1 and 40),
  game text check (game is null or game in ('secret', 'colors')),
  position integer not null,
  check ((label is null) <> (game is null))
);

create index wheel_options_group_id_idx on public.wheel_options (group_id);
create unique index wheel_options_group_game_key on public.wheel_options (group_id, game) where game is not null;
create unique index wheel_options_group_label_key on public.wheel_options (group_id, lower(label)) where label is not null;

alter table public.wheel_options enable row level security;
revoke all on public.wheel_options from anon, authenticated;

create table public.wheel_spins (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  label text,
  game text check (game is null or game in ('secret', 'colors')),
  option_index integer not null,
  option_count integer not null,
  landing numeric not null check (landing > 0 and landing < 1),
  created_at timestamptz not null default now()
);

create index wheel_spins_group_created_idx on public.wheel_spins (group_id, created_at desc);

alter table public.wheel_spins enable row level security;
revoke all on public.wheel_spins from anon, authenticated;

create function private.block_wheel_draw()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.game = 'wheel' and new.status = 'drawn' then
    raise exception 'A roleta não tem sorteio de pessoas. Gire a roleta para escolher o jogo';
  end if;
  return new;
end;
$$;

create trigger groups_block_wheel_draw
before insert or update of status, game on public.groups
for each row execute function private.block_wheel_draw();

create function private.replace_wheel_options(p_group_id uuid, p_options jsonb)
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
    insert into public.wheel_options (group_id, label, game, position)
    values (
      p_group_id,
      nullif(trim(item ->> 'label'), ''),
      nullif(item ->> 'game', ''),
      idx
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

create function private.wheel_json(p_group_id uuid)
returns json
language sql
stable
set search_path = ''
as $$
  select json_build_object(
    'options', coalesce((
      select json_agg(json_build_object('id', o.id, 'label', o.label, 'game', o.game) order by o.position)
      from public.wheel_options o
      where o.group_id = p_group_id
    ), '[]'::json),
    'spin', (
      select json_build_object(
        'id', s.id,
        'label', s.label,
        'game', s.game,
        'option_index', s.option_index,
        'option_count', s.option_count,
        'landing', s.landing,
        'created_at', s.created_at
      )
      from public.wheel_spins s
      where s.group_id = p_group_id
      order by s.created_at desc
      limit 1
    )
  );
$$;

revoke all on function
  private.block_wheel_draw(),
  private.replace_wheel_options(uuid, jsonb),
  private.wheel_json(uuid)
from public, anon, authenticated;

create function public.save_wheel_options(p_admin_token uuid, p_options jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  g := private.group_by_admin(p_admin_token);
  if g.game <> 'wheel' then
    raise exception 'Este grupo não é de roleta';
  end if;
  perform private.replace_wheel_options(g.id, p_options);
end;
$$;

create function public.spin_wheel(p_admin_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  total integer;
  picked public.wheel_options;
  s public.wheel_spins;
begin
  g := private.group_by_admin(p_admin_token);
  if g.game <> 'wheel' then
    raise exception 'Este grupo não é de roleta';
  end if;
  perform private.throttle('spin_wheel', 60, interval '10 minutes');

  select count(*) into total from public.wheel_options where group_id = g.id;
  if total < 2 then
    raise exception 'A roleta precisa de pelo menos 2 opções';
  end if;

  select * into picked
  from public.wheel_options
  where group_id = g.id
  order by position
  offset floor(random() * total)::integer
  limit 1;

  insert into public.wheel_spins (group_id, label, game, option_index, option_count, landing)
  values (g.id, picked.label, picked.game, picked.position, total, 0.15 + random() * 0.7)
  returning * into s;

  return private.wheel_json(g.id);
end;
$$;

create function public.continue_with_game(p_admin_token uuid, p_colors jsonb default null)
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
  select game into chosen from public.wheel_spins where group_id = g.id order by created_at desc limit 1;
  if chosen is null then
    raise exception 'A roleta não caiu em um jogo do app';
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

create or replace function public.get_participant_view(p_token uuid)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me public.participants;
  g public.groups;
  revealed_color boolean;
begin
  me := private.participant_by_token(p_token);
  select * into g from public.groups where id = me.group_id;
  revealed_color := g.game = 'colors' and me.revealed_at is not null and me.color_id is not null;
  return json_build_object(
    'group', json_build_object(
      'name', g.name,
      'event_date', g.event_date,
      'budget_cents', g.budget_cents,
      'notes', g.notes,
      'invite_code', g.invite_code,
      'status', g.status,
      'game', g.game,
      'live_channel', g.live_channel,
      'organizer_name', (select name from public.participants where group_id = g.id and is_organizer limit 1)
    ),
    'me', json_build_object(
      'id', me.id,
      'name', me.name,
      'wishlist', me.wishlist,
      'is_organizer', me.is_organizer,
      'revealed', me.revealed_at is not null,
      'has_pin', me.pin_hash is not null
    ),
    'participants', coalesce((
      select json_agg(p.name order by p.created_at)
      from public.participants p
      where p.group_id = g.id
    ), '[]'::json),
    'color_reveal', case when revealed_color then json_build_object(
      'color', (select private.color_json(c) from public.group_colors c where c.id = me.color_id),
      'team', private.team_colors(g.id)
    ) end,
    'wheel', private.wheel_json(g.id)
  );
end;
$$;

create or replace function public.get_admin_view(p_admin_token uuid)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  select * into g from public.groups where admin_token = p_admin_token;
  if not found then
    raise exception 'Link de organizador inválido';
  end if;
  return json_build_object(
    'group', json_build_object(
      'id', g.id,
      'name', g.name,
      'event_date', g.event_date,
      'budget_cents', g.budget_cents,
      'notes', g.notes,
      'invite_code', g.invite_code,
      'status', g.status,
      'drawn_at', g.drawn_at,
      'game', g.game,
      'live_channel', g.live_channel
    ),
    'participants', coalesce((
      select json_agg(json_build_object(
        'id', p.id,
        'name', p.name,
        'is_organizer', p.is_organizer,
        'has_wishlist', p.wishlist is not null,
        'has_pin', p.pin_hash is not null,
        'revealed', p.revealed_at is not null,
        'claimed', p.claimed_at is not null,
        'access_token', case when p.is_organizer then p.access_token end,
        'claim_token', case when p.claimed_at is null then p.claim_token end,
        'color_id', p.color_id
      ) order by p.created_at)
      from public.participants p
      where p.group_id = g.id
    ), '[]'::json),
    'exclusions', coalesce((
      select json_agg(json_build_object('a', e.participant_a, 'b', e.participant_b))
      from public.exclusions e
      where e.group_id = g.id
    ), '[]'::json),
    'colors', coalesce((
      select json_agg(private.color_json(c) order by c.position)
      from public.group_colors c
      where c.group_id = g.id
    ), '[]'::json),
    'wheel', private.wheel_json(g.id)
  );
end;
$$;

revoke all on function
  public.save_wheel_options(uuid, jsonb),
  public.spin_wheel(uuid),
  public.continue_with_game(uuid, jsonb)
from public, anon, authenticated;

grant execute on function
  public.save_wheel_options(uuid, jsonb),
  public.spin_wheel(uuid),
  public.continue_with_game(uuid, jsonb)
to anon;
