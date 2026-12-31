import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Phone } from '@game/phone';
import type { View } from '@game/view';
import { Api } from './api';
import { Bell } from './bell';
import { Game } from './game';

const KEY = `B${'A'.repeat(86)}`;
const PHONE = { address: 'https://web.push.apple.com/a', keys: { p256dh: KEY, auth: 'auth' } };

/** An iPhone with the app in its home screen. */
class Pocket {
  permission: NotificationPermission = 'default';
  answer: NotificationPermission = 'granted';
  kept: object | null = null;
  address = PHONE.address;
  readonly told: string[] = [];
  /** It is listening to the bell of another server. */
  isTaken = false;

  constructor() {
    const pushManager = {
      getSubscription: () => Promise.resolve(this.kept),
      subscribe: ({ applicationServerKey }: { applicationServerKey: Uint8Array }) => {
        this.told.push(`subscribe ${applicationServerKey.length}`);
        if (this.isTaken) return Promise.reject(new DOMException('', 'InvalidStateError'));
        this.keep();
        return Promise.resolve(this.kept);
      },
    };
    const registration = { pushManager };
    vi.stubGlobal('PushManager', class {});
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const pocket = this;
    vi.stubGlobal('Notification', {
      get permission() {
        return pocket.permission;
      },
      requestPermission: () => {
        this.told.push('ask');
        this.permission = this.answer;
        return Promise.resolve(this.answer);
      },
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        ready: Promise.resolve(registration),
        getRegistration: () => Promise.resolve(registration),
      },
    });
  }

  keep(): void {
    this.kept = {
      endpoint: this.address,
      toJSON: () => ({ endpoint: this.address, keys: PHONE.keys }),
      unsubscribe: () => {
        this.told.push('unsubscribe');
        this.kept = null;
        this.isTaken = false;
        return Promise.resolve(true);
      },
    };
  }
}

const soon = () => new Promise((resolve) => setTimeout(resolve));

async function open() {
  const heard: Phone[] = [];
  const quiet: string[] = [];
  const view = signal<Partial<View> | null>({ me: 'ada', bell: KEY });
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Api,
        useValue: {
          hear: (phone: Phone) => Promise.resolve(void heard.push(phone)),
          quiet: (address: string) => Promise.resolve(void quiet.push(address)),
        },
      },
      { provide: Game, useValue: { view, tell: () => undefined } },
    ],
  });
  const bell = TestBed.inject(Bell);
  await soon();
  TestBed.tick();
  await soon();
  return { bell, heard, quiet, view };
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'serviceWorker');
});

describe('the bell of a phone', () => {
  it('is away where nothing can be told, as in a page of Safari', async () => {
    const { bell } = await open();
    expect(bell.state()).toBe('away');
  });

  it('asks within the touch, and then says to the server which phone it is', async () => {
    const pocket = new Pocket();
    const { bell, heard } = await open();
    expect(bell.state()).toBe('off');
    const starting = bell.start();
    // An iPhone does not ask for anything once the touch has ended.
    expect(pocket.told).toEqual(['ask']);
    await starting;
    expect(pocket.told).toEqual(['ask', 'subscribe 65']);
    expect(heard).toEqual([PHONE]);
    expect(bell.state()).toBe('on');
  });

  it('is blocked when somebody says no', async () => {
    const pocket = new Pocket();
    pocket.answer = 'denied';
    const { bell, heard } = await open();
    await bell.start();
    expect(bell.state()).toBe('blocked');
    expect(heard).toEqual([]);
  });

  it('is said again when the app starts, and when somebody else comes in', async () => {
    const pocket = new Pocket();
    pocket.permission = 'granted';
    pocket.keep();
    const { bell, heard, view } = await open();
    expect(bell.state()).toBe('on');
    expect(heard).toEqual([PHONE]);
    view.set({ me: 'ada', bell: KEY });
    TestBed.tick();
    expect(heard).toHaveLength(1);
    view.set({ me: 'ben', bell: KEY });
    TestBed.tick();
    expect(heard).toHaveLength(2);
  });

  it('changes of server', async () => {
    const pocket = new Pocket();
    pocket.keep();
    pocket.isTaken = true;
    const { bell, heard } = await open();
    await bell.start();
    expect(pocket.told).toEqual(['ask', 'subscribe 65', 'unsubscribe', 'subscribe 65']);
    expect(heard).toEqual([PHONE]);
  });

  // An iPhone loses it by itself from time to time, and the permission is still there.
  it('comes back by itself when the phone has lost it', async () => {
    const pocket = new Pocket();
    pocket.permission = 'granted';
    pocket.keep();
    await open();
    pocket.kept = null;
    pocket.address = 'https://web.push.apple.com/b';
    const { bell, heard, quiet } = await open();
    expect(pocket.told).toEqual(['subscribe 65']);
    expect(new Set(heard.map((phone) => phone.address))).toEqual(new Set([pocket.address]));
    // If the old one were still alive, everything would arrive twice.
    expect(quiet).toEqual([PHONE.address]);
    expect(bell.state()).toBe('on');
  });

  it('does not come back when somebody stopped it', async () => {
    const pocket = new Pocket();
    pocket.permission = 'granted';
    pocket.keep();
    const before = await open();
    await before.bell.stop();
    pocket.told.length = 0;
    const { bell, heard } = await open();
    expect(pocket.told).toEqual([]);
    expect(heard).toEqual([]);
    expect(bell.state()).toBe('off');
  });

  it('stops', async () => {
    const pocket = new Pocket();
    pocket.permission = 'granted';
    pocket.keep();
    const { bell, quiet } = await open();
    await bell.stop();
    expect(pocket.kept).toBeNull();
    expect(quiet).toEqual([PHONE.address]);
    expect(bell.state()).toBe('off');
  });
});
