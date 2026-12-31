import { instant } from './game/clock.ts';
import type { Content } from './game/content.ts';
import type { Phone } from './game/phone.ts';
import { sample } from './game/sample.ts';
import type { State } from './game/state.ts';
import type { View } from './game/view.ts';
import { seal } from './seal.ts';
import {
  enter,
  fill,
  hashOf,
  Server,
  type Accounts,
  type Deps,
  type Seat,
  type Store,
  type Table,
} from './server.ts';

const at = (day: number, time: string) => instant(sample.zone, `2027-03-0${day}`, time);

/** A database, a store and some accounts that live in the memory of the test. */
class World implements Table, Store, Accounts {
  now = at(1, '20:00');
  state: Partial<State> = {};
  version = 0;
  rehearsal = false;
  content = sample;
  key: string | null = null;
  readonly users = new Map([
    ['u-ada', 'ada'],
    ['u-ben', 'ben'],
    ['u-cleo', 'cleo'],
    ['u-dan', 'dan'],
  ]);
  readonly links = new Map<string, { player: string | null; until: number }>();
  readonly removed: string[] = [];
  edition = 1;
  reads = 0;
  contents = 0;
  /** Runs just before the next write, as another phone would. */
  meanwhile: (() => Promise<unknown>) | null = null;
  brokenStore = false;
  bellKept: string | null = null;
  phones: (Phone & { player: string })[] = [];
  readonly told = new Set<string>();
  readonly slips: { player: string | null; what: string }[] = [];

  async read(user: string, known: { game: string; edition: number } | null): Promise<Seat | null> {
    this.reads++;
    const player = this.users.get(user);
    if (!player) return null;
    const isKnown = known?.game === 'g' && known.edition === this.edition;
    if (!isKnown) this.contents++;
    return {
      game: 'g',
      player,
      version: this.version,
      edition: this.edition,
      content: isKnown ? null : this.content,
      seal: isKnown ? null : this.key,
      bell: isKnown ? null : this.bellKept,
      state: structuredClone(this.state),
      rehearsal: this.rehearsal,
      now: this.now,
    };
  }
  async write(seat: Seat, state: State): Promise<boolean> {
    const meanwhile = this.meanwhile;
    this.meanwhile = null;
    await meanwhile?.();
    if (seat.version !== this.version) return false;
    this.state = structuredClone(state);
    this.version++;
    return true;
  }
  async invite(_game: string, player: string | null, hash: string, until: number) {
    this.links.set(hash, { player, until });
  }
  async redeem(hash: string) {
    const link = this.links.get(hash);
    this.links.delete(hash);
    if (!link || link.until < Date.now()) return null;
    const user = [...this.users].find(([, player]) => player === link.player)?.[0] ?? null;
    return { game: 'g', player: link.player, user };
  }
  async fill(_game: string, content: Content, key: string | null, state: State | null) {
    this.content = content;
    this.key = key;
    if (state) this.state = state;
  }
  async leave(_game: string, player: string) {
    for (const [user, one] of this.users) if (one === player) this.users.delete(user);
    this.phones = this.phones.filter((phone) => phone.player !== player);
  }
  async bell(made: string) {
    return (this.bellKept ??= made);
  }
  async hear(_game: string, player: string, phone: Phone) {
    const isNew = !this.phones.some((one) => one.address === phone.address);
    if (isNew) this.phones.push({ ...phone, player });
    return isNew;
  }
  async slip(_game: string | null, player: string | null, { what }: { what: string }) {
    this.slips.push({ player, what });
  }
  async forget(address: string) {
    this.phones = this.phones.filter((phone) => phone.address !== address);
  }
  async tell(_game: string, news: { player: string; ids: string[] }[]) {
    const fresh = news.filter(({ player, ids }) =>
      ids.some((id) => !this.told.has(`${player} ${id}`)),
    );
    for (const { player, ids } of news) for (const id of ids) this.told.add(`${player} ${id}`);
    return this.phones.filter((phone) => fresh.some((one) => one.player === phone.player));
  }
  async awake() {
    const seat = await this.read('u-ada', null);
    return seat && this.phones.length > 0 ? [seat] : [];
  }
  async admit(_game: string, player: string, user: string) {
    this.users.set(user, player);
  }
  async setClock(_game: string, now: number) {
    this.now = now;
    this.told.clear();
  }
  async restart() {
    this.state = {};
    this.version++;
    this.edition++;
  }
  async begin() {
    await this.restart();
    this.rehearsal = false;
    this.now = at(1, '07:00');
  }
  async sign(paths: string[]) {
    return Object.fromEntries(paths.map((path) => [path, `https://files/${path}`]));
  }
  async ticket(path: string) {
    return `ticket-${path}`;
  }
  async remove(paths: string[]) {
    if (this.brokenStore) throw new Error('down');
    this.removed.push(...paths);
  }
  async create() {
    return 'u-new';
  }
  async pass(user: string) {
    return `pass-${user}`;
  }
}

