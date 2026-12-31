import { NotIn } from './api';
import { config } from './config';
import { NoSignal } from './reach';
import { SupabaseApi } from './supabase-api';

const PASS = 'ostraka';
const HOUR = 3600;

const passFor = (seconds: number, name = 'old') => ({
  access_token: name,
  refresh_token: `${name}-renewal`,
  token_type: 'bearer',
  expires_in: HOUR,
  expires_at: Math.floor(Date.now() / 1000) + seconds,
  user: { id: 'ada' },
});

const keep = (seconds: number) => localStorage.setItem(PASS, JSON.stringify(passFor(seconds)));

/** A server that says the same to everything of the game, and another thing to who asks for another pass. */
function server(game: () => Response, renewal: () => Response) {
  const asked: { path: string; pass: string | null }[] = [];
  const state: { isDown: (path: string) => boolean } = { isDown: () => false };
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
    const { pathname } = new URL(input);
    asked.push({ path: pathname, pass: new Headers(init?.headers).get('Authorization') });
    if (state.isDown(pathname)) return Promise.reject(new TypeError('Load failed'));
    return Promise.resolve(pathname.startsWith('/auth/') ? renewal() : game());
  });
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => !state.isDown('/'));
  return { asked, state };
}

const say = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
const view = { stages: [], standing: [], album: [] };
const seen = () => say({ view });
const renewed = () => say(passFor(HOUR, 'new'));
const refused = () => say({ code: 'refresh_token_not_found', message: 'Invalid' }, 400);

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  Object.assign(config, { url: 'https://server.example', key: 'public' });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** What happens with a promise after a while of the clock of the tests. */
async function after<T>(time: number, work: Promise<T>): Promise<T | Error> {
  const ended = work.catch((error: Error) => error);
  await vi.advanceTimersByTimeAsync(time);
  return Promise.race([ended, Promise.resolve(new Error('It is still waiting.'))]);
}

describe('the session', () => {
  it('is only the one that this phone keeps', () => {
    server(seen, renewed);
    expect(new SupabaseApi().isIn()).toBe(false);
    keep(HOUR);
    expect(new SupabaseApi().isIn()).toBe(true);
  });

  it('is not lost because of opening the app without coverage an hour later', async () => {
    const { state } = server(seen, renewed);
    state.isDown = () => true;
    keep(-HOUR);
    const api = new SupabaseApi();
    expect(api.isIn()).toBe(true);
    expect(await after(3_000, api.view())).toBeInstanceOf(NoSignal);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(api.isIn()).toBe(true);
  });

  it('is renewed as soon as there is coverage again', async () => {
    const { state, asked } = server(seen, renewed);
    state.isDown = () => true;
    keep(-HOUR);
    const api = new SupabaseApi();
    await after(200_000, api.view());
    state.isDown = () => false;
    expect(await after(4_000, api.view())).toEqual(view);
    expect(asked.at(-1)?.pass).toBe('Bearer new');
  });

  it('ends when the server does not want to renew it', async () => {
    server(seen, refused);
    keep(-HOUR);
    const api = new SupabaseApi();
    expect(await after(5_000, api.view())).toBeInstanceOf(NotIn);
    expect(api.isIn()).toBe(false);
  });

  it('ends when the server says that this player is not in the game', async () => {
    server(() => say({ problem: 'no_seat' }, 403), renewed);
    keep(HOUR);
    const api = new SupabaseApi();
    expect(await after(1_000, api.view())).toBeInstanceOf(NotIn);
    expect(api.isIn()).toBe(false);
  });

  it('does not end because the server does not recognise it for once', async () => {
    let times = 0;
    const { asked } = server(() => (times++ ? seen() : say({ problem: 'no_seat' }, 401)), renewed);
    keep(HOUR);
    const api = new SupabaseApi();
    expect(await after(1_000, api.view())).toBeInstanceOf(Error);
    expect(api.isIn()).toBe(true);
    expect(await after(1_000, api.view())).toEqual(view);
    expect(asked.at(-1)?.pass).toBe('Bearer new');
  });
});

describe('a file', () => {
  it('that is cut on its way is one more thing without coverage', async () => {
    const tickets = ['a.jpg', 'a.thumb.jpg'].map((path) => ({ path, ticket: 'ticket' }));
    const { state } = server(() => say({ tickets }), renewed);
    state.isDown = (path) => path.startsWith('/storage/');
    keep(HOUR);
    const file = new Blob(['photo']);
    const ready = { id: 'a', media: 'photo', ext: 'jpg', file, thumb: file } as const;
    const sent = new SupabaseApi().upload(ready, () => undefined);
    expect(await after(1_000, sent)).toBeInstanceOf(NoSignal);
  });
});
