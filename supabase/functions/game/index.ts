import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import type { Phone } from '../_shared/game/phone.ts';
import type { State } from '../_shared/game/state.ts';
import { ring } from '../_shared/push.ts';
import { enter, fill, Server, type Answer, type Deps, type Seat } from '../_shared/server.ts';

declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void };

const BUCKET = 'media';
const HOUR = 3600;
const LARGEST = 400_000;
/** The hour is not looked at more often than this, whoever asks. */
const REST = 30_000;
const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
  'X-Content-Type-Options': 'nosniff',
};

const DAY = {
  'Content-Type': 'text/calendar; charset=utf-8',
  'Content-Disposition': 'inline; filename="ostraka.ics"',
};

const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', keys['default'], {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Calls one of the functions that only the server can call. */
async function call<T>(name: string, values: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.rpc(name, values);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data as T;
}

const deps: Deps = {
  random: Math.random,
  later: (work) =>
    EdgeRuntime.waitUntil(work.catch((error: unknown) => console.error('Afterwards:', error))),
  // The contact that the push services ask for is the server itself.
  ring: (phone, text, bell) => ring(phone, text, bell, Deno.env.get('SUPABASE_URL') ?? ''),
  table: {
    read: (user, known) =>
      call<Seat | null>('game_read', {
        who: user,
        known_game: known?.game ?? null,
        known_edition: known?.edition ?? null,
      }),
    write: (seat: Seat, state: State, did) =>
      call<boolean>('game_write', {
        which: seat.game,
        seen: seat.version,
        next: state,
        who: seat.player,
        did: did.do === 'act' ? did.action : { do: did.do },
      }),
    invite: (game, player, hash, until) =>
      call('game_invite', { which: game, who: player, secret: hash, until: new Date(until) }),
    redeem: (hash) => call('game_redeem', { secret: hash }),
    fill: (game, content, seal, state) =>
      call('game_fill', { which: game, what: content, seal, copy: state }),
    leave: (game, player) => call('game_leave', { which: game, who: player }),
    admit: (game, player, user) => call('game_admit', { which: game, who: player, account: user }),
    setClock: (game, at) => call('game_set_clock', { which: game, moment: new Date(at) }),
    restart: (game) => call('game_restart', { which: game }),
    begin: (game) => call('game_begin', { which: game }),
    bell: (made) => call<string>('game_bell', { made }),
    hear: (game, player, { address, keys }) =>
      call<boolean>('game_hear', { which: game, who: player, place: address, secrets: keys }),
    forget: (address) => call('game_forget', { place: address }),
    tell: (game, news) => call<(Phone & { player: string })[]>('game_tell', { which: game, news }),
    awake: () => call<Omit<Seat, 'player'>[]>('game_awake', {}),
    slip: (game, player, { what, build, phone }) =>
      call('game_slip', { which: game, who: player, what, build, phone }),
  },
  store: {
    async sign(paths) {
      if (paths.length === 0) return {};
      const { data, error } = await admin.storage.from(BUCKET).createSignedUrls(paths, HOUR);
      if (error) throw error;
      return Object.fromEntries(
        data.flatMap(({ path, signedUrl }) => (path && signedUrl ? [[path, signedUrl]] : [])),
      );
    },
    async ticket(path) {
      // Sending again a file that arrived without its answer has to be possible.
      const { data, error } = await admin.storage
        .from(BUCKET)
        .createSignedUploadUrl(path, { upsert: true });
      if (error) throw error;
      return data.token;
    },
    async remove(paths) {
      const { error } = await admin.storage.from(BUCKET).remove(paths);
      if (error) throw error;
    },
  },
  accounts: {
    async create() {
      // Nobody writes to these addresses: an account needs one, and people get in with their link.
      const email = `${crypto.randomUUID()}@players.invalid`;
      const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
      if (error) throw error;
      return data.user.id;
    },
    async pass(user) {
      const found = await admin.auth.admin.getUserById(user);
      if (found.error) throw found.error;
      const { data, error } = await admin.auth.admin.generateLink({
        type: 'magiclink',
        email: found.data.user.email ?? '',
      });
      if (error) throw error;
      return data.properties.hashed_token;
    },
    async remove(user) {
      const { error } = await admin.auth.admin.deleteUser(user);
      if (error) throw error;
    },
  },
};

const server = new Server(deps);
let lookedAt = 0;

async function answer(request: Request): Promise<Answer> {
  const text = await request.text();
  if (text.length > LARGEST) return { status: 413, body: { problem: 'bad_request' } };
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { status: 400, body: { problem: 'bad_request' } };
  }
  if (typeof body === 'object' && body !== null && 'do' in body) {
    if (body.do === 'enter') return enter('secret' in body ? body.secret : undefined, deps);
    if (body.do === 'fill') return fill(body, deps);
  }
  const token = /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '')?.[1];
  const claims = token ? (await admin.auth.getClaims(token)).data?.claims : null;
  if (!claims || claims.role !== 'authenticated')
    return { status: 401, body: { problem: 'no_seat' } };
  return server.handle(claims.sub, body);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS });
  // For whoever watches from outside. It goes to the database, so it also keeps the project awake.
  if (request.method === 'GET') {
    // The calendar of a phone asks for this one, and it does not know who is playing: the note says it all.
    const note = new URL(request.url).searchParams.get('note');
    if (note !== null) {
      const day = await server.calendar(note).catch(() => null);
      return new Response(day ?? '', { status: day ? 200 : 404, headers: { ...HEADERS, ...DAY } });
    }
    const isUp = await call<boolean>('game_pulse', {}).catch(() => false);
    // It is also what the clock of the database calls every few minutes, to tell what has just opened.
    if (isUp && Date.now() - lookedAt > REST) {
      lookedAt = Date.now();
      deps.later(server.round());
    }
    return new Response(JSON.stringify({ up: isUp }), {
      status: isUp ? 200 : 503,
      headers: HEADERS,
    });
  }
  if (request.method !== 'POST') return new Response('{}', { status: 405, headers: HEADERS });
  try {
    const { status, body } = await answer(request);
    return new Response(JSON.stringify(body), { status, headers: HEADERS });
  } catch (error) {
    if (error instanceof Error && error.message.includes('too_many')) {
      return new Response('{"problem":"too_many"}', { status: 429, headers: HEADERS });
    }
    // The reason stays here. The phone only needs to know that it has to try again. The log of the server
    // forgets in a day, so it is also written down.
    const what = error instanceof Error ? (error.stack ?? error.message) : String(error);
    console.error(what);
    deps.later(deps.table.slip(null, null, { what: what.slice(0, 2000), build: '', phone: '' }));
    return new Response('{}', { status: 500, headers: HEADERS });
  }
});
