create table private.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  group_id uuid references public.groups (id) on delete set null,
  game text check (game in ('secret', 'colors', 'wheel')),
  role text not null check (role in ('organizer', 'participant', 'visitor')),
  moment text not null check (moment in ('reveal', 'all_revealed', 'spin', 'footer')),
  author_hash text,
  rating smallint check (rating between 1 and 3),
  message text check (char_length(message) <= 1000),
  is_test boolean not null default false,
  read_at timestamptz
);

create unique index feedback_author_moment_idx on private.feedback (author_hash, moment) where author_hash is not null;
create index feedback_created_idx on private.feedback (created_at desc);

alter table private.feedback enable row level security;
revoke all on private.feedback from public, anon, authenticated;

create or replace function public.submit_feedback(
  p_moment text,
  p_token uuid default null,
  p_rating integer default null,
  p_message text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  msg text := nullif(trim(p_message), '');
  g public.groups;
  who text := 'visitor';
  author text;
begin
  if p_moment not in ('reveal', 'all_revealed', 'spin', 'footer') then
    raise exception 'Feedback inválido';
  end if;
  if p_rating is null and msg is null then
    raise exception 'Escolha uma nota ou escreva uma mensagem';
  end if;
  if p_rating is not null and p_rating not between 1 and 3 then
    raise exception 'Feedback inválido';
  end if;
  if char_length(msg) > 1000 then
    raise exception 'A mensagem pode ter no máximo 1000 caracteres';
  end if;

  perform private.throttle('feedback', 20, interval '1 hour');

  if p_token is not null then
    select gr.* into g from public.groups gr where gr.admin_token = p_token;
    if found then
      who := 'organizer';
    else
      select gr.* into g from public.participants p join public.groups gr on gr.id = p.group_id where p.access_token = p_token;
      if not found then
        raise exception 'Link inválido';
      end if;
      who := 'participant';
    end if;
    author := encode(extensions.digest(p_token::text || ':' || p_moment, 'sha256'), 'hex');
  elsif p_moment <> 'footer' then
    raise exception 'Feedback inválido';
  end if;

  if author is null then
    insert into private.feedback (game, role, moment, rating, message, is_test)
    values (null, who, p_moment, p_rating, msg, private.is_test_request());
    return;
  end if;

  insert into private.feedback as f (group_id, game, role, moment, author_hash, rating, message, is_test)
  values (g.id, g.game, who, p_moment, author, p_rating, msg, g.is_test or private.is_test_request())
  on conflict (author_hash, moment) where author_hash is not null do update
  set rating = coalesce(excluded.rating, f.rating),
      message = coalesce(excluded.message, f.message),
      updated_at = now(),
      read_at = case when excluded.message is not null then null else f.read_at end;
end;
$$;

revoke all on function public.submit_feedback(text, uuid, integer, text) from public;
grant execute on function public.submit_feedback(text, uuid, integer, text) to anon, authenticated;

create or replace function public.get_admin_feedback(p_days integer default 30, p_game text default null)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  days integer := least(greatest(coalesce(p_days, 30), 7), 365);
  since timestamptz := (private.today_br() - days + 1)::timestamp at time zone 'America/Sao_Paulo';
  prev_since timestamptz := (private.today_br() - days * 2 + 1)::timestamp at time zone 'America/Sao_Paulo';
begin
  perform private.require_admin();
  return json_build_object(
    'summary', coalesce((
      select json_agg(json_build_object('game', x.game, 'total', x.total, 'love', x.love, 'ok', x.ok, 'bad', x.bad, 'messages', x.messages))
      from (
        select
          coalesce(f.game, 'site') as game,
          count(*) as total,
          count(*) filter (where f.rating = 3) as love,
          count(*) filter (where f.rating = 2) as ok,
          count(*) filter (where f.rating = 1) as bad,
          count(*) filter (where f.message is not null) as messages
        from private.feedback f
        where not f.is_test and f.created_at >= since
        group by 1
      ) x
    ), '[]'::json),
    'previous', (
      select json_build_object(
        'total', count(*) filter (where rating is not null),
        'love', count(*) filter (where rating = 3)
      )
      from private.feedback
      where not is_test and created_at >= prev_since and created_at < since
    ),
    'unread', (select count(*) from private.feedback where not is_test and message is not null and read_at is null),
    'messages', coalesce((
      select json_agg(json_build_object(
        'id', m.id,
        'at', m.updated_at,
        'game', m.game,
        'role', m.role,
        'moment', m.moment,
        'rating', m.rating,
        'message', m.message,
        'group', m.group_name,
        'read', m.read_at is not null
      ) order by m.read_at is not null, m.updated_at desc)
      from (
        select f.*, gr.name as group_name
        from private.feedback f
        left join public.groups gr on gr.id = f.group_id
        where not f.is_test
          and f.message is not null
          and (p_game is null or coalesce(f.game, 'site') = p_game)
        order by f.read_at is not null, f.updated_at desc
        limit 50
      ) m
    ), '[]'::json)
  );
end;
$$;

revoke all on function public.get_admin_feedback(integer, text) from public, anon, authenticated;
grant execute on function public.get_admin_feedback(integer, text) to authenticated;

create or replace function public.admin_mark_feedback_read(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update private.feedback set read_at = now() where id = any(p_ids) and read_at is null;
end;
$$;

revoke all on function public.admin_mark_feedback_read(uuid[]) from public, anon, authenticated;
grant execute on function public.admin_mark_feedback_read(uuid[]) to authenticated;
