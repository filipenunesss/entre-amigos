create table private.deletion_stats (
  day date not null,
  game text not null check (game in ('secret', 'colors', 'wheel')),
  reason text not null check (reason in ('organizer', 'admin', 'cleanup')),
  total integer not null default 0,
  primary key (day, game, reason)
);

alter table private.deletion_stats enable row level security;
revoke all on private.deletion_stats from public, anon, authenticated;

create function private.track_group_deletion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  delete_reason text := nullif(current_setting('entramigos.delete_reason', true), '');
begin
  if delete_reason is null or old.name like 'Teste E2E %' then
    return null;
  end if;
  insert into private.deletion_stats as s (day, game, reason, total)
  values (private.today_br(), old.game, delete_reason, 1)
  on conflict (day, game, reason) do update set total = s.total + 1;
  return null;
end;
$$;

revoke all on function private.track_group_deletion() from public, anon, authenticated;

create trigger groups_track_deletion
after delete on public.groups
for each row execute function private.track_group_deletion();

create or replace function public.delete_group(p_admin_token uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
begin
  g := private.group_by_admin(p_admin_token);
  perform set_config('entramigos.delete_reason', 'organizer', true);
  delete from public.groups where id = g.id;
  perform set_config('entramigos.delete_reason', '', true);
end;
$$;

create or replace function public.admin_delete_group(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  perform private.require_admin();
  perform set_config('entramigos.delete_reason', 'admin', true);
  delete from public.groups where id = p_group_id;
  get diagnostics removed = row_count;
  perform set_config('entramigos.delete_reason', '', true);
  if removed = 0 then
    raise exception 'Grupo não encontrado';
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
  perform set_config('entramigos.delete_reason', 'cleanup', true);
  delete from public.groups
  where (status = 'drawn' and coalesce(event_date, drawn_at::date) < current_date - 45)
     or (status = 'open' and greatest(created_at::date, coalesce(event_date, created_at::date)) < current_date - 30);
  get diagnostics removed_groups = row_count;
  perform set_config('entramigos.delete_reason', '', true);

  delete from private.rate_limits where window_start < now() - interval '1 day';
  get diagnostics removed_limits = row_count;

  return json_build_object('groups', removed_groups, 'rate_limits', removed_limits);
end;
$$;

create function public.get_admin_deletions(p_days integer default 30)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  days integer := least(greatest(coalesce(p_days, 30), 7), 365);
  today date := private.today_br();
begin
  perform private.require_admin();
  return json_build_object(
    'since', coalesce((select min(day) from private.deletion_stats), date '2026-12-03'),
    'rows', coalesce((
      select json_agg(json_build_object('game', game, 'reason', reason, 'total', total, 'period', period))
      from (
        select game, reason, sum(total)::integer as total, coalesce(sum(total) filter (where day > today - days), 0)::integer as period
        from private.deletion_stats
        group by game, reason
      ) d
    ), '[]'::json)
  );
end;
$$;

revoke all on function public.get_admin_deletions(integer) from public, anon, authenticated;
grant execute on function public.get_admin_deletions(integer) to authenticated;
