create or replace function public.admin_participant_link(p_participant_id uuid)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.participants;
begin
  perform private.require_admin();
  select * into p from public.participants where id = p_participant_id;
  if not found then
    raise exception 'Participante não encontrado';
  end if;
  if p.claim_token is not null and p.claimed_at is null then
    return json_build_object('kind', 'claim', 'token', p.claim_token);
  end if;
  return json_build_object('kind', 'personal', 'token', p.access_token);
end;
$$;

revoke all on function public.admin_participant_link(uuid) from public, anon, authenticated;
grant execute on function public.admin_participant_link(uuid) to authenticated;
