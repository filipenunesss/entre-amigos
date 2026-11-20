alter table public.participants
  add column if not exists pin_hash text,
  add column if not exists pin_failures integer not null default 0,
  add column if not exists pin_locked_until timestamptz;

create or replace function public.reset_participant_link(p_admin_token uuid, p_participant_id uuid)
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

  select * into p from public.participants
  where id = p_participant_id and group_id = g.id and not is_organizer
  for update;
  if not found then
    raise exception 'Participante não encontrado';
  end if;

  update public.participants
  set claim_token = gen_random_uuid(), claimed_at = null, access_token = gen_random_uuid()
  where id = p.id
  returning * into p;

  return json_build_object('claim_token', p.claim_token);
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
      'status', g.status,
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
    ), '[]'::json)
  );
end;
$$;

create or replace function public.set_participant_pin(p_token uuid, p_pin text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.participants;
begin
  perform private.throttle('set_participant_pin', 20, interval '1 hour');

  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then
    raise exception 'O PIN precisa ter de 4 a 6 números';
  end if;

  me := private.participant_by_token(p_token);

  update public.participants
  set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 8)),
      pin_failures = 0,
      pin_locked_until = null
  where id = me.id;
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

  return json_build_object('participant_token', p.access_token, 'group_name', (select name from public.groups where id = p.group_id));
end;
$$;

revoke all on function
  public.set_participant_pin(uuid, text),
  public.recover_participant(text, text, text)
from public;

grant execute on function
  public.set_participant_pin(uuid, text),
  public.recover_participant(text, text, text)
to anon, authenticated;
