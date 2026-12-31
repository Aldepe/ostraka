import { insist, NoSignal, reach } from './reach';

const answer = () => Promise.resolve(new Response('{}'));

function network(isOn: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOn);
}

function wakeUp() {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('asking for something to the network', () => {
  it.each([
    new TypeError('Failed to fetch'),
    new TypeError('Load failed'),
    new TypeError('The Internet connection appears to be offline.'),
    new DOMException('', 'TimeoutError'),
  ])('says always in the same way that nobody answers: %s', async (error) => {
    vi.stubGlobal('fetch', () => Promise.reject(error));
    await expect(reach('https://server.example')).rejects.toBeInstanceOf(NoSignal);
  });

  // With no network it answers a 504 as if it were the server, and large files have nothing to do there.
  it('does not go through the service worker', async () => {
    const fetched = vi.fn(answer);
    vi.stubGlobal('fetch', fetched);
    await reach('https://server.example/a');
    await reach('https://server.example/a?token=b');
    await reach('https://server.example/large', { headers: { 'ngsw-bypass': '1' } });
    expect(fetched.mock.calls.map(([address]: unknown[]) => address)).toEqual([
      'https://server.example/a?ngsw-bypass=1',
      'https://server.example/a?token=b&ngsw-bypass=1',
      'https://server.example/large',
    ]);
  });

  it('gives what the server says, even if it is bad news', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 500 })));
    expect((await reach('https://server.example')).status).toBe(500);
  });

  // Safari leaves hanging for half a minute what is asked for at that moment.
  it('waits for a moment when the phone has just woken up', async () => {
    const fetched = vi.fn(answer);
    vi.stubGlobal('fetch', fetched);
    wakeUp();
    const asked = reach('https://server.example');
    await vi.advanceTimersByTimeAsync(100);
    expect(fetched).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    await asked;
    expect(fetched).toHaveBeenCalledTimes(1);
    await reach('https://server.example');
    expect(fetched).toHaveBeenCalledTimes(2);
  });
});

describe('insisting', () => {
  it('waits for the network when there is none', async () => {
    let isOn = false;
    vi.stubGlobal('fetch', () => (isOn ? answer() : Promise.reject(new TypeError('Load failed'))));
    network(false);
    const asked = insist('https://server.example');
    await vi.advanceTimersByTimeAsync(60_000);
    isOn = true;
    await vi.advanceTimersByTimeAsync(3_000);
    expect((await asked).ok).toBe(true);
  });

  it('does not insist when there is a network and nobody answers', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Load failed')));
    network(true);
    await expect(insist('https://server.example')).rejects.toBeInstanceOf(NoSignal);
  });
});