interface Rung {
  address: string;
  title: string;
  body: string;
}

function open(world = new World()) {
  const rung: Rung[] = [];
  const pending: Promise<void>[] = [];
  /** What the push service of a phone answers, when it is not that everything went well. */
  const answers = new Map<string, number>();
  const deps: Deps = {
    table: world,
    store: world,
    accounts: {
      create: () => world.create(),
      pass: (user) => world.pass(user),
      remove: async () => undefined,
    },
    random: Math.random,
    ring: ({ address }, text) => {
      const { notification } = JSON.parse(text) as {
        notification: { title: string; body: string };
      };
      rung.push({ address, title: notification.title, body: notification.body });
      return Promise.resolve(answers.get(address) ?? 201);
    },
    later: (work) => void pending.push(work),
  };
  const server = new Server(deps);
  const ask = async (user: string, body: unknown) => (await server.handle(user, body)).body;
  const view = async (user: string) => {
    const { view } = await ask(user, { do: 'view' });
    if (!view) throw new Error('There is no view.');
    return view;
  };
  /** What the phones have shown since the last time. */
  const heard = async () => {
    while (pending.length > 0) await pending.pop();
    return rung.splice(0);
  };
  return { world, deps, server, ask, view, heard, answers };
}

const photo = (id: string) => ({ id, media: 'photo', ext: 'jpg' });

describe('who can ask', () => {
  it('is only whoever has a seat', async () => {
    const { server } = open();
    expect(await server.handle('u-stranger', { do: 'view' })).toEqual({
      status: 403,
      body: { problem: 'no_seat' },
    });
  });
  it('is answered with their own view', async () => {
    const { view } = open();
    expect((await view('u-ben')).me).toBe('ben');
  });
});

describe('what arrives broken', () => {
  it.each([
    null,
    'view',
    [],
    {},
    { do: 'fly' },
    { do: 'tick', challenge: 'words', item: '0', on: true },
    { do: 'tap', times: 0 },
    { do: 'tap', times: 5000 },
    { do: 'tap', times: 'many' },
    { do: 'vote', challenge: 'words', choice: { who: { $ne: 1 } } },
    { do: 'deliver', slot: '../../etc', entry: photo('12345678') },
    { do: 'deliver', slot: 'words/tell/ada', entry: { ...photo('../../../x'), media: 'video' } },
    { do: 'upload', id: '12345678', ext: 'exe' },
    { do: 'media', entries: [{ id: '12345678', size: 'huge' }] },
    { do: 'score', entry: '12345678', value: 11 },
    { do: 'deliver', slot: 'doors/door/ada', entry: { ...photo('12345678'), title: 7 } },
    {
      do: 'deliver',
      slot: 'doors/door/ada',
      entry: { ...photo('12345678'), title: 'x'.repeat(201) },
    },
  ])('is refused before touching anything: %j', async (body) => {
    const { server, world } = open();
    expect((await server.handle('u-ada', body)).status).toBe(400);
    expect(world.reads).toBe(0);
  });
});

