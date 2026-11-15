alter table public.participants
  add column claim_token uuid unique,
  add column claimed_at timestamptz;

update public.participants
set claim_token = access_token,
    access_token = gen_random_uuid()
where added_by_organizer;

update public.participants
set claimed_at = created_at
where not added_by_organizer;

create or replace function private.insert_participant(p_group public.groups, p_name text, p_is_organizer boolean, p_added_by_organizer boolean)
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
  return p;
exception
  when unique_violation then
    raise exception 'Já existe alguém com esse nome no grupo';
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
  return json_build_object('id', p.id, 'claim_token', p.claim_token);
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
      'drawn_at', g.drawn_at
    ),
    'participants', coalesce((
      select json_agg(json_build_object(
        'id', p.id,
        'name', p.name,
        'is_organizer', p.is_organizer,
        'has_wishlist', p.wishlist is not null,
        'revealed', p.revealed_at is not null,
        'claimed', p.claimed_at is not null,
        'access_token', case when p.is_organizer then p.access_token end,
        'claim_token', case when p.claimed_at is null then p.claim_token end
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

create function public.claim_participant(p_claim_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.participants;
begin
  perform private.throttle('claim_participant', 60, interval '10 minutes');

  select * into p from public.participants where claim_token = p_claim_token for update;
  if not found then
    raise exception 'Link de participante inválido';
  end if;
  if p.claimed_at is not null then
    raise exception 'Este link já foi usado. Se não foi você, peça para quem organiza gerar um novo';
  end if;

  update public.participants
  set access_token = gen_random_uuid(), claimed_at = now()
  where id = p.id
  returning * into p;

  return json_build_object('participant_token', p.access_token);
end;
$$;

create function public.reset_participant_link(p_admin_token uuid, p_participant_id uuid)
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
  if p.revealed_at is not null then
    raise exception 'Essa pessoa já viu quem tirou. O link dela não pode mais ser trocado';
  end if;

  update public.participants
  set claim_token = gen_random_uuid(), claimed_at = null, access_token = gen_random_uuid()
  where id = p.id
  returning * into p;

  return json_build_object('claim_token', p.claim_token);
end;
$$;

create function public.recover_admin(p_token uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.participants;
begin
  perform private.throttle('recover_admin', 30, interval '10 minutes');

  me := private.participant_by_token(p_token);
  if not me.is_organizer then
    raise exception 'Este link não é de quem organiza o grupo';
  end if;
  return json_build_object('admin_token', (select admin_token from public.groups where id = me.group_id));
end;
$$;

revoke all on function
  public.claim_participant(uuid),
  public.reset_participant_link(uuid, uuid),
  public.recover_admin(uuid)
from public, anon, authenticated;

grant execute on function
  public.claim_participant(uuid),
  public.reset_participant_link(uuid, uuid),
  public.recover_admin(uuid)
to anon;
