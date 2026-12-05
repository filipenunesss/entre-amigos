create index if not exists feedback_group_id_idx on private.feedback (group_id);

create or replace function public.get_claim_card(p_claim_token uuid)
returns json
language plpgsql
security definer
set search_path to ''
as $function$
declare
  p public.participants;
  g public.groups;
begin
  perform private.throttle('get_claim_card', 1200, interval '10 minutes');

  select * into p from public.participants where claim_token = p_claim_token and claimed_at is null;
  if not found then
    return null;
  end if;
  select * into g from public.groups where id = p.group_id;
  return json_build_object(
    'person_name', p.name,
    'name', g.name,
    'event_date', g.event_date,
    'budget_cents', g.budget_cents,
    'status', g.status,
    'game', g.game,
    'organizer_name', (select name from public.participants where group_id = g.id and is_organizer limit 1),
    'participant_count', (select count(*) from public.participants where group_id = g.id)
  );
end;
$function$;

create or replace function public.get_invite_card(p_invite_code text)
returns json
language plpgsql
security definer
set search_path to ''
as $function$
declare
  g public.groups;
begin
  perform private.throttle('get_invite_card', 1200, interval '10 minutes');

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
$function$;
