import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Api } from './api';
import { Game } from './game';
import { BROKEN } from './words';

/** Away is where nothing can be told: on an iPhone, everywhere but in the app of the home screen. */
export type BellState = 'away' | 'blocked' | 'off' | 'on';

/** What tells this phone that something has opened while nobody looks at it. */
@Injectable({ providedIn: 'root' })
export class Bell {
  private readonly api = inject(Api);
  private readonly game = inject(Game);
  private readonly kept = signal<PushSubscription | null>(null);
  readonly state = signal<BellState>('away');

  constructor() {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
      return;
    }
    void this.look();
    // The server may have forgotten this phone, or somebody else may have it now, so it is said each time.
    const me = computed(() => this.game.view()?.me);
    effect(() => {
      const [player, kept] = [me(), this.kept()];
      if (player && kept) untracked(() => void this.say(kept).catch(() => undefined));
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
      const { pushManager } = await navigator.serviceWorker.ready;
      const kept = await listen(pushManager, bytesOf(key));
      await this.say(kept);
      this.kept.set(kept);
      this.state.set('on');
    } catch {
      this.game.tell(BROKEN);
    }
  }

  async stop(): Promise<void> {
    const kept = this.kept();
    this.kept.set(null);
    this.state.set('off');
    await kept?.unsubscribe();
    if (kept) await this.api.quiet(kept.endpoint).catch(() => undefined);
  }

  /** How it was left the last time. */
  private async look(): Promise<void> {
    const registration = await navigator.serviceWorker.getRegistration();
    const kept = (await registration?.pushManager.getSubscription()) ?? null;
    const { permission } = Notification;
    if (permission === 'denied') this.state.set('blocked');
    else if (permission === 'granted' && kept) {
      this.kept.set(kept);
      this.state.set('on');
    } else this.state.set('off');
  }

  private say(kept: PushSubscription): Promise<void> {
    const { p256dh = '', auth = '' } = kept.toJSON().keys ?? {};
    return this.api.hear({ address: kept.endpoint, keys: { p256dh, auth } });
  }
}

async function listen(manager: PushManager, key: Uint8Array<ArrayBuffer>) {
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
