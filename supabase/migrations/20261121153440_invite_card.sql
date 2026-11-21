create function public.get_invite_card(p_invite_code text)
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
    'organizer_name', (select name from public.participants where group_id = g.id and is_organizer limit 1),
    'participant_count', (select count(*) from public.participants where group_id = g.id)
  );
end;
$$;

revoke all on function public.get_invite_card(text) from public;
grant execute on function public.get_invite_card(text) to anon;