describe('two phones at the same time', () => {
  it('count one when both press for the same thing', async () => {
    const { world, ask, view } = open();
    await view('u-ada');
    world.meanwhile = () => ask('u-cleo', { do: 'tap' });
    await ask('u-ada', { do: 'tap' });
    const { counter } = await view('u-dan');
    expect(counter?.total).toBe(1);
    expect(counter?.by).toEqual({ cleo: 1 });
  });
  it('deal only once', async () => {
    const { world, view } = open();
    let first: unknown;
    world.meanwhile = async () => (first = (await view('u-ada')).stages[0].challenges[0].card);
    await view('u-ben');
    expect((await view('u-ada')).stages[0].challenges[0].card).toEqual(first);
  });
  it('do not lose what the other one did', async () => {
    const { world, ask, view } = open();
    await view('u-ada');
    world.meanwhile = () => ask('u-ben', { do: 'point', challenge: 'words', who: 'dan' });
    await ask('u-ada', { do: 'point', challenge: 'words', who: 'dan' });
    expect((await view('u-ada')).stages[0].challenges[0].pointing?.log).toHaveLength(2);
  });
});

describe('the rules', () => {
  it('come back as a reason that the phone understands', async () => {
    const { server } = open();
    const answer = await server.handle('u-ada', { do: 'point', challenge: 'words', who: 'ada' });
    expect(answer).toEqual({ status: 422, body: { refused: 'not_yourself' } });
  });
  it('read the content only the first time', async () => {
    const { world, view } = open();
    await view('u-ada');
    await view('u-ben');
    expect(world.contents).toBe(1);
  });
  it('do not write anything when nothing changes', async () => {
    const { world, view } = open();
    await view('u-ada');
    const { version } = world;
    await view('u-ada');
    expect(world.version).toBe(version);
  });
});

describe('the files', () => {
  async function delivered() {
    const table = open();
    table.world.now = at(2, '12:00');
    await table.ask('u-ada', {
      do: 'deliver',
      slot: 'doors/door/ada',
      entry: photo('ada-door'),
    });
    return table;
  }
  const ask = (id: string) => ({
    do: 'media',
    entries: [
      { id, size: 'thumb' },
      { id, size: 'full' },
    ],
  });

  it('are only signed for who can see them', async () => {
    const table = await delivered();
    expect((await table.ask('u-ada', ask('ada-door'))).media).toEqual({
      'ada-door/thumb': 'https://files/ada-door.thumb.jpg',
      'ada-door/full': 'https://files/ada-door.jpg',
    });
    // The vote has not started, so nobody else sees it yet.
    expect((await table.ask('u-ben', ask('ada-door'))).media).toEqual({});
  });
  it('include the picture to copy, once its day has come', async () => {
    const { world, ask: say } = await delivered();
    expect((await say('u-ben', ask('statues-number-2'))).media).toEqual({
      'statues-number-2/thumb': 'https://files/statues-number-2.jpg',
      'statues-number-2/full': 'https://files/statues-number-2.jpg',
    });
    world.now = at(1, '12:00');
    expect((await say('u-ben', ask('statues-number-2'))).media).toEqual({});
  });
  it('are sent with a leave for each one, and nobody takes the name of another', async () => {
    const { ask, server } = await delivered();
    expect((await ask('u-ben', { do: 'upload', id: 'ben-door', ext: 'jpg' })).tickets).toEqual([
      { path: 'ben-door.jpg', ticket: 'ticket-ben-door.jpg' },
      { path: 'ben-door.thumb.jpg', ticket: 'ticket-ben-door.thumb.jpg' },
    ]);
    expect(
      (await server.handle('u-ben', { do: 'upload', id: 'ada-door', ext: 'jpg' })).status,
    ).toBe(422);
  });
  it('disappear with their entry', async () => {
    const { world, ask } = await delivered();
    await ask('u-ben', { do: 'remove', entry: 'ada-door' });
    expect(world.removed).toEqual(['ada-door.jpg', 'ada-door.thumb.jpg']);
    expect(world.state.gone).toEqual([]);
  });
  // Afterwards nobody would know that they are there.
  it.each(['restart', 'begin'])('are taken away with everything else: %s', async (what) => {
    const { world, ask } = await delivered();
    world.rehearsal = true;
    await ask('u-ada', { do: what });
    expect(world.removed).toEqual(['ada-door.jpg', 'ada-door.thumb.jpg']);
    expect(world.state.entries ?? {}).toEqual({});
  });
  it('are removed later when the store is down', async () => {
    const { world, ask } = await delivered();
    world.brokenStore = true;
    expect((await ask('u-ben', { do: 'remove', entry: 'ada-door' })).view).toBeDefined();
    world.brokenStore = false;
    await ask('u-cleo', { do: 'tap' });
    expect(world.removed).toEqual(['ada-door.jpg', 'ada-door.thumb.jpg']);
  });
});

