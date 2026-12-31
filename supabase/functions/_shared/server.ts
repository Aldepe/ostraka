import { makeBell, publicPart } from './bell.ts';
import { act, Refused, type Reason } from './game/act.ts';
import { instant } from './game/clock.ts';
import { eventFile } from './game/calendar.ts';
import { check } from './game/check.ts';
import type { Content } from './game/content.ts';
import { newsOf, type News } from './game/news.ts';
import type { Phone } from './game/phone.ts';
import { modelFile, modelsOf } from './game/plan.ts';
import { settle } from './game/settle.ts';
import { emptyState, filesOf, type State } from './game/state.ts';
import { entriesIn, lettersIn, view, type View } from './game/view.ts';
import { noteFor, readNote } from './note.ts';
import { HELLO, noticeOf, slipOf, type Notice } from './notices.ts';
import { readRequest, type Request, type Slip } from './request.ts';
import { unseal } from './seal.ts';

/** Where somebody sits: their game as it is right now, and who they are in it. */
export interface Seat {
  game: string;
  player: string;
  version: number;
  edition: number;
  /** Missing when it is the edition that was already known. */
  content: Content | null;
  /** Opens what the content has sealed. It comes with it. */
  seal: string | null;
  /** What the notices are signed with, if it has been made. It comes with the content too. */
  bell: string | null;
  state: Partial<State>;
  rehearsal: boolean;
  now: number;
}

/** The database. */
export interface Table {
  read(user: string, known: { game: string; edition: number } | null): Promise<Seat | null>;
  /** False when somebody else wrote first. */
  write(seat: Seat, state: State, did: Request): Promise<boolean>;
  invite(game: string, player: string, hash: string, until: number): Promise<void>;
  /** Uses up a link or a code. One without a player is the key to fill the game. */
  redeem(
    hash: string,
  ): Promise<{ game: string; player: string | null; user: string | null } | 'too_many' | null>;
  /** With a state, the game goes back to how it was in a copy. */
  fill(game: string, content: Content, seal: string | null, state: State | null): Promise<void>;
  admit(game: string, player: string, user: string): Promise<void>;
  leave(game: string, player: string): Promise<void>;
  setClock(game: string, at: number): Promise<void>;
  restart(game: string): Promise<void>;
  /** The rehearsal ends: the game starts again, and from now on its clock is the one of the wall. */
  begin(game: string): Promise<void>;
  /** Keeps the first bell that it is given, and always answers with that one. */
  bell(made: string): Promise<string>;
  /** Notes the phone of somebody. True when it was not known. */
  hear(game: string, player: string, phone: Phone): Promise<boolean>;
  forget(address: string): Promise<void>;
  /** Notes what is going to be told, and answers with the phones of whoever did not know some of it. */
  tell(game: string, news: Pick<News, 'player' | 'ids'>[]): Promise<(Phone & { player: string })[]>;
  /** Notes something that has broken: in the phone of somebody, or here when it is nobody's. */
  slip(game: string | null, player: string | null, slip: Slip): Promise<void>;
  /** The games of these days that have some phone to tell. */
  awake(): Promise<Omit<Seat, 'player'>[]>;
}

/** The files. */
export interface Store {
  /** Addresses that work for an hour. */
  sign(paths: string[]): Promise<Record<string, string>>;
  /** Leave to write one file, once. */
  ticket(path: string): Promise<string>;
  remove(paths: string[]): Promise<void>;
}

/** The accounts. */
export interface Accounts {
  create(): Promise<string>;
  /** Something that the phone changes for a session. */
  pass(user: string): Promise<string>;
  remove(user: string): Promise<void>;
}

export interface Deps {
  table: Table;
  store: Store;
  accounts: Accounts;
  random: () => number;
  /** Sends a text to a phone and says what its push service answered. */
  ring(phone: Phone, text: string, bell: JsonWebKey): Promise<number>;
  /** Goes on with something once the phone that asked has its answer. */
  later(work: Promise<void>): void;
}

export interface Answer {
  status: number;
  body: {
    view?: View;
    refused?: Reason;
    problem?: 'bad_request' | 'no_seat' | 'no_link' | 'too_many' | 'busy';
    media?: Record<string, string>;
    tickets?: { path: string; ticket: string }[];
    code?: string;
    until?: number;
    link?: string;
    pass?: string;
    faults?: string[];
    left?: boolean;
    heard?: boolean;
    noted?: boolean;
    copy?: { content: Content; state: State; files: Record<string, string> };
  };
}

