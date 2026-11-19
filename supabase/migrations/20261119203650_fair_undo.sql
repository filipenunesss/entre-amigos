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
    where group_id = g.id and revealed_at is not null
  ) then
    raise exception 'Alguém já viu quem tirou. Para manter o sorteio justo, ele não pode mais ser desfeito';
  end if;
  delete from public.assignments where group_id = g.id;
  update public.groups set status = 'open', drawn_at = null where id = g.id;
end;
$$;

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
  perform private.throttle('create_group', 30, interval '1 hour');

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