describe('getting in', () => {
  it('works once with a link, and makes the account the first time', async () => {
    const { world, deps } = open();
    world.users.delete('u-dan');
    await world.invite('g', 'dan', await hashOf('a-long-personal-link'), Date.now() + 1000);
    expect(await enter('a-long-personal-link', deps)).toEqual({
      status: 200,
      body: { pass: 'pass-u-new' },
    });
    expect(world.users.get('u-new')).toBe('dan');
    expect((await enter('a-long-personal-link', deps)).status).toBe(404);
  });
  it('goes to another phone with a code of eight numbers', async () => {
    const { ask, deps } = open();
    const { code, until } = await ask('u-ada', { do: 'code' });
    expect(code).toMatch(/^\d{8}$/);
    expect(until).toBeGreaterThan(Date.now() + 9 * 60_000);
    expect((await enter(code, deps)).body.pass).toBe('pass-u-ada');
  });
  it('does not store the secret, only its trace', async () => {
    const { world, ask } = open();
    const { link } = await ask('u-ada', { do: 'invite', player: 'dan' });
    expect(link?.length).toBeGreaterThan(30);
    expect([...world.links.keys()]).toEqual([await hashOf(link ?? '')]);
  });
  it('is only given by the host', async () => {
    const { server } = open();
    expect((await server.handle('u-ben', { do: 'invite', player: 'dan' })).body).toEqual({
      refused: 'only_host',
    });
  });
  it.each([undefined, 7, '', 'short', 'a'.repeat(80), 'spaces and more'])(
    'refuses %j without looking',
    async (secret) => {
      const { deps } = open();
      expect((await enter(secret, deps)).status).toBe(400);
    },
  );
});

describe('leaving', () => {
  it('takes away what somebody sent, with its files, and closes their door', async () => {
    const { world, ask, server } = open();
    world.now = at(2, '12:00');
    await ask('u-ben', { do: 'deliver', slot: 'doors/door/ben', entry: photo('ben-door') });
    await ask('u-ada', { do: 'deliver', slot: 'doors/door/ada', entry: photo('ada-door') });
    expect(await ask('u-ben', { do: 'leave' })).toEqual({ left: true });
    expect(Object.keys(world.state.entries ?? {})).toEqual(['ada-door']);
    expect(world.removed).toEqual(['ben-door.jpg', 'ben-door.thumb.jpg']);
    expect((await server.handle('u-ben', { do: 'view' })).status).toBe(403);
  });
});

