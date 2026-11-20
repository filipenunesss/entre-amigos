create or replace function private.cleanup_expired()
returns json
language plpgsql
set search_path = ''
as $$
declare
  removed_groups integer;
  removed_limits integer;
begin
  delete from public.groups
  where (status = 'drawn' and coalesce(event_date, drawn_at::date) < current_date - 90)
     or (status = 'open' and event_date < current_date - 90)
     or (status = 'open' and event_date is null and created_at < now() - interval '180 days');
  get diagnostics removed_groups = row_count;

  delete from private.rate_limits where window_start < now() - interval '1 day';
  get diagnostics removed_limits = row_count;

  return json_build_object('groups', removed_groups, 'rate_limits', removed_limits);
end;
$$;

revoke all on function private.cleanup_expired() from public, anon, authenticated;
