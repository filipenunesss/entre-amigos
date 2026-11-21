create or replace function public.join_group(p_invite_code text, p_name text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  p public.participants;
  code text := upper(trim(p_invite_code));
begin
  perform private.throttle('join_group', 300, interval '1 hour');
  perform private.throttle('join_group:' || left(code, 8), 60, interval '1 hour');

  select * into g from public.groups where invite_code = code for update;
  if not found then
    raise exception 'Convite não encontrado';
  end if;
  perform private.require_open(g);
  p := private.insert_participant(g, p_name, false, false);
  return json_build_object('participant_token', p.access_token);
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
    'organizer_name', (select name from public.participants where group_id = g.id and is_organizer limit 1),
    'participants', coalesce((
      select json_agg(p.name order by p.created_at)
      from public.participants p
      where p.group_id = g.id
    ), '[]'::json)
  );
end;
$$;

create function private.is_test_group(p_group_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.groups where id = p_group_id and name like 'Teste E2E %')
$$;

revoke all on function private.is_test_group(uuid) from public, anon, authenticated;

create or replace function private.track_group_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := private.today_br();
begin
  if new.name like 'Teste E2E %' then
    return null;
  end if;
  if tg_op = 'INSERT' then
    insert into private.daily_stats as s (day, groups_created) values (today, 1)
    on conflict (day) do update set groups_created = s.groups_created + 1;
  elsif old.status <> 'drawn' and new.status = 'drawn' then
    insert into private.daily_stats as s (day, draws) values (today, 1)
    on conflict (day) do update set draws = s.draws + 1;
  end if;
  return null;
end;
$$;

create or replace function private.track_participant_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := private.today_br();
begin
  if private.is_test_group(new.group_id) then
    return null;
  end if;
  if tg_op = 'INSERT' then
    insert into private.daily_stats as s (day, participants_joined) values (today, 1)
    on conflict (day) do update set participants_joined = s.participants_joined + 1;
  elsif old.revealed_at is null and new.revealed_at is not null then
    insert into private.daily_stats as s (day, reveals) values (today, 1)
    on conflict (day) do update set reveals = s.reveals + 1;
  end if;
  return null;
end;
$$;

create or replace function public.recover_participant(p_invite_code text, p_name text, p_pin text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.participants;
begin
  perform private.throttle('recover_participant', 20, interval '1 hour');

  select pa.* into p
  from public.participants pa
  join public.groups g on g.id = pa.group_id
  where g.invite_code = upper(trim(p_invite_code))
    and lower(pa.name) = lower(trim(p_name))
  for update of pa;

  if not found or p.pin_hash is null or p_pin is null then
    return json_build_object('error', 'invalid');
  end if;

  if p.pin_locked_until is not null and p.pin_locked_until > now() then
    return json_build_object('error', 'locked');
  end if;

  if extensions.crypt(p_pin, p.pin_hash) <> p.pin_hash then
    update public.participants
    set pin_failures = case when pin_failures + 1 >= 5 then 0 else pin_failures + 1 end,
        pin_locked_until = case when pin_failures + 1 >= 5 then now() + interval '1 hour' else pin_locked_until end
    where id = p.id;
    return json_build_object('error', 'invalid');
  end if;

  update public.participants
  set pin_failures = 0, pin_locked_until = null
  where id = p.id;

  if not private.is_test_group(p.group_id) then
    insert into private.daily_stats as s (day, recoveries) values (private.today_br(), 1)
    on conflict (day) do update set recoveries = s.recoveries + 1;
  end if;

  return json_build_object('participant_token', p.access_token, 'group_name', (select name from public.groups where id = p.group_id));
end;
$$;
