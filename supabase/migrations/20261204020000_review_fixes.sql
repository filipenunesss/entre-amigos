alter table public.groups add column wheel_options_changed_at timestamptz;
alter table public.groups add column is_test boolean not null default false;

update public.groups set is_test = true where name like 'Teste E2E %';

create table private.config (
  key text primary key,
  value text not null
);

alter table private.config enable row level security;
revoke all on private.config from public, anon, authenticated;

create or replace function private.is_test_request()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    encode(extensions.digest(nullif(current_setting('request.headers', true), '')::json ->> 'x-entramigos-test', 'sha256'), 'hex')
      = (select value from private.config where key = 'e2e_key_sha256'),
    false
  )
$$;

revoke all on function private.is_test_request() from public, anon, authenticated;

create or replace function private.is_test_group(p_group_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select is_test from public.groups where id = p_group_id), false)
$$;

create or replace function private.groups_mark_test()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.is_test := private.is_test_request();
  return new;
end;
$$;

revoke all on function private.groups_mark_test() from public, anon, authenticated;

create trigger groups_mark_test
before insert on public.groups
for each row execute function private.groups_mark_test();

create or replace function private.track_group_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := private.today_br();
begin
  if new.is_test then
    return null;
  end if;
  if tg_op = 'INSERT' then
    insert into private.daily_stats as s (day, groups_created) values (today, 1)
    on conflict (day) do update set groups_created = s.groups_created + 1;
    perform private.bump_game_stat(new.game, 'groups_created');
    return null;
  end if;
  if old.status <> 'drawn' and new.status = 'drawn' then
    insert into private.daily_stats as s (day, draws) values (today, 1)
    on conflict (day) do update set draws = s.draws + 1;
    perform private.bump_game_stat(new.game, 'draws');
  end if;
  if old.game = 'wheel' and new.game <> 'wheel' then
    perform private.bump_game_stat(new.game, 'from_wheel');
  end if;
  return null;
end;
$$;

create or replace function private.track_participant_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := private.today_br();
  g public.groups;
begin
  select * into g from public.groups where id = new.group_id;
  if not found or g.is_test then
    return null;
  end if;
  if tg_op = 'INSERT' then
    insert into private.daily_stats as s (day, participants_joined) values (today, 1)
    on conflict (day) do update set participants_joined = s.participants_joined + 1;
    perform private.bump_game_stat(g.game, 'participants_joined');
  elsif old.revealed_at is null and new.revealed_at is not null then
    insert into private.daily_stats as s (day, reveals) values (today, 1)
    on conflict (day) do update set reveals = s.reveals + 1;
    perform private.bump_game_stat(g.game, 'reveals');
  end if;
  return null;
end;
$$;

create or replace function private.track_group_deletion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  delete_reason text := nullif(current_setting('entramigos.delete_reason', true), '');
begin
  if delete_reason is null or old.is_test then
    return null;
  end if;
  insert into private.deletion_stats as s (day, game, reason, total)
  values (private.today_br(), old.game, delete_reason, 1)
  on conflict (day, game, reason) do update set total = s.total + 1;
  return null;
end;
$$;

create or replace function private.notify_live(p_group_id uuid, p_type text)
returns void
language sql
security definer
set search_path = ''
as $$
  select realtime.send(jsonb_build_object('type', p_type), 'wheel', 'wheel:' || g.live_channel::text, true)
  from public.groups g
  where g.id = p_group_id
$$;

revoke all on function private.notify_live(uuid, text) from public, anon, authenticated;

create or replace function private.wheel_spins_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify_live(new.group_id, 'spin');
  return null;
end;
$$;

revoke all on function private.wheel_spins_notify() from public, anon, authenticated;

create trigger wheel_spins_notify
after insert on public.wheel_spins
for each row execute function private.wheel_spins_notify();

drop policy if exists "Ouvir a roleta ao vivo" on realtime.messages;
create policy "Ouvir a roleta ao vivo"
on realtime.messages
for select
to anon, authenticated
using (realtime.messages.extension = 'broadcast' and realtime.topic() like 'wheel:%');

