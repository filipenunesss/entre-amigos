alter table public.groups drop constraint groups_game_check;
alter table public.groups add constraint groups_game_check check (game in ('secret', 'colors', 'wheel', 'onca'));
alter table private.game_stats drop constraint game_stats_game_check;
alter table private.game_stats add constraint game_stats_game_check check (game in ('secret', 'colors', 'wheel', 'onca'));
alter table private.deletion_stats drop constraint deletion_stats_game_check;
alter table private.deletion_stats add constraint deletion_stats_game_check check (game in ('secret', 'colors', 'wheel', 'onca'));
alter table private.feedback drop constraint feedback_game_check;
alter table private.feedback add constraint feedback_game_check check (game in ('secret', 'colors', 'wheel', 'onca'));

alter table public.participants add column queue_position smallint check (queue_position > 0);
create unique index participants_group_queue_key on public.participants (group_id, queue_position) where queue_position is not null;

create function private.assign_queue(p_group public.groups)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  n integer;
begin
  select count(*) into n from public.participants where group_id = p_group.id;
  if n < 3 then
    raise exception 'São necessárias pelo menos 3 pessoas para o sorteio';
  end if;
  update public.participants set queue_position = null, revealed_at = null where group_id = p_group.id;
  update public.participants p
  set queue_position = s.position
  from (
    select id, row_number() over (order by gen_random_uuid())::smallint as position
    from public.participants
    where group_id = p_group.id
  ) as s
  where p.id = s.id;
  return n;
end;
$$;

create function private.queue_json(p_group_id uuid)
returns json
language sql
stable
set search_path = ''
as $$
  select coalesce(json_agg(json_build_object('name', p.name, 'position', p.queue_position) order by p.queue_position), '[]'::json)
  from public.participants p
  where p.group_id = p_group_id and p.queue_position is not null;
$$;

revoke all on function private.assign_queue(public.groups), private.queue_json(uuid) from public, anon, authenticated;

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

  if g.game = 'onca' then
    n := private.assign_queue(g);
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

  if g.game = 'onca' then
    n := private.assign_queue(g);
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

  if g.game = 'onca' then
    update public.participants set queue_position = null, revealed_at = null where group_id = g.id;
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

create function public.reveal_position(p_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.participants;
begin
  me := private.participant_by_token(p_token);
  if me.queue_position is null then
    raise exception 'O sorteio ainda não foi feito';
  end if;
  update public.participants set revealed_at = coalesce(revealed_at, now()) where id = me.id;
  return json_build_object('position', me.queue_position, 'queue', private.queue_json(me.group_id));
end;
$$;

revoke all on function public.reveal_position(uuid) from public, authenticated;
grant execute on function public.reveal_position(uuid) to anon, service_role;

create or replace function public.get_participant_view(p_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.participants;
  g public.groups;
  revealed_color boolean;
  revealed_position boolean;
begin
  me := private.participant_by_token(p_token);
  select * into g from public.groups where id = me.group_id;
  revealed_color := g.game = 'colors' and me.revealed_at is not null and me.color_id is not null;
  revealed_position := g.game = 'onca' and me.revealed_at is not null and me.queue_position is not null;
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
    'queue_reveal', case when revealed_position then json_build_object(
      'position', me.queue_position,
      'queue', private.queue_json(g.id)
    ) end,
    'wheel', private.wheel_json(g.id)
  );
end;
$$;

create or replace function public.get_admin_view(p_admin_token uuid)
returns json
language plpgsql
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
        'color_id', p.color_id,
        'queue_position', p.queue_position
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

do $$
declare
  definition text := pg_get_functiondef('public.get_admin_stats(integer)'::regprocedure);
begin
  if position($q$('wheel', 3))$q$ in definition) = 0 then
    raise exception 'get_admin_stats mudou: revise a lista de jogos';
  end if;
  execute replace(definition, $q$('wheel', 3))$q$, $q$('wheel', 3), ('onca', 4))$q$);
end;
$$;
