create or replace function public.admin_group_results(p_group_id uuid)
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
      'receiver', r.name,
      'color', c.name,
      'hex', c.hex,
      'position', p.queue_position
    ))
    from public.participants p
    join public.groups g on g.id = p.group_id and g.status = 'drawn'
    left join public.assignments a on a.giver_id = p.id
    left join public.participants r on r.id = a.receiver_id
    left join public.group_colors c on c.id = p.color_id
    where p.group_id = p_group_id
  ), '[]'::json);
end;
$$;

revoke all on function public.admin_group_results(uuid) from public, anon, authenticated;
grant execute on function public.admin_group_results(uuid) to authenticated;
