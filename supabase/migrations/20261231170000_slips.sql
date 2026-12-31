-- What breaks in the phones, and in the server, whose own log forgets in a day.
create table game.slips (
  id bigint generated always as identity primary key,
  -- Without them it is something of the server.
  game uuid references game.games on delete cascade,
  player text,
  what text not null,
  build text not null,
  phone text not null,
  at timestamptz not null default now()
);
create index slips_of_a_member on game.slips (game, player, at);
alter table game.slips enable row level security;

-- One that breaks again and again does not fill the table.
create function public.game_slip(which uuid, who text, what text, build text, phone text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from game.slips s where s.at < now() - interval '90 days';
  insert into game.slips (game, player, what, build, phone)
  select which, who, game_slip.what, game_slip.build, game_slip.phone
  where (
    select count(*) from game.slips s
    where s.game is not distinct from which and s.player is not distinct from who
      and s.at > now() - interval '1 day'
  ) < 50;
$$;
revoke execute on function public.game_slip(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.game_slip(uuid, text, text, text, text) to service_role;

-- The same as before, and also the days when something that was closed can be opened, even a year later.
create or replace function public.game_awake()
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
      'now', floor(extract(epoch from t.moment) * 1000)::bigint,
      'content', g.content,
      'seal', (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'game_seal'),
      'bell', (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'game_bell')
    )),
    '[]'::jsonb
  )
  from game.games g
  cross join lateral (select clock_timestamp() + g.clock as moment) t
  where exists (select 1 from game.phones p where p.game = g.id)
    and (
      t.moment between (g.content #>> '{stages,0,date}')::date - 1
        and (g.content #>> '{stages,-1,date}')::date + 2
      or exists (
        select 1
        from jsonb_path_query(g.content, '$.stages[*].challenges[*].unlocks') u
        where t.moment between (u #>> '{}')::timestamptz and (u #>> '{}')::timestamptz + interval '4 days'
      )
    );
$$;
