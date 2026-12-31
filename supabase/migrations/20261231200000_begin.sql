-- The same as before, and it is another edition: the phones forget what they knew of the one before.
create or replace function public.game_restart(which uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update game.games g
  set state = '{}'::jsonb, version = g.version + 1, edition = g.edition + 1, clock = interval '0'
  where g.id = which and g.rehearsal;
  if found then
    delete from game.log l where l.game = which;
    delete from game.history h where h.game = which;
    delete from game.told t where t.game = which;
    perform realtime.send('{}'::jsonb, 'changed', 'game:' || which::text, true);
  end if;
end;
$$;

-- The rehearsal ends: everything starts again, the clock is the one of the wall and nobody moves it any more.
create function public.game_begin(which uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.game_restart(which);
  update game.games g set rehearsal = false where g.id = which;
$$;
revoke execute on function public.game_begin(uuid) from public, anon, authenticated;
grant execute on function public.game_begin(uuid) to service_role;
