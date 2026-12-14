create or replace function public.admin_list_participants(p_group_id uuid)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return coalesce((
    select json_agg(json_build_object(
      'id', p.id,
      'name', p.name,
      'is_organizer', p.is_organizer,
      'added_by_organizer', p.added_by_organizer,
      'claimed', p.claim_token is null or p.claimed_at is not null,
      'revealed', p.revealed_at is not null,
      'created_at', p.created_at
    ) order by p.is_organizer desc, p.created_at)
    from public.participants p
    where p.group_id = p_group_id
  ), '[]'::json);
end;
$$;

create or replace function public.admin_reset_participant_link(p_participant_id uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.participants;
begin
  perform private.require_admin();
  update public.participants
  set claim_token = gen_random_uuid(), claimed_at = null, access_token = gen_random_uuid()
  where id = p_participant_id
  returning * into p;
  if not found then
    raise exception 'Participante não encontrado';
  end if;
  return json_build_object('claim_token', p.claim_token);
end;
$$;

create or replace function public.admin_remove_participant(p_participant_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.participants;
  g public.groups;
begin
  perform private.require_admin();
  select * into p from public.participants where id = p_participant_id for update;
  if not found then
    raise exception 'Participante não encontrado';
  end if;
  if p.is_organizer then
    raise exception 'Transfira a organização antes de excluir quem organiza';
  end if;
  select * into g from public.groups where id = p.group_id for update;
  perform private.require_open(g);
  delete from public.participants where id = p.id;
end;
$$;

create or replace function public.admin_transfer_organizer(p_participant_id uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.participants;
  token uuid;
begin
  perform private.require_admin();
  select * into p from public.participants where id = p_participant_id for update;
  if not found then
    raise exception 'Participante não encontrado';
  end if;
  if p.is_organizer then
    raise exception 'Essa pessoa já organiza o grupo';
  end if;
  perform 1 from public.groups where id = p.group_id for update;
  update public.participants set is_organizer = false
  where group_id = p.group_id and is_organizer;
  update public.participants set is_organizer = true where id = p.id;
  update public.groups set admin_token = gen_random_uuid()
  where id = p.group_id
  returning admin_token into token;
  return json_build_object('admin_token', token);
end;
$$;

revoke all on function public.admin_list_participants(uuid) from public, anon, authenticated;
revoke all on function public.admin_reset_participant_link(uuid) from public, anon, authenticated;
revoke all on function public.admin_remove_participant(uuid) from public, anon, authenticated;
revoke all on function public.admin_transfer_organizer(uuid) from public, anon, authenticated;
grant execute on function public.admin_list_participants(uuid) to authenticated;
grant execute on function public.admin_reset_participant_link(uuid) to authenticated;
grant execute on function public.admin_remove_participant(uuid) to authenticated;
grant execute on function public.admin_transfer_organizer(uuid) to authenticated;
