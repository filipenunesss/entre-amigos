create extension if not exists pg_cron with schema pg_catalog;

create index if not exists groups_cleanup_idx on public.groups (status, event_date, created_at);
create index if not exists rate_limits_window_start_idx on private.rate_limits (window_start);

create or replace function private.throttle(p_action text, p_max integer, p_window interval)
returns void
language plpgsql
set search_path = ''
as $$
declare
  fingerprint text := private.client_fingerprint();
  current_hits integer;
begin
  if fingerprint is null then
    return;
  end if;

  insert into private.rate_limits as r (key, window_start, hits)
  values (p_action || ':' || fingerprint, now(), 1)
  on conflict (key) do update
  set hits = case when r.window_start < now() - p_window then 1 else r.hits + 1 end,
      window_start = case when r.window_start < now() - p_window then now() else r.window_start end
  returning hits into current_hits;

  if current_hits > p_max then
    raise exception 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo';
  end if;
end;
$$;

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
  where (status = 'drawn' and coalesce(event_date, drawn_at::date) < current_date - 60)
     or (status = 'open' and event_date < current_date - 60)
     or (status = 'open' and event_date is null and created_at < now() - interval '180 days');
  get diagnostics removed_groups = row_count;

  delete from private.rate_limits where window_start < now() - interval '1 day';
  get diagnostics removed_limits = row_count;

  return json_build_object('groups', removed_groups, 'rate_limits', removed_limits);
end;
$$;

revoke all on function private.cleanup_expired() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'cleanup-expired-groups';
select cron.schedule('cleanup-expired-groups', '0 6 * * *', 'select private.cleanup_expired()');

alter function public.get_admin_view(uuid) stable;
alter function public.get_participant_view(uuid) stable;
