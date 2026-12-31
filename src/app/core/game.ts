import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { MOST_TAPS, type Action } from '@game/act';
import {
  challengesIn,
  type Challenge,
  type EntryView,
  type PlayerView,
  type View,
} from '@game/view';
import { Api, NotAllowed, NotIn, type Ready, type Size } from './api';
import { missing, oneMore, type Presses } from './presses';
import { Queue } from './queue';
import { Slips } from './slips';
import { todoOf, type Todo } from './todo';
import { REFUSALS, whyNot } from './words';

const READ = 'read-cards';
const LAST = 'last-view';
const PRESSES = 'presses';

/** What the screens show and what they can do. They never talk to the server themselves. */
@Injectable({ providedIn: 'root' })
export class Game {
  private readonly api = inject(Api);
  private readonly queue = inject(Queue);
  private readonly slips = inject(Slips);

  readonly view = signal<View | null>(null);
  /** Something to tell for a moment. */
  readonly notice = signal('');
  readonly offline = signal(false);
  private readonly waiting = signal(0);
  readonly busy = computed(() => this.waiting() > 0);
  /** Secret cards that have already been looked at in this phone. */
  private readonly read = signal(keptList(READ));

  readonly me = computed(() => this.player(this.view()?.me ?? ''));

  private readonly presses = signal<Presses | null>(null);
  /** The presses of this player that the server has. */
  private readonly counted = computed(() => {
    const view = this.view();
    return view?.counter?.by[view.me] ?? 0;
  });
  private readonly uncounted = computed(() => missing(this.presses(), this.counted()));
  /** What the counter says, with the presses that are still on their way. */
  readonly count = computed(() => (this.view()?.counter?.total ?? 0) + this.uncounted());

  private timer: ReturnType<typeof setTimeout> | undefined;
  private turn: Promise<unknown> = Promise.resolve();
  private isCounting = false;
  /** How many times the game has been asked for. */
  private asked = 0;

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
    const turn = ++this.asked;
    try {
      this.show(await this.api.view());
      this.offline.set(false);
      void this.sendPresses();
      void this.slips.send();
    } catch (error) {
      // One that was left hanging says nothing about the ones that came after it.
      if (turn === this.asked) this.offline.set(!(error instanceof NotIn));
      this.slips.note(error, 'view');
    }
  }

  /** Does something, or says why it cannot be done. Returns whether it was done. */
  async act(action: Action): Promise<boolean> {
    return this.change(() => this.api.act(action), action.do);
  }

  private change(ask: () => Promise<View>, what: string): Promise<boolean> {
    return this.inTurn(async () => {
      try {
        this.show(await ask());
        this.offline.set(false);
        return true;
      } catch (error) {
        if (!(error instanceof NotIn)) this.failed(error, what);
        return false;
      }
    });
  }

  /** One thing after another, so that what is done while something is on its way is not lost. */
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    this.waiting.update((waiting) => waiting + 1);
    const mine = this.turn.then(work).finally(() => this.waiting.update((waiting) => waiting - 1));
    this.turn = mine.catch(() => undefined);
    return mine;
  }

  /** Moves the clock of a rehearsal for everybody. */
  setClock(day: number, time: string): Promise<boolean> {
    return this.change(() => this.api.setClock(day, time), 'clock');
  }

  restart(): Promise<boolean> {
    return this.change(() => this.api.restart(), 'restart');
  }

  /** One more in the counter. It counts here at once and reaches the server when it can. */
  press(): void {
    this.keepPresses(oneMore(this.presses(), this.counted()));
    void this.sendPresses();
  }

  private async sendPresses(): Promise<void> {
    if (this.isCounting || this.uncounted() === 0) return;
    this.isCounting = true;
    await this.inTurn(async () => {
      try {
        while (this.uncounted() > 0) {
          const before = this.counted();
          const times = Math.min(this.uncounted(), MOST_TAPS);
          this.show(await this.api.act({ do: 'tap', times }));
          this.offline.set(false);
          const lost = before + times - this.counted();
          if (lost > 0) this.giveBack(lost);
        }
        this.keepPresses(null);
      } catch (error) {
        // Without coverage they stay here, and the next time that there is an answer they go.
        if (error instanceof NotAllowed) {
          this.keepPresses(null);
          this.tell(REFUSALS[error.reason]);
        } else this.offline.set(!(error instanceof NotIn));
      }
    });
    this.isCounting = false;
  }

  /** Two who press for the same thing count as one. */
  private giveBack(lost: number): void {
    const presses = this.presses();
    if (presses) this.keepPresses({ ...presses, count: presses.count - lost });
    this.tell('esa ya la ha apuntado otro');
  }

  private keepPresses(presses: Presses | null): void {
    this.presses.set(presses);
    keep(PRESSES, presses);
  }

  /** Leaves a file on its way. It arrives now or when there is coverage. */
  async deliver(slot: string, ready: Ready, title: string): Promise<void> {
    await this.queue.add(this.view()?.me ?? '', slot, ready, title);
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

  hasRead(challenge: string): boolean {
    return this.read().includes(`${this.view()?.me}/${challenge}`);
  }

  /** What this player still has to do in a challenge. */
  todo(challenge: Challenge): Todo | null {
    return todoOf(challenge, {
      read: this.hasRead(challenge.id),
      sending: (slot) => slot in this.queue.pending(),
    });
  }

  address(entry: Pick<EntryView, 'id' | 'media'>, size: Size): Promise<string> {
    return this.api.media(entry, size);
  }

  /** Where the calendar of the phone can take a day from. */
  calendar(note: string): string {
    return this.api.calendar(note);
  }

  /** Says why something could not be done, and writes it down if it is because something is broken. */
  failed(error: unknown, what: string): void {
    this.tell(whyNot(error));
    this.slips.note(error, what);
  }

  tell(text: string): void {
    clearTimeout(this.timer);
    this.notice.set(text);
    this.timer = setTimeout(() => this.notice.set(''), 3200);
  }

  /** What it was like the last time is shown at once, and then what there is now. */
  private async start(): Promise<void> {
    if (!this.view()) this.view.set(keptView());
    this.presses.set(keptPresses());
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
    this.keepPresses(null);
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

function keptPresses(): Presses | null {
  const presses = kept(PRESSES) as Presses | null;
  return Number.isInteger(presses?.count) && Number.isInteger(presses?.base) ? presses : null;
}

/** Only this app writes it, but one written by an older version could be missing something. */
function keptView(): View | null {
  const view = kept(LAST) as View | null;
  return view && Array.isArray(view.stages) && Array.isArray(view.album) && 'menu' in view
    ? view
    : null;
}
