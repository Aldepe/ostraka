/** Nobody answers. Each phone says it in its own words, and it is not a failure of the app. */
export class NoSignal extends Error {
  override readonly name = 'NoSignal';
}

/** What has this in its address, or in its headers, does not go through the service worker. */
export const MARK = 'ngsw-bypass';
/** What an iPhone asks for in the moment of waking up is left hanging for half a minute. */
const REST = 500;
const AGAIN = 2_000;

const pause = (time: number) => new Promise<void>((resolve) => setTimeout(resolve, time));

let awake = Promise.resolve();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') awake = pause(REST);
});

/** As `fetch`, but it waits for the phone to be awake and it fails always in the same way. */
export const reach: typeof fetch = async (input, init) => {
  await awake;
  try {
    const isMarked = new Headers(init?.headers).has(MARK);
    return await fetch(isMarked ? input : direct(input), init);
  } catch {
    throw new NoSignal();
  }
};

/**
 * For the library that keeps the session. After a failure it waits for more than a minute to try again, so with
 * no network at all it is not told until there is one.
 */
export const insist: typeof fetch = async (input, init) => {
  for (;;) {
    try {
      return await reach(input, init);
    } catch (error) {
      if (navigator.onLine) throw error;
      await pause(AGAIN);
    }
  }
};

/** Nobody waits for ever for something that needs the network. */
export function within<T>(limit: number, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new NoSignal()), limit);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/**
 * The service worker is there to open the app without a network. Here it only gets in between: it says that there
 * is none with a 504, as if it were the server.
 */
function direct(input: RequestInfo | URL): RequestInfo {
  if (input instanceof Request) return input;
  const address = input.toString();
  return `${address}${address.includes('?') ? '&' : '?'}${MARK}=1`;
}