describe('a copy', () => {
  it('takes every file with it', async () => {
    const { world, ask } = open();
    world.now = at(2, '12:00');
    await ask('u-ada', { do: 'deliver', slot: 'doors/door/ada', entry: photo('ada-door') });
    const { copy } = await ask('u-ada', { do: 'export' });
    expect(Object.keys(copy?.files ?? {})).toEqual([
      'together-number-1.jpg',
      'statues-number-1.jpg',
      'together-number-2.jpg',
      'statues-number-2.jpg',
      'ada-door.jpg',
      'ada-door.thumb.jpg',
    ]);
  });
  it('is only for the host, and brings the game back', async () => {
    const { world, deps, ask, server, view } = open();
    expect((await server.handle('u-ben', { do: 'export' })).body).toEqual({ refused: 'only_host' });
    await ask('u-ada', { do: 'tap' });
    const { copy } = await ask('u-ada', { do: 'export' });
    world.state = {};
    world.version++;
    expect((await view('u-ada')).counter?.total).toBe(0);
    await world.invite('g', null, await hashOf('key-of-the-copy'), Date.now() + 1000);
    const { content, state } = copy ?? {};
    await fill({ secret: 'key-of-the-copy', content, seal: null, state }, deps);
    world.version++;
    expect((await view('u-ada')).counter?.total).toBe(1);
  });
});

describe('filling a game', () => {
  const KEY = 'the-key-of-one-use';
  async function ready() {
    const table = open();
    await table.world.invite('g', null, await hashOf(KEY), Date.now() + 1000);
    return table;
  }
  it('needs its own key, once', async () => {
    const { world, deps } = await ready();
    const content = { ...sample, title: 'ANOTHER' };
    const { status, body } = await fill({ secret: KEY, content, seal: null }, deps);
    expect(status).toBe(200);
    // Whoever fills it can also send the pictures that have to be copied.
    expect(body.tickets).toHaveLength(4);
    expect(body.tickets?.[0]).toEqual({
      path: 'together-number-1.jpg',
      ticket: 'ticket-together-number-1.jpg',
    });
    expect(world.content.title).toBe('ANOTHER');
    expect((await fill({ secret: KEY, content, seal: null }, deps)).status).toBe(404);
  });
  it('does not work with the link of a player, nor the other way round', async () => {
    const { world, deps } = await ready();
    await world.invite('g', 'ada', await hashOf('link-of-a-player'), Date.now() + 1000);
    const answer = await fill({ secret: 'link-of-a-player', content: sample, seal: null }, deps);
    expect(answer.status).toBe(404);
    expect((await enter(KEY, deps)).status).toBe(404);
  });
  it('stores nothing when something is wrong', async () => {
    const { world, deps } = await ready();
    const content = structuredClone(sample);
    content.stages[0].challenges[0].title = [];
    const { status, body } = await fill({ secret: KEY, content, seal: null }, deps);
    expect(status).toBe(422);
    expect(body.faults).toHaveLength(1);
    expect(world.content).toBe(sample);
  });
});

describe('the workshop', () => {
  it('is only for the host', async () => {
    const { view } = open();
    expect((await view('u-ben')).workshop).toBeNull();
    expect((await view('u-ada')).workshop?.length).toBeGreaterThan(5);
    // The ones of every day are not there: nobody needs to move them.
    expect((await view('u-ada')).workshop?.map((job) => job.id)).not.toContain('statues1');
  });
  it('sends a challenge to another day', async () => {
    const { ask, view } = open();
    await ask('u-ada', { do: 'move', challenge: 'question', stage: 1 });
    expect((await view('u-ben')).stages[0].challenges.map((one) => one.id)).toContain('question');
  });
});

describe('a rehearsal', () => {
  it('moves its clock when the host says so', async () => {
    const { world, ask } = open();
    world.rehearsal = true;
    const { view } = await ask('u-ada', { do: 'clock', day: 3, time: '12:00' });
    expect(view).toMatchObject({ current: 3, rehearsal: true });
    expect((await ask('u-ada', { do: 'restart' })).view?.counter?.total).toBe(0);
  });
  it('is told apart from the one before when it starts again', async () => {
    const { world, ask } = open();
    world.rehearsal = true;
    const before = await ask('u-ada', { do: 'view' });
    const after = await ask('u-ada', { do: 'restart' });
    expect(after.view?.edition).not.toBe(before.view?.edition);
  });
  it('ends when the host says so, and then the trip waits for its day', async () => {
    const { world, ask } = open();
    world.rehearsal = true;
    await ask('u-ada', { do: 'clock', day: 3, time: '12:00' });
    expect(await ask('u-ben', { do: 'begin' })).toEqual({ refused: 'only_host' });
    expect((await ask('u-ada', { do: 'begin' })).view).toMatchObject({
      current: 0,
      rehearsal: false,
    });
    for (const more of [{ do: 'begin' }, { do: 'restart' }, { do: 'clock', day: 3, time: '12:00' }])
      expect(await ask('u-ada', more)).toEqual({ refused: 'closed' });
  });
  it('is not the real trip, where nobody moves anything', async () => {
    const { ask } = open();
    expect(await ask('u-ada', { do: 'clock', day: 3, time: '12:00' })).toEqual({
      refused: 'closed',
    });
    expect(await ask('u-ada', { do: 'restart' })).toEqual({ refused: 'closed' });
  });
});