create or replace function private.replace_wheel_options(p_group_id uuid, p_options jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  item jsonb;
  idx integer := 0;
begin
  if p_options is null or jsonb_typeof(p_options) <> 'array' then
    raise exception 'Opções inválidas';
  end if;
  if jsonb_array_length(p_options) > 12 then
    raise exception 'A roleta pode ter no máximo 12 opções';
  end if;
  update public.groups set wheel_options_changed_at = clock_timestamp() where id = p_group_id;
  delete from public.wheel_options where group_id = p_group_id;
  for item in select value from jsonb_array_elements(p_options) loop
    insert into public.wheel_options (group_id, label, game, position, rarity)
    values (
      p_group_id,
      nullif(trim(item ->> 'label'), ''),
      nullif(item ->> 'game', ''),
      idx,
      coalesce(nullif(item ->> 'rarity', ''), 'normal')
    );
    idx := idx + 1;
  end loop;
  perform private.notify_live(p_group_id, 'options');
exception
  when unique_violation then
    raise exception 'A roleta tem opções repetidas';
  when check_violation then
    raise exception 'Opções inválidas';
end;
$$;

alter table public.wheel_spins alter column created_at set default clock_timestamp();

create or replace function private.current_spin(p_group_id uuid)
returns public.wheel_spins
language sql
stable
set search_path = ''
as $$
  select s.*
  from public.wheel_spins s
  join public.groups g on g.id = s.group_id
  where s.group_id = p_group_id
    and s.created_at > coalesce(g.wheel_options_changed_at, '-infinity'::timestamptz)
  order by s.created_at desc
  limit 1
$$;

revoke all on function private.current_spin(uuid) from public, anon, authenticated;

create or replace function private.wheel_json(p_group_id uuid)
returns json
language sql
stable
set search_path = ''
as $$
  select json_build_object(
    'options', coalesce((
      select json_agg(json_build_object('id', o.id, 'label', o.label, 'game', o.game, 'rarity', o.rarity) order by o.position)
      from public.wheel_options o
      where o.group_id = p_group_id
    ), '[]'::json),
    'spin', (
      select json_build_object(
        'id', s.id,
        'label', s.label,
        'game', s.game,
        'rarity', s.rarity,
        'option_index', s.option_index,
        'option_count', s.option_count,
        'landing', s.landing,
        'turn', s.turn,
        'created_at', s.created_at
      )
      from private.current_spin(p_group_id) s
      where s.id is not null
    )
  );
$$;

create or replace function public.continue_with_game(p_admin_token uuid, p_colors jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.groups;
  latest public.wheel_spins;
begin
  g := private.group_by_admin(p_admin_token);
  if g.game <> 'wheel' then
    raise exception 'Este grupo não é de roleta';
  end if;
  latest := private.current_spin(g.id);
  if latest.id is null or latest.game is null
     or not exists (select 1 from public.wheel_options o where o.group_id = g.id and o.game = latest.game) then
    raise exception 'A roleta não caiu em um jogo do entramigos';
  end if;
  if latest.game = 'colors' and (select count(*) from public.participants where group_id = g.id) > 30 then
    raise exception 'O amigo das cores aceita até 30 participantes';
  end if;
  update public.groups set game = latest.game where id = g.id;
  if latest.game = 'colors' and p_colors is not null then
    perform private.replace_colors(g.id, p_colors);
  end if;
  perform private.notify_live(g.id, 'game');
end;
$$;

insert into private.game_stats as s (day, game, from_wheel)
select (g.created_at at time zone 'America/Sao_Paulo')::date, g.game, count(*)
from public.groups g
where g.game <> 'wheel'
  and not g.is_test
  and exists (select 1 from public.wheel_options o where o.group_id = g.id)
group by 1, 2
on conflict (day, game) do update set from_wheel = excluded.from_wheel;

create or replace function public.get_admin_deletions(p_days integer default 30)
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
    'existing', (select count(*) from public.groups where not is_test),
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
