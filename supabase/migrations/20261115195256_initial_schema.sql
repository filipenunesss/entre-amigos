create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  event_date date,
  budget_cents integer check (budget_cents is null or budget_cents >= 0),
  notes text check (notes is null or char_length(notes) <= 1000),
  invite_code text not null unique,
  admin_token uuid not null unique default gen_random_uuid(),
  status text not null default 'open' check (status in ('open', 'drawn')),
  drawn_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  wishlist text check (wishlist is null or char_length(wishlist) <= 2000),
  access_token uuid not null unique default gen_random_uuid(),
  is_organizer boolean not null default false,
  added_by_organizer boolean not null default false,
  revealed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index participants_group_name_key on public.participants (group_id, lower(name));

create table public.exclusions (
  group_id uuid not null references public.groups (id) on delete cascade,
  participant_a uuid not null references public.participants (id) on delete cascade,
  participant_b uuid not null references public.participants (id) on delete cascade,
  primary key (group_id, participant_a, participant_b),
  check (participant_a < participant_b)
);

create index exclusions_participant_a_idx on public.exclusions (participant_a);
create index exclusions_participant_b_idx on public.exclusions (participant_b);

create table public.assignments (
  giver_id uuid primary key references public.participants (id) on delete cascade,
  receiver_id uuid not null unique references public.participants (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade
);

create index assignments_group_id_idx on public.assignments (group_id);

alter table public.groups enable row level security;
alter table public.participants enable row level security;
alter table public.exclusions enable row level security;
alter table public.assignments enable row level security;

revoke all on public.groups, public.participants, public.exclusions, public.assignments from anon, authenticated;

create function private.generate_invite_code()
returns text
language plpgsql
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(8);
  code text := '';
begin
  for i in 0..7 loop
    code := code || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return code;
end;
$$;

create function private.group_by_admin(p_admin_token uuid)
returns public.groups
language plpgsql
set search_path = ''
as $$
declare
  g public.groups;
begin
  select * into g from public.groups where admin_token = p_admin_token for update;
  if not found then
    raise exception 'Link de organizador inválido';
  end if;
  return g;
end;
$$;

create function private.participant_by_token(p_token uuid)
returns public.participants
language plpgsql
set search_path = ''
as $$
declare
  p public.participants;
begin
  select * into p from public.participants where access_token = p_token;
  if not found then
    raise exception 'Link de participante inválido';
  end if;
  return p;
end;
$$;

create function private.require_open(g public.groups)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if g.status <> 'open' then
    raise exception 'O sorteio já foi feito. Desfaça o sorteio para alterar o grupo';
  end if;
end;
$$;

create function private.insert_participant(p_group public.groups, p_name text, p_is_organizer boolean, p_added_by_organizer boolean)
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
  insert into public.participants (group_id, name, is_organizer, added_by_organizer)
  values (p_group.id, trim(p_name), p_is_organizer, p_added_by_organizer)
  returning * into p;
  return p;
exception
  when unique_violation then
    raise exception 'Já existe alguém com esse nome no grupo';
end;
$$;

create function public.create_group(
  p_name text,
  p_organizer_name text,
  p_event_date date default null,
  p_budget_cents integer default null,
  p_notes text default null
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
  loop
    code := private.generate_invite_code();
    exit when not exists (select 1 from public.groups where invite_code = code);
  end loop;

  insert into public.groups (name, event_date, budget_cents, notes, invite_code)
  values (trim(p_name), p_event_date, p_budget_cents, nullif(trim(p_notes), ''), code)
  returning * into g;

  p := private.insert_participant(g, p_organizer_name, true, false);

  return json_build_object(
    'group_id', g.id,
    'admin_token', g.admin_token,
    'invite_code', g.invite_code,
    'participant_token', p.access_token
  );
end;
$$;

create function public.get_group_preview(p_invite_code text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  select * into g from public.groups where invite_code = upper(trim(p_invite_code));
  if not found then
    raise exception 'Convite não encontrado';
  end if;
  return json_build_object(
    'name', g.name,
    'event_date', g.event_date,
    'budget_cents', g.budget_cents,
    'status', g.status,
    'participant_count', (select count(*) from public.participants where group_id = g.id)
  );
end;
$$;

create function public.join_group(p_invite_code text, p_name text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  p public.participants;
begin
  select * into g from public.groups where invite_code = upper(trim(p_invite_code)) for update;
  if not found then
    raise exception 'Convite não encontrado';
  end if;
  perform private.require_open(g);
  p := private.insert_participant(g, p_name, false, false);
  return json_build_object('participant_token', p.access_token);
end;
$$;

create function public.get_admin_view(p_admin_token uuid)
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
      'drawn_at', g.drawn_at
    ),
    'participants', coalesce((
      select json_agg(json_build_object(
        'id', p.id,
        'name', p.name,
        'is_organizer', p.is_organizer,
        'has_wishlist', p.wishlist is not null,
        'revealed', p.revealed_at is not null,
        'access_token', case when p.is_organizer or p.added_by_organizer then p.access_token end
      ) order by p.created_at)
      from public.participants p
      where p.group_id = g.id
    ), '[]'::json),
    'exclusions', coalesce((
      select json_agg(json_build_object('a', e.participant_a, 'b', e.participant_b))
      from public.exclusions e
      where e.group_id = g.id
    ), '[]'::json)
  );
end;
$$;

create function public.update_group(
  p_admin_token uuid,
  p_name text,
  p_event_date date default null,
  p_budget_cents integer default null,
  p_notes text default null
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
  update public.groups
  set name = trim(p_name),
      event_date = p_event_date,
      budget_cents = p_budget_cents,
      notes = nullif(trim(p_notes), '')
  where id = g.id;
end;
$$;

create function public.add_participant(p_admin_token uuid, p_name text)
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
  perform private.require_open(g);
  p := private.insert_participant(g, p_name, false, true);
  return json_build_object('id', p.id, 'participant_token', p.access_token);
end;
$$;

create function public.remove_participant(p_admin_token uuid, p_participant_id uuid)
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
  delete from public.participants
  where id = p_participant_id and group_id = g.id and not is_organizer;
  if not found then
    raise exception 'Participante não encontrado';
  end if;
end;
$$;

create function public.add_exclusion(p_admin_token uuid, p_participant_a uuid, p_participant_b uuid)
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
  if p_participant_a = p_participant_b then
    raise exception 'Escolha duas pessoas diferentes';
  end if;
  if (select count(*) from public.participants where group_id = g.id and id in (p_participant_a, p_participant_b)) <> 2 then
    raise exception 'Participante não encontrado';
  end if;
  insert into public.exclusions (group_id, participant_a, participant_b)
  values (g.id, least(p_participant_a, p_participant_b), greatest(p_participant_a, p_participant_b))
  on conflict do nothing;
end;
$$;

create function public.remove_exclusion(p_admin_token uuid, p_participant_a uuid, p_participant_b uuid)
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
  delete from public.exclusions
  where group_id = g.id
    and participant_a = least(p_participant_a, p_participant_b)
    and participant_b = greatest(p_participant_a, p_participant_b);
end;
$$;

create function public.draw(p_admin_token uuid)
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

  select array_agg(id) into ids from public.participants where group_id = g.id;
  n := coalesce(array_length(ids, 1), 0);
  if n < 3 then
    raise exception 'São necessárias pelo menos 3 pessoas para o sorteio';
  end if;

  for attempt in 1..2000 loop
    select array_agg(x order by random()) into ids from unnest(ids) as x;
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

create function public.undo_draw(p_admin_token uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  g := private.group_by_admin(p_admin_token);
  delete from public.assignments where group_id = g.id;
  update public.participants set revealed_at = null where group_id = g.id;
  update public.groups set status = 'open', drawn_at = null where id = g.id;
end;
$$;

create function public.get_participant_view(p_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.participants;
  g public.groups;
begin
  me := private.participant_by_token(p_token);
  select * into g from public.groups where id = me.group_id;
  return json_build_object(
    'group', json_build_object(
      'name', g.name,
      'event_date', g.event_date,
      'budget_cents', g.budget_cents,
      'notes', g.notes,
      'invite_code', g.invite_code,
      'status', g.status
    ),
    'me', json_build_object(
      'id', me.id,
      'name', me.name,
      'wishlist', me.wishlist,
      'is_organizer', me.is_organizer,
      'revealed', me.revealed_at is not null
    ),
    'participants', coalesce((
      select json_agg(p.name order by p.created_at)
      from public.participants p
      where p.group_id = g.id
    ), '[]'::json)
  );
end;
$$;

create function public.reveal_match(p_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.participants;
  receiver public.participants;
begin
  me := private.participant_by_token(p_token);
  select r.* into receiver
  from public.assignments a
  join public.participants r on r.id = a.receiver_id
  where a.giver_id = me.id;
  if not found then
    raise exception 'O sorteio ainda não foi feito';
  end if;
  update public.participants set revealed_at = coalesce(revealed_at, now()) where id = me.id;
  return json_build_object('name', receiver.name, 'wishlist', receiver.wishlist);
end;
$$;

create function public.update_wishlist(p_token uuid, p_wishlist text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.participants;
begin
  me := private.participant_by_token(p_token);
  update public.participants set wishlist = nullif(trim(p_wishlist), '') where id = me.id;
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;

revoke all on function
  public.create_group(text, text, date, integer, text),
  public.get_group_preview(text),
  public.join_group(text, text),
  public.get_admin_view(uuid),
  public.update_group(uuid, text, date, integer, text),
  public.add_participant(uuid, text),
  public.remove_participant(uuid, uuid),
  public.add_exclusion(uuid, uuid, uuid),
  public.remove_exclusion(uuid, uuid, uuid),
  public.draw(uuid),
  public.undo_draw(uuid),
  public.get_participant_view(uuid),
  public.reveal_match(uuid),
  public.update_wishlist(uuid, text)
from public;

grant execute on function
  public.create_group(text, text, date, integer, text),
  public.get_group_preview(text),
  public.join_group(text, text),
  public.get_admin_view(uuid),
  public.update_group(uuid, text, date, integer, text),
  public.add_participant(uuid, text),
  public.remove_participant(uuid, uuid),
  public.add_exclusion(uuid, uuid, uuid),
  public.remove_exclusion(uuid, uuid, uuid),
  public.draw(uuid),
  public.undo_draw(uuid),
  public.get_participant_view(uuid),
  public.reveal_match(uuid),
  public.update_wishlist(uuid, text)
to anon, authenticated;
