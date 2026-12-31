-- One row holds a whole game. Only the server touches it, through the functions of below: the tables are
-- in a schema that the API does not serve, and nobody else has any permission over them.

create schema if not exists game;
revoke all on schema game from public;

create table game.games (
  id uuid primary key default gen_random_uuid(),
  content jsonb not null,
  -- Grows with each change of the content, so that whoever keeps it in memory knows that it is old.
  edition integer not null default 1,
  state jsonb not null default '{}'::jsonb,
  version bigint not null default 0,
  -- A rehearsal can move its clock. The real trip cannot.
  rehearsal boolean not null default false,
  clock interval not null default interval '0',
  created_at timestamptz not null default now(),
  constraint only_rehearsals_move_the_clock check (rehearsal or clock = interval '0')
);

create table game.members (
  game uuid not null references game.games on delete cascade,
  player text not null,
  -- Empty until they come in for the first time.
  account uuid unique references auth.users on delete set null,
  primary key (game, player)
);

-- Links and codes to come in. What is stored is their trace, so reading this table opens nothing.
create table game.invites (
  secret text primary key,
  game uuid not null,
  player text not null,
  until timestamptz not null,
  created_at timestamptz not null default now(),
  foreign key (game, player) references game.members on delete cascade
);
create index invites_of_a_member on game.invites (game, player);

create table game.failures (
  id bigint generated always as identity primary key,
  at timestamptz not null default now()
);
create index failures_in_time on game.failures (at);

-- Who did what, to understand what happened if something goes wrong.
create table game.log (
  id bigint generated always as identity primary key,
  game uuid not null references game.games on delete cascade,
  version bigint not null,
  player text not null,
  did jsonb not null,
  at timestamptz not null default now()
);
create index log_of_a_game on game.log (game, version);

-- The last states, to go back if a change breaks the game.
create table game.history (
  game uuid not null references game.games on delete cascade,
  version bigint not null,
  state jsonb not null,
  at timestamptz not null default now(),
  primary key (game, version)
);

alter table game.games enable row level security;
alter table game.members enable row level security;
alter table game.invites enable row level security;
alter table game.failures enable row level security;
alter table game.log enable row level security;
alter table game.history enable row level security;

-- The game of an account, exactly as it is now. The content only travels when it is not known yet.
create function public.game_read(who uuid, known_game uuid default null, known_edition integer default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'game', g.id,
    'player', m.player,
    'version', g.version,
    'edition', g.edition,
    'state', g.state,
    'rehearsal', g.rehearsal,
    'now', floor(extract(epoch from clock_timestamp() + g.clock) * 1000)::bigint,
    'content', case when k.is_known then null else g.content end,
    'seal', case when k.is_known then null else (
      select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'game_seal'
    ) end
  )
  from game.members m
  join game.games g on g.id = m.game
  cross join lateral (
    select coalesce(g.id = known_game and g.edition = known_edition, false) as is_known
  ) k
  where m.account = who;
$$;

-- Writes only if nobody has written since it was read. Then tells the other phones to look again.
create function public.game_write(which uuid, seen bigint, next jsonb, who text, did jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  before jsonb;
begin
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

create function public.game_invite(which uuid, who text, secret text, until timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from game.invites i where i.until < now();
  insert into game.invites (secret, game, player, until) values (secret, which, who, until);
$$;

-- Uses up a link or a code. With many failures in a short time it stops looking, so nobody can try them all.
create function public.game_redeem(secret text)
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
  return (
    select jsonb_build_object('game', m.game, 'player', m.player, 'user', m.account)
    from game.members m
    where m.game = found_invite.game and m.player = found_invite.player
  );
end;
$$;

create function public.game_admit(which uuid, who text, account uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update game.members m set account = game_admit.account where m.game = which and m.player = who;
$$;

create function public.game_set_clock(which uuid, moment timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  update game.games g set clock = moment - clock_timestamp() where g.id = which and g.rehearsal;
$$;

create function public.game_restart(which uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update game.games g
  set state = '{}'::jsonb, version = g.version + 1, clock = interval '0'
  where g.id = which and g.rehearsal;
  if found then
    delete from game.log l where l.game = which;
    delete from game.history h where h.game = which;
    perform realtime.send('{}'::jsonb, 'changed', 'game:' || which::text, true);
  end if;
end;
$$;

-- By default anybody can call a new function. These ones, only the server.
revoke execute on function
  public.game_read(uuid, uuid, integer),
  public.game_write(uuid, bigint, jsonb, text, jsonb),
  public.game_invite(uuid, text, text, timestamptz),
  public.game_redeem(text),
  public.game_admit(uuid, text, uuid),
  public.game_set_clock(uuid, timestamptz),
  public.game_restart(uuid)
from public, anon, authenticated;
grant execute on function
  public.game_read(uuid, uuid, integer),
  public.game_write(uuid, bigint, jsonb, text, jsonb),
  public.game_invite(uuid, text, text, timestamptz),
  public.game_redeem(text),
  public.game_admit(uuid, text, uuid),
  public.game_set_clock(uuid, timestamptz),
  public.game_restart(uuid)
to service_role;

-- A phone can only listen to its own game, and cannot send anything. What it hears is empty: it has to ask.
create function game.is_mine(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from game.members m
    where m.account = (select auth.uid()) and topic = 'game:' || m.game::text
  );
$$;
revoke execute on function game.is_mine(text) from public, anon;
grant usage on schema game to authenticated;
grant execute on function game.is_mine(text) to authenticated;

create policy "players hear their own game" on realtime.messages
for select to authenticated
using (extension = 'broadcast' and (select game.is_mine((select realtime.topic()))));

-- The files. Without policies nobody reaches them: every address is signed by the server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 52428800, array['image/jpeg', 'video/mp4', 'video/quicktime']);
