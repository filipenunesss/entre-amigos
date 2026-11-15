create function public.ping()
returns text
language sql
stable
set search_path = ''
as $$
  select 'ok'
$$;

revoke all on function public.ping() from public, anon, authenticated;
grant execute on function public.ping() to anon;
