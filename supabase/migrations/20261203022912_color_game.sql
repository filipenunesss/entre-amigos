alter table public.groups
  add column game text not null default 'secret' check (game in ('secret', 'colors'));

create table public.group_colors (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  key text check (key ~ '^[a-z][a-z0-9-]{0,23}$'),
  name text check (char_length(name) between 1 and 30),
  hex text not null check (hex ~ '^#[0-9a-f]{6}$'),
  position smallint not null,
  check (key is not null or name is not null)
);

create unique index group_colors_group_hex_key on public.group_colors (group_id, hex);

alter table public.group_colors enable row level security;
revoke all on public.group_colors from anon, authenticated;

alter table public.participants
  add column color_id uuid references public.group_colors (id) on delete set null;

create unique index participants_color_id_key on public.participants (color_id);

create function private.replace_colors(p_group_id uuid, p_colors jsonb)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_colors is null or jsonb_typeof(p_colors) <> 'array' then
    raise exception 'Paleta inválida';
  end if;
  if jsonb_array_length(p_colors) > 30 then
    raise exception 'A paleta pode ter no máximo 30 cores';
  end if;
  delete from public.group_colors where group_id = p_group_id;
  insert into public.group_colors (group_id, key, name, hex, position)
  select p_group_id, nullif(c ->> 'key', ''), nullif(trim(c ->> 'name'), ''), lower(c ->> 'hex'), (ord - 1)::smallint
  from jsonb_array_elements(p_colors) with ordinality as t (c, ord);
exception
  when unique_violation then
    raise exception 'A paleta tem cores repetidas';
  when check_violation or not_null_violation then
    raise exception 'Paleta inválida';
end;
$$;

create function private.assign_colors(p_group public.groups, p_avoid_current boolean)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  pids uuid[];
  current_colors uuid[];
  picked uuid[];
  n integer;
  ok boolean := false;
begin
  select array_agg(id order by id), array_agg(color_id order by id)
  into pids, current_colors
  from public.participants where group_id = p_group.id;
  n := coalesce(array_length(pids, 1), 0);
  if n < 3 then
    raise exception 'São necessárias pelo menos 3 pessoas para o sorteio';
  end if;
  if (select count(*) from public.group_colors where group_id = p_group.id) < n then
    raise exception 'Faltam cores para sortear. A paleta precisa de uma cor para cada pessoa';
  end if;

  for attempt in 1..200 loop
    select array_agg(id) into picked
    from (select id from public.group_colors where group_id = p_group.id order by gen_random_uuid() limit n) as c;
    ok := not p_avoid_current or not exists (
      select 1 from generate_series(1, n) as i where picked[i] = current_colors[i]
    );
    exit when ok;
  end loop;

  update public.participants set color_id = null, revealed_at = null where group_id = p_group.id;
  update public.participants p
  set color_id = picked[i]
  from generate_series(1, n) as i
  where p.id = pids[i];

  return n;
end;
$$;

revoke all on function private.replace_colors(uuid, jsonb), private.assign_colors(public.groups, boolean)
from public, anon, authenticated;

create or replace function private.insert_participant(p_group public.groups, p_name text, p_is_organizer boolean, p_added_by_organizer boolean)
returns public.participants
language plpgsql
set search_path = ''
as $$
declare
  p public.participants;
  max_people integer := case when p_group.game = 'colors' then 30 else 100 end;
begin
  if (select count(*) from public.participants where group_id = p_group.id) >= max_people then
    if max_people = 30 then
      raise exception 'O grupo atingiu o limite de 30 participantes';
    end if;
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

drop function public.create_group(text, text, date, integer, text);

