import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { act, type Action } from '@game/act';
import { instant } from '@game/clock';
import { sample } from '@game/sample';
import { settle } from '@game/settle';
import { emptyState } from '@game/state';
import { view, type View } from '@game/view';
import { Api } from './api';
import { Game } from './game';
import { Queue } from './queue';
import { NoSignal } from './reach';

const NOW = instant(sample.zone, '2027-03-01', '12:00');
const soon = () => new Promise((resolve) => setTimeout(resolve));

/** A server that answers when it is told to, as one that is far away. */
class SlowApi {
  readonly isIn = signal(true);
  readonly asked: Action[] = [];
  isDown = false;
  edition = 1;
  private state = settle(sample, emptyState(), NOW, () => 0.4);
  private waiting: (() => void)[] = [];

  readonly changes = () => () => undefined;

  view(): Promise<View> {
    return this.isDown ? Promise.reject(new NoSignal()) : Promise.resolve(this.see());
  }

  act(action: Action): Promise<View> {
    this.asked.push(action);
    return new Promise((resolve, reject) => {
      this.waiting.push(() => {
        if (this.isDown) return reject(new NoSignal());
        this.somebody('ada', action);
        resolve(this.see());
      });
    });
  }

  somebody(player: string, action: Action): void {
    this.state = act(sample, this.state, player, action, NOW);
  }

  /** Answers everything that has been asked for until now. */
  async answer(): Promise<void> {
    for (const one of this.waiting.splice(0)) one();
    await soon();
  }

  private see(): View {
    return { ...view(sample, this.state, 'ada', NOW), edition: this.edition };
  }
}

async function open(api: SlowApi): Promise<Game> {
  TestBed.resetTestingModule();
  const nothing = () => Promise.resolve();
  const queue = { tell: nothing, resume: nothing, clear: nothing, pending: signal({}) };
  TestBed.configureTestingModule({
    providers: [
      { provide: Api, useValue: api },
      { provide: Queue, useValue: queue },
    ],
  });
  const game = TestBed.inject(Game);
  TestBed.tick();
  await soon();
  return game;
}

beforeEach(() => localStorage.clear());

describe('the presses of the counter', () => {
  it('count at once, and the ones that have to wait travel together', async () => {
    const api = new SlowApi();
    const game = await open(api);
    game.press();
    await soon();
    for (let i = 0; i < 5; i++) game.press();
    expect(game.count()).toBe(6);
    expect(api.asked).toEqual([{ do: 'tap', times: 1 }]);
    await api.answer();
    expect(game.count()).toBe(6);
    expect(api.asked.at(-1)).toEqual({ do: 'tap', times: 5 });
    await api.answer();
    expect(game.view()?.counter?.total).toBe(6);
    expect(game.count()).toBe(6);
  });

  it('go back when somebody else had already counted the same', async () => {
    const api = new SlowApi();
    const game = await open(api);
    api.somebody('cleo', { do: 'tap' });
    game.press();
    await soon();
    expect(game.count()).toBe(1);
    await api.answer();
    expect(game.count()).toBe(1);
    expect(game.view()?.counter?.by).toEqual({ cleo: 1 });
    expect(game.notice()).toContain('otro');
  });

  it('wait without a network, even with the app closed', async () => {
    const api = new SlowApi();
    const before = await open(api);
    api.isDown = true;
    before.press();
    before.press();
    await soon();
    await api.answer();
    expect(before.count()).toBe(2);
    expect(before.offline()).toBe(true);

    api.isDown = false;
    const after = await open(api);
    await api.answer();
    expect(after.view()?.counter?.total).toBe(2);
    expect(after.count()).toBe(2);
    expect(after.offline()).toBe(false);
  });
});

describe('what is done while something else is on its way', () => {
  it('waits for its turn and is not lost', async () => {
    const api = new SlowApi();
    const game = await open(api);
    const done = [0, 1].map((item) => game.act({ do: 'tick', challenge: 'words', item, on: true }));
    await soon();
    expect(api.asked).toHaveLength(1);
    await api.answer();
    await api.answer();
    expect(await Promise.all(done)).toEqual([true, true]);
    expect(game.challenge('words')?.card?.items?.map((item) => item.done)).toEqual([true, true]);
  });
});

describe('without coverage', () => {
  it('says so, and not that something is broken', async () => {
    const api = new SlowApi();
    const game = await open(api);
    api.isDown = true;
    const done = game.act({ do: 'tick', challenge: 'words', item: 0, on: true });
    await soon();
    await api.answer();
    expect(await done).toBe(false);
    expect(game.notice()).toContain('sin cobertura');
  });

  // An iPhone leaves some requests hanging, and they fail when the next one has already been answered.
  it('is not what an old request says when a newer one has arrived', async () => {
    const api = new SlowApi();
    const game = await open(api);
    let give = () => undefined as void;
    const hanging = new Promise<View>((_, reject) => (give = () => reject(new NoSignal())));
    vi.spyOn(api, 'view').mockReturnValueOnce(hanging);
    const old = game.load();
    await game.load();
    give();
    await old;
    expect(game.offline()).toBe(false);
  });
});

describe('a game that starts again', () => {
  it('has other cards, even if they are called the same', async () => {
    const api = new SlowApi();
    const game = await open(api);
    game.reads('words');
    await game.load();
    expect(game.hasRead('words')).toBe(true);
    api.edition = 2;
    await game.load();
    expect(game.hasRead('words')).toBe(false);
    // Nor when the app is opened again.
    expect((await open(api)).hasRead('words')).toBe(false);
  });
});
