import { act, type Action } from '@game/act';
import { instant } from '@game/clock';
import { playersOf } from '@game/plan';
import { sample } from '@game/sample';
import { settle } from '@game/settle';
import { emptyState, type State } from '@game/state';
import { challengesIn, view, type Challenge } from '@game/view';
import { bestOf, endOf, todoOf, waitingFor } from './todo';

const PLAYERS = playersOf(sample);

/** A day of the invented game, seen by whoever is asked. */
class Day {
  private state: State = emptyState();
  private now: number;
  private files = 0;
  constructor(day: number, time: string) {
    this.now = instant(sample.zone, `2027-03-0${day}`, time);
    this.settle();
  }
  private settle() {
    this.state = settle(sample, this.state, this.now, () => 0.4);
  }
  at(day: number, time: string) {
    this.now = instant(sample.zone, `2027-03-0${day}`, time);
    this.settle();
    return this;
  }
  do(player: string, action: Action) {
    this.state = act(sample, this.state, player, action, this.now);
    return this;
  }
  deliver(player: string, slot: string) {
    const media = /tell|answer/.test(slot) ? ('video' as const) : ('photo' as const);
    const entry = { id: `file-${++this.files}`, media, ext: media === 'photo' ? 'jpg' : 'mp4' };
    return this.do(player, { do: 'deliver', slot, entry });
  }
  see(player: string, key: string): Challenge {
    const seen = challengesIn(view(sample, this.state, player, this.now));
    const found = seen.find((one) => one.id === key);
    if (!found) throw new Error(`${key} is not in sight`);
    return found;
  }
  todo(player: string, key: string, read = false, sending: string[] = []) {
    return todoOf(this.see(player, key), { read, sending: (slot) => sending.includes(slot) });
  }
}

describe('what is left to do', () => {
  it('is to look at the card, and then to deliver', () => {
    const day = new Day(2, '12:00');
    expect(day.todo('ada', 'doors')).toBe('read');
    expect(day.todo('ada', 'doors', true)).toBe('deliver');
    expect(day.todo('ada', 'doors', true, ['doors/door/ada'])).toBeNull();
    expect(day.deliver('ada', 'doors/door/ada').todo('ada', 'doors', true)).toBeNull();
  });
  it('is to vote as soon as it can be done', () => {
    const day = new Day(2, '12:00');
    for (const player of PLAYERS) day.deliver(player, `doors/door/${player}`);
    expect(day.todo('ada', 'doors', true)).toBe('vote');
    const [choice] = day.see('ada', 'doors').ballot?.options.filter((one) => !one.own) ?? [];
    day.do('ada', { do: 'vote', challenge: 'doors', choice: choice.id });
    expect(day.todo('ada', 'doors', true)).toBeNull();
  });
  it('is not the same for who copies a picture and for who gives the mark', () => {
    const day = new Day(1, '12:00');
    expect([day.todo('cleo', 'statues1'), day.todo('ada', 'statues1')]).toEqual(['deliver', null]);
    day.deliver('cleo', 'statues1/pose');
    expect([day.todo('cleo', 'statues1'), day.todo('ada', 'statues1')]).toEqual([null, 'score']);
  });
});

describe('who everybody waits for', () => {
  it('is whoever has not delivered, and then whoever has not voted', () => {
    const day = new Day(2, '12:00').deliver('ada', 'doors/door/ada');
    expect([...waitingFor(day.see('ben', 'doors'), PLAYERS)]).toEqual([
      ['ada', true],
      ['ben', false],
      ['cleo', false],
      ['dan', false],
    ]);
    for (const player of PLAYERS.slice(1)) day.deliver(player, `doors/door/${player}`);
    expect([...waitingFor(day.see('ben', 'doors'), PLAYERS).values()]).not.toContain(true);
  });
  it('is nobody in particular when one picture is enough for all', () => {
    expect(waitingFor(new Day(1, '12:00').see('ada', 'together1'), PLAYERS).size).toBe(0);
  });
});

describe('how something ended', () => {
  it('is said in a few words', () => {
    const day = new Day(1, '20:00').deliver('ada', 'words/tell/ada');
    day.do('ben', { do: 'point', challenge: 'words', who: 'ada' });
    day.at(6, '12:00');
    expect(endOf(day.see('ada', 'words'), (one) => one)).toBe('gana ben');
    expect(endOf(day.see('ada', 'glove'), (one) => one)).toBe('No glove.');
    expect(endOf(day.see('ada', 'together1'), (one) => one)).toBe('no lo hizo nadie');
  });
  it('has no winner when all of them have the same', () => {
    expect(bestOf(PLAYERS.map((player) => ({ player, points: 0 })))).toEqual([]);
  });
});
