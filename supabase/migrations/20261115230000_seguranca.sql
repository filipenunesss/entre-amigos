create table private.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);

revoke all on private.rate_limits from public, anon, authenticated;

create function private.client_fingerprint()
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  headers json := nullif(current_setting('request.headers', true), '')::json;
  ip text;
begin
  ip := coalesce(
    headers ->> 'cf-connecting-ip',
    split_part(headers ->> 'x-forwarded-for', ',', 1),
    headers ->> 'x-real-ip'
  );
  if ip is null or trim(ip) = '' then
    return null;
  end if;
  return encode(extensions.digest(trim(ip), 'sha256'), 'hex');
end;
$$;

create function private.throttle(p_action text, p_max integer, p_window interval)
returns void
language plpgsql
set search_path = ''
as $$
declare
  fingerprint text := private.client_fingerprint();
  k text;
  current_hits integer;
begin
  if fingerprint is null then
    return;
  end if;

  k := p_action || ':' || fingerprint;

  insert into private.rate_limits as r (key, window_start, hits)
  values (k, now(), 1)
  on conflict (key) do update
  set hits = case when r.window_start < now() - p_window then 1 else r.hits + 1 end,
      window_start = case when r.window_start < now() - p_window then now() else r.window_start end
  returning hits into current_hits;

  if current_hits > p_max then
    raise exception 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo';
  end if;

  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;
end;
$$;

revoke all on function private.client_fingerprint(), private.throttle(text, integer, interval) from public, anon, authenticated;

alter table public.groups
  add constraint groups_budget_max check (budget_cents is null or budget_cents <= 100000000);

create or replace function public.create_group(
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
  perform private.throttle('create_group', 10, interval '1 hour');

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

create or replace function public.get_group_preview(p_invite_code text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  perform private.throttle('get_group_preview', 60, interval '10 minutes');

  select * into g from public.groups where invite_code = upper(trim(p_invite_code));
  if not found then
    raise exception 'Convite não encontrado';
  end if;
  return json_build_object(
    'name', g.name,
    'event_date', g.event_date,
    'budget_cents', g.budget_cents,
    'status', g.status,
    'organizer_name', (select name from public.participants where group_id = g.id and is_organizer limit 1),
    'participants', coalesce((
      select json_agg(p.name order by p.created_at)
      from public.participants p
      where p.group_id = g.id
    ), '[]'::json)
  );
end;
$$;

create or replace function public.join_group(p_invite_code text, p_name text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  p public.participants;
begin
  perform private.throttle('join_group', 30, interval '1 hour');

  select * into g from public.groups where invite_code = upper(trim(p_invite_code)) for update;
  if not found then
    raise exception 'Convite não encontrado';
  end if;
  perform private.require_open(g);
  p := private.insert_participant(g, p_name, false, false);
  return json_build_object('participant_token', p.access_token);
end;
$$;

create or replace function public.add_participant(p_admin_token uuid, p_name text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  p public.participants;
begin
  perform private.throttle('add_participant', 200, interval '1 hour');

  g := private.group_by_admin(p_admin_token);
  perform private.require_open(g);
  p := private.insert_participant(g, p_name, false, true);
  return json_build_object('id', p.id, 'participant_token', p.access_token);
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
  if exists (
    select 1 from public.participants
    where group_id = g.id and not is_organizer and revealed_at is not null
  ) then
    raise exception 'Alguém já viu quem tirou. Para manter o sorteio justo, ele não pode mais ser desfeito';
  end if;
  delete from public.assignments where group_id = g.id;
  update public.participants set revealed_at = null where group_id = g.id;
  update public.groups set status = 'open', drawn_at = null where id = g.id;
end;
$$;

revoke execute on function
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
  public.delete_group(uuid),
  public.get_participant_view(uuid),
  public.reveal_match(uuid),
  public.update_wishlist(uuid, text)
from authenticated;

alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
