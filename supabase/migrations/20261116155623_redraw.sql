create function public.redraw(p_admin_token uuid)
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
  if g.status <> 'drawn' then
    raise exception 'O sorteio ainda não foi feito';
  end if;
  if exists (
    select 1 from public.participants
    where group_id = g.id and revealed_at is null
  ) then
    raise exception 'Todos precisam ver quem tiraram antes de sortear de novo';
  end if;

  select array_agg(id) into ids from public.participants where group_id = g.id;
  n := coalesce(array_length(ids, 1), 0);
  if n < 3 then
    raise exception 'São necessárias pelo menos 3 pessoas para o sorteio';
  end if;

  for strict_pass in 1..2 loop
    for attempt in 1..2000 loop
      select array_agg(x order by gen_random_uuid()) into ids from unnest(ids) as x;
      ok := not exists (
        select 1
        from generate_series(1, n) as i
        join public.exclusions e
          on e.group_id = g.id
         and e.participant_a = least(ids[i], ids[i % n + 1])
         and e.participant_b = greatest(ids[i], ids[i % n + 1])
      ) and (
        strict_pass = 2 or not exists (
          select 1
          from generate_series(1, n) as i
          join public.assignments a
            on a.group_id = g.id
           and a.giver_id = ids[i]
           and a.receiver_id = ids[i % n + 1]
        )
      );
      exit when ok;
    end loop;
    exit when ok;
  end loop;

  if not ok then
    raise exception 'Não foi possível sortear com as restrições atuais. Remova alguma restrição e tente de novo';
  end if;

  delete from public.assignments where group_id = g.id;
  insert into public.assignments (giver_id, receiver_id, group_id)
  select ids[i], ids[i % n + 1], g.id from generate_series(1, n) as i;

  update public.participants set revealed_at = null where group_id = g.id;
  update public.groups set drawn_at = now() where id = g.id;

  return json_build_object('participant_count', n);
end;
$$;

revoke all on function public.redraw(uuid) from public, anon, authenticated;
grant execute on function public.redraw(uuid) to anon;