create function public.create_group(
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

  p := private.insert_participant(g, p_organizer_name, true, false);

  return json_build_object(
    'group_id', g.id,
    'admin_token', g.admin_token,
    'invite_code', g.invite_code,
    'participant_token', p.access_token
  );
end;
$$;

drop function public.update_group(uuid, text, date, integer, text);

create function public.update_group(
  p_admin_token uuid,
  p_name text,
  p_event_date date default null,
  p_budget_cents integer default null,
  p_notes text default null,
  p_game text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  g := private.group_by_admin(p_admin_token);
  if p_game is not null and p_game <> g.game then
    perform private.require_open(g);
    if p_game = 'colors' and (select count(*) from public.participants where group_id = g.id) > 30 then
      raise exception 'O amigo das cores aceita até 30 participantes';
    end if;
  end if;
  update public.groups
  set name = trim(p_name),
      event_date = p_event_date,
      budget_cents = p_budget_cents,
      notes = nullif(trim(p_notes), ''),
      game = coalesce(p_game, game)
  where id = g.id;
end;
$$;

create function public.save_colors(p_admin_token uuid, p_colors jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  g := private.group_by_admin(p_admin_token);
  perform private.require_open(g);
  if g.game <> 'colors' then
    raise exception 'Este grupo não é de amigo das cores';
  end if;
  perform private.replace_colors(g.id, p_colors);
end;
$$;

create or replace function public.draw(p_admin_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  ids uuid[];
  n integer;
  ok boolean := false;
begin
  g := private.group_by_admin(p_admin_token);
  perform private.require_open(g);

  if g.game = 'colors' then
    n := private.assign_colors(g, false);
    update public.groups set status = 'drawn', drawn_at = now() where id = g.id;
    return json_build_object('participant_count', n);
  end if;

  select array_agg(id) into ids from public.participants where group_id = g.id;
  n := coalesce(array_length(ids, 1), 0);
  if n < 3 then
    raise exception 'São necessárias pelo menos 3 pessoas para o sorteio';
  end if;

  for attempt in 1..2000 loop
    select array_agg(x order by gen_random_uuid()) into ids from unnest(ids) as x;
    ok := not exists (
      select 1
      from generate_series(1, n) as i
      join public.exclusions e
        on e.group_id = g.id
       and e.participant_a = least(ids[i], ids[i % n + 1])
       and e.participant_b = greatest(ids[i], ids[i % n + 1])
    );
    exit when ok;
  end loop;

  if not ok then
    raise exception 'Não foi possível sortear com as restrições atuais. Remova alguma restrição e tente de novo';
  end if;

  insert into public.assignments (giver_id, receiver_id, group_id)
  select ids[i], ids[i % n + 1], g.id from generate_series(1, n) as i;

  update public.groups set status = 'drawn', drawn_at = now() where id = g.id;

  return json_build_object('participant_count', n);
end;
$$;

create or replace function public.undo_draw(p_admin_token uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  g := private.group_by_admin(p_admin_token);

  if g.game = 'colors' then
    update public.participants set color_id = null, revealed_at = null where group_id = g.id;
    update public.groups set status = 'open', drawn_at = null where id = g.id;
    return;
  end if;

  if exists (
    select 1 from public.participants
    where group_id = g.id and revealed_at is not null
  ) then
    raise exception 'Alguém já viu quem tirou. Para manter o sorteio justo, ele não pode mais ser desfeito';
  end if;
  delete from public.assignments where group_id = g.id;
  update public.groups set status = 'open', drawn_at = null where id = g.id;
end;
$$;

create or replace function public.redraw(p_admin_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  ids uuid[];
  n integer;
  ok boolean := false;
begin
  g := private.group_by_admin(p_admin_token);
  if g.status <> 'drawn' then
    raise exception 'O sorteio ainda não foi feito';
  end if;

  if g.game = 'colors' then
    n := private.assign_colors(g, true);
    update public.groups set drawn_at = now() where id = g.id;
    return json_build_object('participant_count', n);
  end if;

  if exists (
    select 1 from public.participants
    where group_id = g.id and revealed_at is null
  ) then
    raise exception 'Todos precisam ver quem tiraram antes de sortear de novo';
  end if;

  select array_agg(id) into ids from public.participants where group_id = g.id;
  n := coalesce(array_length(ids, 1), 0);
  if n < 3 then
    raise exception 'São necessárias pelo menos 3 pessoas para o sorteio';
  end if;

  for strict_pass in 1..2 loop
    for attempt in 1..2000 loop
      select array_agg(x order by gen_random_uuid()) into ids from unnest(ids) as x;
      ok := not exists (
        select 1
        from generate_series(1, n) as i
        join public.exclusions e
          on e.group_id = g.id
         and e.participant_a = least(ids[i], ids[i % n + 1])
         and e.participant_b = greatest(ids[i], ids[i % n + 1])
      ) and (
        strict_pass = 2 or not exists (
          select 1
          from generate_series(1, n) as i
          join public.assignments a
            on a.group_id = g.id
           and a.giver_id = ids[i]
           and a.receiver_id = ids[i % n + 1]
        )
      );
      exit when ok;
    end loop;
    exit when ok;
  end loop;

  if not ok then
    raise exception 'Não foi possível sortear com as restrições atuais. Remova alguma restrição e tente de novo';
  end if;

  delete from public.assignments where group_id = g.id;
  insert into public.assignments (giver_id, receiver_id, group_id)
  select ids[i], ids[i % n + 1], g.id from generate_series(1, n) as i;

  update public.participants set revealed_at = null where group_id = g.id;
  update public.groups set drawn_at = now() where id = g.id;

  return json_build_object('participant_count', n);
end;
$$;

create function private.color_json(c public.group_colors)
returns json
language sql
stable
set search_path = ''
as $$
  select json_build_object('id', c.id, 'key', c.key, 'name', c.name, 'hex', c.hex)
$$;

revoke all on function private.color_json(public.group_colors) from public, anon, authenticated;

create function private.team_colors(p_group_id uuid)
returns json
language sql
stable
set search_path = ''
as $$
  select coalesce(json_agg(json_build_object(
    'name', p.name,
    'color', private.color_json(c)
  ) order by p.created_at), '[]'::json)
  from public.participants p
  join public.group_colors c on c.id = p.color_id
  where p.group_id = p_group_id
$$;

revoke all on function private.team_colors(uuid) from public, anon, authenticated;

create function public.reveal_color(p_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.participants;
  c public.group_colors;
begin
  me := private.participant_by_token(p_token);
  select * into c from public.group_colors where id = me.color_id;
  if not found then
    raise exception 'O sorteio ainda não foi feito';
  end if;
  update public.participants set revealed_at = coalesce(revealed_at, now()) where id = me.id;
  return json_build_object(
    'color', private.color_json(c),
    'team', private.team_colors(me.group_id)
  );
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
    ) end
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
      'game', g.game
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
    ), '[]'::json)
  );
end;
$$;

create or replace function public.get_group_preview(p_invite_code text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  perform private.throttle('get_group_preview', 200, interval '10 minutes');

  select * into g from public.groups where invite_code = upper(trim(p_invite_code));
  if not found then
    raise exception 'Convite não encontrado';
  end if;
  return json_build_object(
    'name', g.name,
    'event_date', g.event_date,
    'budget_cents', g.budget_cents,
    'status', g.status,
    'game', g.game,
    'organizer_name', (select name from public.participants where group_id = g.id and is_organizer limit 1),
    'participants', coalesce((
      select json_agg(p.name order by p.created_at)
      from public.participants p
      where p.group_id = g.id
    ), '[]'::json)
  );
end;
$$;

create or replace function public.get_invite_card(p_invite_code text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  perform private.throttle('get_invite_card', 600, interval '10 minutes');

  select * into g from public.groups where invite_code = upper(trim(p_invite_code));
  if not found then
    return null;
  end if;
  return json_build_object(
    'name', g.name,
    'event_date', g.event_date,
    'budget_cents', g.budget_cents,
    'status', g.status,
    'game', g.game,
    'organizer_name', (select name from public.participants where group_id = g.id and is_organizer limit 1),
    'participant_count', (select count(*) from public.participants where group_id = g.id)
  );
end;
$$;

revoke all on function
  public.create_group(text, text, date, integer, text, text, jsonb),
  public.update_group(uuid, text, date, integer, text, text),
  public.save_colors(uuid, jsonb),
  public.reveal_color(uuid)
from public, anon, authenticated;

grant execute on function
  public.create_group(text, text, date, integer, text, text, jsonb),
  public.update_group(uuid, text, date, integer, text, text),
  public.save_colors(uuid, jsonb),
  public.reveal_color(uuid)
to anon;
