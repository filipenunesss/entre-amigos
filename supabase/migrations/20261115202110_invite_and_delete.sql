create or replace function public.get_group_preview(p_invite_code text)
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
    'organizer_name', (select name from public.participants where group_id = g.id and is_organizer limit 1),
    'participants', coalesce((
      select json_agg(p.name order by p.created_at)
      from public.participants p
      where p.group_id = g.id
    ), '[]'::json)
  );
end;
$$;

create or replace function public.get_participant_view(p_token uuid)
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
      'status', g.status,
      'organizer_name', (select name from public.participants where group_id = g.id and is_organizer limit 1)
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

create function public.delete_group(p_admin_token uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  g := private.group_by_admin(p_admin_token);
  delete from public.groups where id = g.id;
end;
$$;

revoke all on function public.delete_group(uuid) from public;
grant execute on function public.delete_group(uuid) to anon, authenticated;
