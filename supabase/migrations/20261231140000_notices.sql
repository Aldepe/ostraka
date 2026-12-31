-- The phones that want to be told things while nobody looks at them, and what they have already been told.
create table game.phones (
  -- Where their push service listens. It is a secret, like the keys that go with it.
  address text primary key,
  keys jsonb not null,
  game uuid not null,
  player text not null,
  created_at timestamptz not null default now(),
  foreign key (game, player) references game.members on delete cascade
);
create index phones_of_a_member on game.phones (game, player);

create table game.told (
  game uuid not null,
  player text not null,
  what text not null,
  at timestamptz not null default now(),
  primary key (game, player, what),
  foreign key (game, player) references game.members on delete cascade
);

alter table game.phones enable row level security;
alter table game.told enable row level security;

-- What the notices are signed with. The first one stays for ever: with another one, every phone would have to
-- be asked again.
create function public.game_bell(made text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('game_bell'));
  if not exists (select 1 from vault.secrets s where s.name = 'game_bell') then
    perform vault.create_secret(made, 'game_bell', 'Signs the notices for the phones');
  end if;
  return (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'game_bell');
end;
$$;

-- True when that phone was not known. Nobody has more than a few: the oldest ones are probably gone.
create function public.game_hear(which uuid, who text, place text, secrets jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_new boolean;
begin
  insert into game.phones as p (address, keys, game, player)
  values (place, secrets, which, who)
  on conflict (address) do update
  set keys = excluded.keys, game = excluded.game, player = excluded.player
  returning p.xmax = 0 into is_new;
  delete from game.phones p
  where p.game = which and p.player = who and p.address not in (
    select q.address from game.phones q
    where q.game = which and q.player = who
    order by q.created_at desc limit 5
  );
  return is_new;
end;
$$;

create function public.game_forget(place text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from game.phones p where p.address = place;
$$;

-- Notes what is going to be told, and answers with the phones of whoever did not know some of it.
create function public.game_tell(which uuid, news jsonb)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  with fresh as (
    insert into game.told (game, player, what)
    select which, n ->> 'player', i
    from jsonb_array_elements(news) n, jsonb_array_elements_text(n -> 'ids') i
    on conflict do nothing
    returning player
  )
  select coalesce(
    jsonb_agg(jsonb_build_object('player', p.player, 'address', p.address, 'keys', p.keys)),
    '[]'::jsonb
  )
  from game.phones p
  where p.game = which and p.player in (select f.player from fresh f);
$$;

-- The games of these days that have some phone to tell. The rest of the year it answers nothing.
create function public.game_awake()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'game', g.id,
      'version', g.version,
      'edition', g.edition,
      'state', g.state,
      'rehearsal', g.rehearsal,
      'now', floor(extract(epoch from clock_timestamp() + g.clock) * 1000)::bigint,
      'content', g.content,
      'seal', (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'game_seal'),
      'bell', (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'game_bell')
    )),
    '[]'::jsonb
  )
  from game.games g
  where exists (select 1 from game.phones p where p.game = g.id)
    and clock_timestamp() + g.clock
      between (g.content #>> '{stages,0,date}')::date - 1 and (g.content #>> '{stages,-1,date}')::date + 2;
$$;

-- The same as before, with the bell.
create or replace function public.game_read(who uuid, known_game uuid default null, known_edition integer default null)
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
    ) end,
    'bell', case when k.is_known then null else (
      select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'game_bell'
    ) end
  )
  from game.members m
  join game.games g on g.id = m.game
  cross join lateral (
    select coalesce(g.id = known_game and g.edition = known_edition, false) as is_known
  ) k
  where m.account = who;
$$;

-- The same as before. When the clock of a rehearsal moves, everything is told again.
create or replace function public.game_set_clock(which uuid, moment timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from game.told t using game.games g where g.id = which and g.rehearsal and t.game = g.id;
  update game.games g set clock = moment - clock_timestamp() where g.id = which and g.rehearsal;
$$;

create or replace function public.game_restart(which uuid)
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
    delete from game.told t where t.game = which;
    perform realtime.send('{}'::jsonb, 'changed', 'game:' || which::text, true);
  end if;
end;
$$;

-- The same as before. The phones of whoever leaves are not told anything else.
create or replace function public.game_leave(which uuid, who text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from game.invites i where i.game = which and i.player = who;
  delete from game.phones p where p.game = which and p.player = who;
  update game.members m set account = null where m.game = which and m.player = who;
$$;

-- Only the server.
revoke execute on function
  public.game_bell(text),
  public.game_hear(uuid, text, text, jsonb),
  public.game_forget(text),
  public.game_tell(uuid, jsonb),
  public.game_awake()
from public, anon, authenticated;
grant execute on function
  public.game_bell(text),
  public.game_hear(uuid, text, text, jsonb),
  public.game_forget(text),
  public.game_tell(uuid, jsonb),
  public.game_awake()
to service_role;

-- The clock: every five minutes it asks the server to look at the hour. Each project has its own address, so
-- it is started once by hand: select game.wind('https://….supabase.co/functions/v1/game');
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
create extension if not exists pg_net with schema extensions;

create function game.wind(address text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform cron.schedule(
    'game-clock', '*/5 * * * *',
    format('select net.http_get(%L, timeout_milliseconds := 10000)', address)
  );
  -- Each turn leaves a line written, and nobody needs them after some days.
  perform cron.schedule(
    'game-clock-sweep', '30 3 * * *',
    'delete from cron.job_run_details where end_time < now() - interval ''3 days'''
  );
end;
$$;
revoke execute on function game.wind(text) from public, anon, authenticated;