describe('what is sealed', () => {
  /** The fourth day, at noon. */
  async function locked() {
    const world = new World();
    world.key = btoa('0123456789abcdef0123456789abcdef');
    world.content = structuredClone(sample);
    const stage = world.content.stages[3];
    const { deal, slots, papers, vote, ...rest } = stage.challenges[0];
    stage.challenges[0] = { ...rest, sealed: await seal({ deal, slots, papers, vote }, world.key) };
    world.now = at(4, '12:00');
    return { world, ...open(world) };
  }

  it('is opened only here', async () => {
    const { view } = await locked();
    const [story] = (await view('u-ada')).stages[3].challenges;
    expect(story.state).toBe('open');
    expect(story.card?.name).toBeTruthy();
  });

  // Somebody who moves the clock to see how the app works would spoil it.
  it('stays closed in a rehearsal, and opens when the rehearsal has ended', async () => {
    const { world, ask, view } = await locked();
    world.rehearsal = true;
    const [story] = (await view('u-ada')).stages[3].challenges;
    expect(story).toMatchObject({ state: 'sealed', card: null, slots: [], papers: [] });
    await ask('u-ada', { do: 'begin' });
    world.now = at(4, '12:00');
    expect((await view('u-ada')).stages[3].challenges[0].state).toBe('open');
  });
});

