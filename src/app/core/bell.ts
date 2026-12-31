import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Api } from './api';
import { Game } from './game';
import { keep, kept } from './kept';

/** Where this phone keeps the address of its line, until somebody turns it off. */
const LINE = 'line';

/** Away is where nothing can be told: on an iPhone, everywhere but in the app of the home screen. */
export type BellState = 'away' | 'blocked' | 'off' | 'on';

/** What tells this phone that something has opened while nobody looks at it. */
@Injectable({ providedIn: 'root' })
export class Bell {
  private readonly api = inject(Api);
  private readonly game = inject(Game);
  /** With the push service of its browser, that is the one that wakes the phone up. */
  private readonly line = signal<PushSubscription | null>(null);
  private readonly isLost = signal(false);
  readonly state = signal<BellState>('away');

  constructor() {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
      return;
    }
    void this.look();
    // The server may have forgotten this phone, or somebody else may have it now, so it is said each time.
    const me = computed(() => this.game.view()?.me);
    effect(() => {
      const [player, line] = [me(), this.line()];
      if (player && line) untracked(() => void this.say(line).catch(() => undefined));
    });
    effect(() => {
      const key = this.game.view()?.bell;
      if (!key || !this.isLost()) return;
      this.isLost.set(false);
      untracked(() => void this.listen(key).catch(() => undefined));
    });
  }

  /** It has to be called from a touch: that is the only moment when a phone asks for its permission. */
  async start(): Promise<void> {
    const key = this.game.view()?.bell;
    if (!key || this.state() === 'away') return;
    const answer = await Notification.requestPermission();
    if (answer !== 'granted') {
      this.state.set(answer === 'denied' ? 'blocked' : 'off');
      return;
    }
    try {
      await this.listen(key);
    } catch (error) {
      this.game.failed(error, 'bell');
    }
  }

  async stop(): Promise<void> {
    const line = this.line();
    keep(LINE, null);
    this.line.set(null);
    this.state.set('off');
    await line?.unsubscribe();
    if (line) await this.api.quiet(line.endpoint).catch(() => undefined);
  }

  /** How it was left the last time. */
  private async look(): Promise<void> {
    const registration = await navigator.serviceWorker.getRegistration();
    const line = (await registration?.pushManager.getSubscription()) ?? null;
    const { permission } = Notification;
    if (permission === 'denied') this.state.set('blocked');
    else if (permission === 'granted' && line) {
      this.line.set(line);
      this.state.set('on');
    } else {
      this.state.set('off');
      // An iPhone may lose it by itself. The permission is still there, so nobody has to be asked again.
      this.isLost.set(permission === 'granted' && kept(LINE) !== null);
    }
  }

  private async listen(key: string): Promise<void> {
    const { pushManager } = await navigator.serviceWorker.ready;
    const line = await subscribe(pushManager, bytesOf(key));
    await this.say(line);
    this.line.set(line);
    this.state.set('on');
  }

  private async say(line: PushSubscription): Promise<void> {
    const { p256dh = '', auth = '' } = line.toJSON().keys ?? {};
    await this.api.hear({ address: line.endpoint, keys: { p256dh, auth } });
    const before = kept(LINE);
    keep(LINE, line.endpoint);
    // The one that was lost may still be alive, and then everything would arrive twice.
    if (typeof before === 'string' && before !== line.endpoint) await this.api.quiet(before);
  }
}

async function subscribe(manager: PushManager, key: Uint8Array<ArrayBuffer>) {
  const how = { userVisibleOnly: true, applicationServerKey: key };
  try {
    return await manager.subscribe(how);
  } catch (error) {
    // It was listening to another server, and it can only listen to one.
    const old = await manager.getSubscription();
    if (!old) throw error;
    await old.unsubscribe();
    return manager.subscribe(how);
  }
}

const bytesOf = (text: string) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) =>
    char.charCodeAt(0),
  );
