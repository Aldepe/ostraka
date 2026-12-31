-- The content arrives through the server, with a key of one use that is made here by hand. An invite
-- without a player is that key.
alter table game.invites alter column player drop not null;

create function public.game_fill(which uuid, what jsonb, seal text, copy jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  kept uuid;
begin
  update game.games g
  set content = what, edition = g.edition + 1,
    state = coalesce(copy, g.state),
    version = case when copy is null then g.version else g.version + 1 end
  where g.id = which;
  insert into game.members (game, player)
  select which, p.value ->> 'key' from jsonb_array_elements(what -> 'players') p
  on conflict do nothing;
  if seal is not null then
    select s.id into kept from vault.secrets s where s.name = 'game_seal';
    if kept is null then
      perform vault.create_secret(seal, 'game_seal', 'Opens what the content of the game has sealed');
    else
      perform vault.update_secret(kept, seal);
    end if;
  end if;
  perform realtime.send('{}'::jsonb, 'changed', 'game:' || which::text, true);
end;
$$;
revoke execute on function public.game_fill(uuid, jsonb, text, jsonb) from public, anon, authenticated;
grant execute on function public.game_fill(uuid, jsonb, text, jsonb) to service_role;

create or replace function public.game_redeem(secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_invite game.invites;
begin
  if (select count(*) from game.failures f where f.at > now() - interval '10 minutes') >= 30 then
    return to_jsonb('too_many'::text);
  end if;
  delete from game.invites i where i.secret = game_redeem.secret and i.until > now()
  returning * into found_invite;
  if found_invite.secret is null then
    insert into game.failures default values;
    delete from game.failures f where f.at < now() - interval '1 day';
    return null;
  end if;
  return jsonb_build_object(
    'game', found_invite.game,
    'player', found_invite.player,
    'user', (
      select m.account from game.members m
      where m.game = found_invite.game and m.player = found_invite.player
    )
  );
end;
$$;

create function public.game_leave(which uuid, who text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from game.invites i where i.game = which and i.player = who;
  update game.members m set account = null where m.game = which and m.player = who;
$$;
revoke execute on function public.game_leave(uuid, text) from public, anon, authenticated;
grant execute on function public.game_leave(uuid, text) to service_role;

create function public.game_pulse()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from game.games);
$$;
revoke execute on function public.game_pulse() from public, anon, authenticated;
grant execute on function public.game_pulse() to service_role;

-- The same as before, with a limit for each player: nobody does a hundred things in a minute by hand.
create or replace function public.game_write(which uuid, seen bigint, next jsonb, who text, did jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  before jsonb;
begin
  if (
    select count(*) from game.log l
    where l.game = which and l.player = who and l.at > now() - interval '1 minute'
  ) >= 100 then
    raise exception 'too_many';
  end if;
  select g.state into before from game.games g where g.id = which and g.version = seen for update;
  if not found then
    return false;
  end if;
  update game.games g set state = next, version = seen + 1 where g.id = which;
  insert into game.history (game, version, state) values (which, seen, before);
  delete from game.history h where h.game = which and h.version < seen - 300;
  insert into game.log (game, version, player, did) values (which, seen + 1, who, did);
  perform realtime.send('{}'::jsonb, 'changed', 'game:' || which::text, true);
  return true;
end;
$$;