describe('the notices', () => {
  const phoneOf = (name: string) => ({
    address: `https://web.push.apple.com/${name}`,
    keys: { p256dh: `B${'a'.repeat(86)}`, auth: 'a'.repeat(22) },
  });
  /** Everybody with a phone, on the morning of the second day. */
  async function together() {
    const table = open();
    table.world.now = at(2, '07:00');
    for (const name of ['ada', 'ben', 'cleo', 'dan'])
      await table.ask(`u-${name}`, { do: 'bell', phone: phoneOf(name) });
    await table.heard();
    return table;
  }
  const who = (rung: Rung[]) => rung.map(({ address }) => address.split('/').at(-1)).sort();

  it('are signed with one key, made the first time and kept', async () => {
    const world = new World();
    const { bell } = await open(world).view('u-ada');
    expect(bell).toMatch(/^[\w-]{87}$/);
    expect((await open(world).view('u-ben')).bell).toBe(bell);
    expect(JSON.stringify(await open(world).view('u-ben'))).not.toContain('"d"');
  });

  it('greet a new phone, so that somebody sees how they come', async () => {
    const { ask, heard } = open();
    await ask('u-ada', { do: 'bell', phone: phoneOf('ada') });
    expect(await heard()).toEqual([
      { address: phoneOf('ada').address, title: 'avisos puestos', body: 'así te llegarán' },
    ]);
    // It is said again each time that the app starts, and that is not news.
    await ask('u-ada', { do: 'bell', phone: phoneOf('ada') });
    expect(await heard()).toEqual([]);
  });

  it('say what has just opened, and only once', async () => {
    const { world, server, heard } = await together();
    await server.round();
    expect(await heard()).toEqual([]);
    world.now = at(2, '08:00');
    await server.round();
    const rung = await heard();
    expect(who(rung)).toEqual(['ada', 'ben', 'cleo', 'dan']);
    expect(rung[0]).toMatchObject({
      title: 'ya se puede jugar',
      body: 'a door like you y the hat',
    });
    world.now = at(2, '08:05');
    await server.round();
    expect(await heard()).toEqual([]);
  });

  it('call to vote as soon as the last one delivers, and not to them', async () => {
    const { world, ask, heard } = await together();
    world.now = at(2, '12:00');
    for (const name of ['ada', 'ben', 'cleo'])
      await ask(`u-${name}`, {
        do: 'deliver',
        slot: `doors/door/${name}`,
        entry: photo(`${name}-door`),
      });
    expect(await heard()).toEqual([]);
    await ask('u-dan', { do: 'deliver', slot: 'doors/door/dan', entry: photo('dan-doors') });
    const rung = await heard();
    expect(who(rung)).toEqual(['ada', 'ben', 'cleo']);
    expect(rung[0]).toMatchObject({ title: 'toca votar', body: 'a door like you' });
    await ask('u-ben', { do: 'tap' });
    expect(await heard()).toEqual([]);
  });

  it('put a vote left behind before the new game', async () => {
    const { world, ask, server, heard } = await together();
    world.now = at(2, '20:00');
    await ask('u-ada', { do: 'deliver', slot: 'doors/door/ada', entry: photo('ada-door') });
    world.now = at(3, '08:00');
    await server.round();
    const rung = await heard();
    const ofBen = rung.find((one) => one.address.endsWith('ben'));
    expect(ofBen).toMatchObject({
      title: 'toca votar',
      body: 'a door like you. después, the question',
    });
    // There is nobody else's door for her to vote.
    expect(rung.find((one) => one.address.endsWith('ada'))?.title).toBe('ya se puede jugar');
  });

  it('call to solve a story, and not to vote it', async () => {
    const { world, server, heard } = await together();
    world.now = at(4, '21:00');
    await server.round();
    expect((await heard())[0]).toMatchObject({ title: 'toca resolver', body: 'the parcel' });
  });

  it.each([404, 410, 403])('forget a phone when its service says %i', async (status) => {
    const { world, server, heard, answers } = await together();
    answers.set(phoneOf('ben').address, status);
    world.now = at(2, '08:00');
    await server.round();
    await heard();
    expect(who(world.phones.map((phone) => ({ ...phone, title: '', body: '' })))).toEqual([
      'ada',
      'cleo',
      'dan',
    ]);
  });

  it('keep a phone whose service is only busy', async () => {
    const { world, server, heard, answers } = await together();
    answers.set(phoneOf('ben').address, 503);
    world.now = at(2, '08:00');
    await server.round();
    await heard();
    expect(world.phones).toHaveLength(4);
  });

  it('stop when somebody asks for it, or leaves', async () => {
    const { world, ask } = await together();
    await ask('u-ada', { do: 'quiet', address: phoneOf('ada').address });
    await ask('u-ben', { do: 'leave' });
    expect(world.phones.map((phone) => phone.player)).toEqual(['cleo', 'dan']);
  });

  it('come again when the clock of a rehearsal moves', async () => {
    const { world, ask, heard } = await together();
    world.rehearsal = true;
    for (let i = 0; i < 2; i++) {
      await ask('u-ada', { do: 'clock', day: 2, time: '09:00' });
      expect(who(await heard())).toEqual(['ada', 'ben', 'cleo', 'dan']);
    }
  });

  it.each([
    'http://web.push.apple.com/a',
    'https://evil.example/a',
    'https://push.apple.com.evil.example/a',
    'https://127.0.0.1/a',
    'https://evil.example/?push.apple.com/a',
  ])('are never sent to %s', async (address) => {
    const { server, world, heard } = open();
    const phone = { ...phoneOf('ada'), address };
    expect((await server.handle('u-ada', { do: 'bell', phone })).status).toBe(400);
    expect(world.phones).toEqual([]);
    expect(await heard()).toEqual([]);
  });

  it.each([
    'https://web.push.apple.com/QGuQyavXutnMH',
    'https://fcm.googleapis.com/fcm/send/abc:APA91b',
    'https://updates.push.services.mozilla.com/wpush/v2/gAAAA',
    'https://wns2-par02p.notify.windows.com/w/?token=BQYAAAB%2f',
  ])('know the service of %s', async (address) => {
    const { ask, world } = open();
    await ask('u-ada', { do: 'bell', phone: { ...phoneOf('ada'), address } });
    expect(world.phones).toHaveLength(1);
  });
});