const MINUTE = 60_000;
const CODE_LASTS = 10 * MINUTE;
const LINK_LASTS = 60 * 24 * 60 * MINUTE;
const TRIES = 6;
/** The phone has gone, or it was waiting for another bell. */
const GONE = [403, 404, 410];

const ok = (body: Answer['body']): Answer => ({ status: 200, body });
const wrong = (status: number, problem: NonNullable<Answer['body']['problem']>): Answer => ({
  status,
  body: { problem },
});

const isSecret = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w-]{8,64}$/.test(value);

export async function hashOf(secret: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function randomLink(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_');
}

function randomCode(): string {
  const [number] = crypto.getRandomValues(new Uint32Array(1));
  return String(number % 100_000_000).padStart(8, '0');
}

/** Changes a personal link, or a code, for a pass to start a session. The account is made the first time. */
export async function enter(secret: unknown, { table, accounts }: Deps): Promise<Answer> {
  if (!isSecret(secret)) return wrong(400, 'bad_request');
  const seat = await table.redeem(await hashOf(secret));
  if (seat === 'too_many') return wrong(429, 'too_many');
  if (!seat?.player) return wrong(404, 'no_link');
  let user = seat.user;
  if (!user) {
    user = await accounts.create();
    await table.admit(seat.game, seat.player, user);
  }
  return ok({ pass: await accounts.pass(user) });
}

/**
 * Puts the content of a game. It needs a key of one use that only whoever owns the database can make, and
 * nothing is stored if something in the content is wrong. The answer has the leave to send its pictures.
 */
export async function fill(
  body: { secret?: unknown; content?: unknown; seal?: unknown; state?: unknown },
  { table, store }: Deps,
): Promise<Answer> {
  const { secret, content, seal, state } = body;
  if (!isSecret(secret) || typeof content !== 'object' || content === null) {
    return wrong(400, 'bad_request');
  }
  if (seal !== null && typeof seal !== 'string') return wrong(400, 'bad_request');
  const seat = await table.redeem(await hashOf(secret));
  if (seat === 'too_many') return wrong(429, 'too_many');
  if (!seat || seat.player) return wrong(404, 'no_link');
  const read = content as Content;
  const faults = check(seal ? await unseal(read, seal) : read);
  if (faults.length > 0) return { status: 422, body: { faults } };
  const isCopy = typeof state === 'object' && state !== null;
  await table.fill(seat.game, read, seal, isCopy ? { ...emptyState(), ...state } : null);
  return ok({ tickets: await ticketsFor(store, modelsOf(read)) });
}

const ticketsFor = (store: Store, paths: string[]) =>
  Promise.all(paths.map(async (path) => ({ path, ticket: await store.ticket(path) })));

/** Everything else that a phone asks for, once it is known whose it is. */
export class Server {
  /** The content does not change during the game, so it is not read again each time. */
  private known: { game: string; edition: number; content: Content; bell: JsonWebKey } | null =
    null;
  private readonly deps: Deps;

  constructor(deps: Deps) {
    this.deps = deps;
  }

  async handle(user: string, body: unknown): Promise<Answer> {
    const request = readRequest(body);
    if (!request) return wrong(400, 'bad_request');
    // Two phones can arrive at the same time. The one that writes second starts again from what the first left.
    for (let i = 0; i < TRIES; i++) {
      const seat = await this.deps.table.read(user, this.known);
      if (!seat) return wrong(403, 'no_seat');
      const { content, bell } = await this.open(seat);
      try {
        const answer = await this.answer(user, seat, content, bell, request);
        if (answer) return answer;
      } catch (error) {
        if (error instanceof Refused) return { status: 422, body: { refused: error.code } };
        throw error;
      }
    }
    return wrong(409, 'busy');
  }

  private async open(seat: Omit<Seat, 'player'>): Promise<{ content: Content; bell: JsonWebKey }> {
    if (seat.content) {
      // In a rehearsal somebody moves the clock to see how the app works, and would spoil what is sealed.
      const key = seat.rehearsal ? null : seat.seal;
      const content = key ? await unseal(seat.content, key) : seat.content;
      const bell = seat.bell ? (JSON.parse(seat.bell) as JsonWebKey) : await this.bell();
      this.known = { game: seat.game, edition: seat.edition, content, bell };
    }
    if (!this.known) throw new Error('The game has no content.');
    return this.known;
  }

  /** The first time that somebody asks for it, it is made. */
  private async bell(): Promise<JsonWebKey> {
    const made = JSON.stringify(await makeBell());
    return JSON.parse(await this.deps.table.bell(made)) as JsonWebKey;
  }

  /** The day of a note as a calendar reads it, or null when this server has not written it. */
  async calendar(note: string): Promise<string | null> {
    const memo = await readNote(note, this.known?.bell ?? (await this.bell()));
    return memo && eventFile(memo, Date.now());
  }

  /** Looks at the hour of every game. Somebody has to call it every few minutes. */
  async round(): Promise<void> {
    for (const seat of await this.deps.table.awake()) {
      const { content, bell } = await this.open(seat);
      await this.tell(
        seat.game,
        bell,
        newsOf(content, { ...emptyState(), ...seat.state }, seat.now),
      );
    }
  }

  /** Tells the phones what they do not know yet. Whoever has just done it is already looking. */
  private async tell(game: string, bell: JsonWebKey, news: News[], author?: string): Promise<void> {
    if (news.length === 0) return;
    const phones = await this.deps.table.tell(
      game,
      news.map(({ player, ids }) => ({ player, ids })),
    );
    await Promise.all(
      phones.map(async (phone) => {
        const own = news.find((one) => one.player === phone.player);
        if (own && phone.player !== author) await this.ring(phone, noticeOf(own), bell);
      }),
    );
  }

  /** Whoever looks after the game is told once a day of each thing that breaks in the phone of another one. */
  private async alert(seat: Seat, content: Content, bell: JsonWebKey, what: string): Promise<void> {
    const host = content.players.find((one) => one.host);
    if (!host || host.key === seat.player) return;
    const kind = await hashOf(what.split('\n')[0].replace(/\d+/g, ''));
    const day = new Date(seat.now).toISOString().slice(0, 10);
    const news = [{ player: host.key, ids: [`slip/${day}/${kind.slice(0, 12)}`] }];
    const name = content.players.find((one) => one.key === seat.player)?.name ?? '';
    for (const phone of await this.deps.table.tell(seat.game, news)) {
      await this.ring(phone, slipOf(name, what), bell);
    }
  }

  /** A phone that cannot be told does not stop the others. */
  private async ring(phone: Phone, notification: Notice, bell: JsonWebKey): Promise<void> {
    try {
      const status = await this.deps.ring(phone, JSON.stringify({ notification }), bell);
      if (GONE.includes(status)) await this.deps.table.forget(phone.address);
      else if (status >= 300) console.error(`A push service said ${status}.`);
    } catch (error) {
      console.error('A phone could not be told.', error instanceof Error ? error.name : '');
    }
  }

  /** Null when somebody else wrote in the middle and everything has to be looked at again. */
  private async answer(
    user: string,
    seat: Seat,
    content: Content,
    bell: JsonWebKey,
    request: Request,
  ): Promise<Answer | null> {
    const { table, store, random } = this.deps;
    const before: State = { ...emptyState(), ...seat.state };
    const settled = settle(content, before, seat.now, random);
    const look = async (state: State) => {
      const seen = view(content, state, seat.player, seat.now);
      for (const { slot, memo } of lettersIn(seen, content.zone)) {
        slot.note = await noteFor(memo, bell);
      }
      return ok({
        view: {
          ...seen,
          rehearsal: seat.rehearsal,
          edition: seat.edition,
          channel: `game:${seat.game}`,
          bell: publicPart(bell),
        },
      });
    };

    switch (request.do) {
      case 'view':
        if (settled !== before && !(await table.write(seat, settled, request))) return null;
        return look(settled);

      case 'act': {
        const after = act(content, settled, seat.player, request.action, seat.now);
        if (after === before) return look(after);
        if (!(await table.write(seat, after, request))) return null;
        await this.clean(after, seat);
        // Only when this has opened something: most of what is done is not news.
        const known = JSON.stringify(newsOf(content, settled, seat.now));
        const news = newsOf(content, after, seat.now);
        if (JSON.stringify(news) !== known) {
          this.deps.later(this.tell(seat.game, bell, news, seat.player));
        }
        return look(after);
      }

      case 'bell':
        if (await table.hear(seat.game, seat.player, request.phone)) {
          this.deps.later(this.ring(request.phone, HELLO, bell));
        }
        return ok({ heard: true });

      case 'slip':
        await table.slip(seat.game, seat.player, request.slip);
        this.deps.later(this.alert(seat, content, bell, request.slip.what));
        return ok({ noted: true });

      case 'quiet':
        await table.forget(request.address);
        return ok({ heard: false });

      case 'media': {
        if (settled !== before && !(await table.write(seat, settled, request))) return null;
        const open = entriesIn(view(content, settled, seat.player, seat.now));
        const wanted = request.entries.filter(({ id }) => open.has(id));
        const paths = new Map(
          wanted.map(({ id, size }) => {
            const entry = settled.entries[id];
            return [`${id}/${size}`, entry ? filesOf(entry)[size] : modelFile(id)];
          }),
        );
        const signed = await store.sign([...new Set(paths.values())]);
        return ok({
          media: Object.fromEntries(
            [...paths].filter(([, path]) => signed[path]).map(([key, path]) => [key, signed[path]]),
          ),
        });
      }

      case 'upload': {
        const known = settled.entries[request.id];
        if (known && known.by !== seat.player) throw new Refused('taken');
        const { full, thumb } = filesOf(request);
        return ok({ tickets: await ticketsFor(store, [full, thumb]) });
      }

      case 'code': {
        const code = randomCode();
        const until = Date.now() + CODE_LASTS;
        await table.invite(seat.game, seat.player, await hashOf(code), until);
        return ok({ code, until });
      }

      case 'leave': {
        const after = act(content, settled, seat.player, { do: 'leave' }, seat.now);
        if (!(await table.write(seat, after, request))) return null;
        await this.clean(after, seat);
        await table.leave(seat.game, seat.player);
        await this.deps.accounts.remove(user);
        return ok({ left: true });
      }

      // Everything, to keep it somewhere else. What is sealed goes sealed, and the names of the files say nothing.
      case 'export': {
        this.onlyHost(content, seat);
        const sealed = (await table.read(user, null))?.content ?? content;
        const files = await store.sign([...modelsOf(content), ...sentTo(before)]);
        return ok({ copy: { content: sealed, state: before, files } });
      }

      case 'invite': {
        this.onlyHost(content, seat);
        if (!content.players.some((one) => one.key === request.player))
          throw new Refused('not_found');
        const link = randomLink();
        await table.invite(seat.game, request.player, await hashOf(link), Date.now() + LINK_LASTS);
        return ok({ link });
      }

      case 'clock': {
        this.onlyHost(content, seat);
        const stage = content.stages.find((one) => one.n === request.day);
        if (!seat.rehearsal || !stage) throw new Refused('closed');
        await table.setClock(seat.game, instant(content.zone, stage.date, request.time));
        this.deps.later(this.round());
        return this.handle(user, { do: 'view' });
      }

      case 'restart':
      case 'begin': {
        this.onlyHost(content, seat);
        if (!seat.rehearsal) throw new Refused('closed');
        // Afterwards nobody would know that they are there.
        const files = [...sentTo(before), ...before.gone];
        if (files.length > 0) await store.remove(files);
        await table[request.do](seat.game);
        return this.handle(user, { do: 'view' });
      }
    }
  }

  private onlyHost(content: Content, seat: Seat) {
    if (!content.players.find((one) => one.key === seat.player)?.host)
      throw new Refused('only_host');
  }

  /** The files of what was removed. If it fails, the next one who does something tries again. */
  private async clean(state: State, seat: Seat): Promise<void> {
    if (state.gone.length === 0) return;
    try {
      await this.deps.store.remove(state.gone);
      const next = { ...seat, version: seat.version + 1 };
      await this.deps.table.write(next, { ...state, gone: [] }, { do: 'view' });
    } catch {
      // They stay written down in the state.
    }
  }
}

/** Every file that the players have sent. */
const sentTo = ({ entries }: State) =>
  Object.values(entries).flatMap((entry) => Object.values(filesOf(entry)));
