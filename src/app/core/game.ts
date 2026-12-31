import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import type { Action } from '@game/act';
import {
  challengesIn,
  type Challenge,
  type EntryView,
  type PlayerView,
  type View,
} from '@game/view';
import { Api, NotAllowed, NotIn, type Ready, type Size } from './api';
import { Queue } from './queue';
import { statusOf, type Status } from './status';
import { stepsOf, type Step } from './steps';
import { BROKEN, REFUSALS } from './words';

const READ = 'read-cards';
const LAST = 'last-view';

/** What the screens show and what they can do. They never talk to the server themselves. */
@Injectable({ providedIn: 'root' })
export class Game {
  private readonly api = inject(Api);
  private readonly queue = inject(Queue);

  readonly view = signal<View | null>(null);
  /** Something to tell for a moment. */
  readonly notice = signal('');
  readonly busy = signal(false);
  readonly offline = signal(false);
  /** The day being looked at, when it is not today. */
  private readonly chosen = signal<number | null>(null);
  /** Secret cards that have already been looked at in this phone. */
  private readonly read = signal(keptList(READ));

  readonly me = computed(() => this.player(this.view()?.me ?? ''));
  readonly stage = computed(() => {
    const view = this.view();
    const open = view?.stages.filter((stage) => stage.state !== 'locked') ?? [];
    return (
      open.find((stage) => stage.n === this.chosen()) ??
      open.find((stage) => stage.n === view?.current) ??
      null
    );
  });

  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.queue.tell(
      (view) => {
        this.show(view);
        this.tell('subido');
      },
      (error) => this.tell(REFUSALS[error.reason]),
    );
    this.api.changes(() => void this.load());
    effect(() => {
      const isIn = this.api.isIn();
      untracked(() => {
        if (isIn) void this.start();
        if (isIn === false) this.forget();
      });
    });
  }

  async load(): Promise<void> {
    if (!this.api.isIn()) return;
    try {
      this.show(await this.api.view());
      this.offline.set(false);
    } catch (error) {
      this.offline.set(!(error instanceof NotIn));
    }
  }

  /** Does something, or says why it cannot be done. Returns whether it was done. */
  async act(action: Action): Promise<boolean> {
    return this.change(() => this.api.act(action));
  }

  private async change(ask: () => Promise<View>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    try {
      this.show(await ask());
      this.offline.set(false);
      return true;
    } catch (error) {
      if (!(error instanceof NotIn)) {
        this.tell(error instanceof NotAllowed ? REFUSALS[error.reason] : BROKEN);
      }
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  /** Moves the clock of a rehearsal for everybody. */
  setClock(day: number, time: string): Promise<boolean> {
    return this.change(() => this.api.setClock(day, time));
  }

  restart(): Promise<boolean> {
    return this.change(() => this.api.restart());
  }

  /** One more in the counter. Two who press for the same thing count as one. */
  async tap(): Promise<boolean> {
    const before = this.view()?.counter?.total ?? 0;
    if (!(await this.act({ do: 'tap' }))) return false;
    const isNew = (this.view()?.counter?.total ?? 0) > before;
    if (!isNew) this.tell('esa ya la ha apuntado otro');
    return isNew;
  }

  /** Leaves a file on its way. It arrives now or when there is coverage. */
  async deliver(slot: string, ready: Ready, people: string[]): Promise<void> {
    await this.queue.add(this.view()?.me ?? '', slot, ready, people);
  }

  look(day: number): void {
    this.chosen.set(day === this.view()?.current ? null : day);
  }

  /** The card of this challenge has been seen, so it does not have to be asked for again. */
  reads(challenge: string): void {
    const card = `${this.view()?.me}/${challenge}`;
    if (this.read().includes(card)) return;
    this.read.update((read) => [...read, card]);
    keep(READ, this.read());
  }

  player(key: string | null): PlayerView | undefined {
    return this.view()?.players.find((player) => player.key === key);
  }

  name(key: string | null): string {
    return this.player(key)?.name ?? '';
  }

  challenge(id: string): Challenge | undefined {
    const view = this.view();
    return view ? challengesIn(view).find((one) => one.id === id) : undefined;
  }

  /** What there is to do in a challenge, and what of it is already done. */
  steps(challenge: Challenge): Step[] {
    return stepsOf(challenge, {
      read: this.read().includes(`${this.view()?.me}/${challenge.id}`),
      sending: (slot) => slot in this.queue.pending(),
    });
  }

  status(challenge: Challenge): Status {
    const players = this.view()?.players.map((player) => player.key) ?? [];
    return statusOf(challenge, this.steps(challenge), players, (key) => this.name(key));
  }

  address(entry: Pick<EntryView, 'id' | 'media'>, size: Size): Promise<string> {
    return this.api.media(entry, size);
  }

  tell(text: string): void {
    clearTimeout(this.timer);
    this.notice.set(text);
    this.timer = setTimeout(() => this.notice.set(''), 3200);
  }

  /** What it was like the last time is shown at once, and then what there is now. */
  private async start(): Promise<void> {
    if (!this.view()) this.view.set(keptView());
    await this.load();
    const me = this.view()?.me;
    if (me) await this.queue.resume(me);
  }

  private show(view: View): void {
    this.view.set(view);
    keep(LAST, view);
  }

  private forget(): void {
    this.view.set(null);
    this.read.set([]);
    void this.queue.clear();
    keep(LAST, null);
    keep(READ, []);
  }
}

function keep(name: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(name);
    else localStorage.setItem(name, JSON.stringify(value));
  } catch {
    // Without a store it is only asked for again next time.
  }
}

function kept(name: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(name) ?? 'null');
  } catch {
    return null;
  }
}

function keptList(name: string): string[] {
  const list = kept(name);
  return Array.isArray(list) ? list.filter((one) => typeof one === 'string') : [];
}

/** Only this app writes it, but one written by an older version could be missing something. */
function keptView(): View | null {
  const view = kept(LAST) as View | null;
  return view && Array.isArray(view.stages) && Array.isArray(view.album) && 'collage' in view
    ? view
    : null;
}