describe('a letter that is closed for a year', () => {
  const letter = (who: string) => ({
    do: 'deliver',
    slot: `letter/letter/${who}`,
    entry: { id: `${who}-letter`, media: 'video', ext: 'mp4' },
  });
  async function written() {
    const table = open();
    table.world.state = { skipped: ['parcel'] };
    table.world.now = at(5, '12:00');
    await table.ask('u-ada', letter('ada'));
    return table;
  }
  const notesOf = (view: View) =>
    view.stages.flatMap((stage) =>
      stage.challenges.flatMap((one) => one.slots.flatMap((slot) => slot.note ?? [])),
    );

  it('gives its day for the calendar, only to whoever has written it', async () => {
    const { view, server } = await written();
    const [note, ...more] = notesOf(await view('u-ada'));
    expect(more).toEqual([]);
    expect(await server.calendar(note)).toContain('SUMMARY:the letter: ya se puede abrir');
    expect(await server.calendar(note)).toContain('DTSTART:20280301T120000');
    expect(notesOf(await view('u-ben'))).toEqual([]);
  });

  it('is read by a server that has just started, and nothing else is', async () => {
    const { world, view } = await written();
    const [note] = notesOf(await view('u-ada'));
    const another = open(world).server;
    expect(await another.calendar(note)).toContain('BEGIN:VCALENDAR');
    expect(await another.calendar(`${note}x`)).toBeNull();
    expect(await another.calendar('eyJ0aXRsZSI6IlgifQ.AAAA')).toBeNull();
  });
});

describe('what breaks in a phone', () => {
  const PHONE = {
    address: 'https://web.push.apple.com/host',
    keys: { p256dh: `B${'a'.repeat(86)}`, auth: 'a'.repeat(22) },
  };
  const slip = (what: string) => ({ do: 'slip', slip: { what, build: 'ABC123', phone: 'iPhone' } });

  it('is noted, and the host is told once a day of each thing', async () => {
    const { world, ask, heard } = open();
    await ask('u-ada', { do: 'bell', phone: PHONE });
    await heard();
    await ask('u-ben', slip('queue: The store said 400.\nat x'));
    await ask('u-cleo', slip('queue: The store said 413.\nat y'));
    expect(await heard()).toEqual([
      {
        address: PHONE.address,
        title: 'algo se ha roto',
        body: 'en el móvil de Ben. queue: The store said 400.',
      },
    ]);
    await ask('u-ben', slip('page: x is not a function'));
    expect(await heard()).toHaveLength(1);
    expect(world.slips.map((one) => one.player)).toEqual(['ben', 'cleo', 'ben']);
  });

  it('is not told to the one who has seen it break', async () => {
    const { world, ask, heard } = open();
    await ask('u-ada', { do: 'bell', phone: PHONE });
    await heard();
    await ask('u-ada', slip('page: x is not a function'));
    expect(await heard()).toEqual([]);
    expect(world.slips).toHaveLength(1);
  });

  it.each([
    { do: 'slip' },
    { do: 'slip', slip: { what: '', build: '', phone: '' } },
    { do: 'slip', slip: { what: 'x'.repeat(2001), build: '', phone: '' } },
    { do: 'slip', slip: { what: 7, build: '', phone: '' } },
  ])('is refused when it is not something that the app would send: %#', async (body) => {
    const { server, world } = open();
    expect((await server.handle('u-ada', body)).status).toBe(400);
    expect(world.slips).toEqual([]);
  });
});
