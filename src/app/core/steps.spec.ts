import { act, type Action } from '@game/act';
import { instant } from '@game/clock';
import { playersOf } from '@game/plan';
import { sample } from '@game/sample';
import { settle } from '@game/settle';
import { emptyState, type State } from '@game/state';
import { challengesIn, view, type Challenge } from '@game/view';
import { missingText, statusOf } from './status';
import { currentOf, stepsOf } from './steps';

const PLAYERS = playersOf(sample);

/** A day of the invented game, seen by whoever is asked. */
class Day {
  private state: State = emptyState();
  private now: number;
  private files = 0;
  constructor(day: number, time: string) {
    this.now = instant(sample.zone, `2027-03-0${day}`, time);
    this.state.closed.push('doors', 'hat', 'question', 'parcel');
    this.state.closed = this.state.closed.filter((key) => !this.today(day).includes(key));
    this.settle();
  }
  private today = (day: number) => sample.stages[day - 1].challenges.map((one) => one.key);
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
  deliver(player: string, slot: string, media: 'photo' | 'video' = 'photo') {
    const ext = media === 'photo' ? 'jpg' : 'mp4';
    const entry = { id: `file-${++this.files}`, media, ext, people: [] };
    return this.do(player, { do: 'deliver', slot, entry });
  }
  see(player: string, key: string): Challenge {
    const found = challengesIn(view(sample, this.state, player, this.now)).find(
      (one) => one.id === key,
    );
    if (!found) throw new Error(`${key} is not in sight`);
    return found;
  }
  steps(player: string, key: string, read = false, sending: string[] = []) {
    return stepsOf(this.see(player, key), { read, sending: (slot) => sending.includes(slot) });
  }
  /** What the menu says of it. */
  says(player: string, key: string, read = false) {
    const steps = this.steps(player, key, read);
    return statusOf(this.see(player, key), steps, PLAYERS, (one) => one ?? '');
  }
}

const states = (steps: ReturnType<typeof stepsOf>) => steps.map((step) => step.state);

describe('the steps of a challenge', () => {
  it('start with the card, and what depends on it comes later', () => {
    const day = new Day(1, '20:00');
    expect(states(day.steps('ada', 'words'))).toEqual(['now', 'later', 'now', 'now']);
    expect(currentOf(day.steps('ada', 'words'))?.button).toBe('see my words');
    expect(currentOf(day.steps('ada', 'words', true))?.does).toBe('tick');
  });
  it('are done one by one', () => {
    const day = new Day(1, '20:00');
    for (const item of [0, 1]) day.do('ada', { do: 'tick', challenge: 'words', item, on: true });
    expect(currentOf(day.steps('ada', 'words', true))?.does).toBe('deliver');
    day.deliver('ada', 'words/tell/ada', 'video');
    expect(states(day.steps('ada', 'words', true))).toEqual(['done', 'done', 'now', 'done']);
  });
  it('count what is on its way as done', () => {
    const steps = new Day(2, '12:00').steps('ada', 'doors', true, ['doors/door/ada']);
    expect(states(steps)).toEqual(['done', 'done', 'later']);
  });
  it('put the vote before anything else', () => {
    const day = new Day(2, '22:30').deliver('ben', 'hat/noon');
    expect(currentOf(day.steps('ada', 'hat'))?.does).toBe('vote');
  });
  it('are not the same for who delivers and for who gives the mark', () => {
    const day = new Day(1, '12:00');
    expect(states(day.steps('cleo', 'statue1'))).toEqual(['now', 'later']);
    expect(states(day.steps('ada', 'statue1'))).toEqual(['later', 'later']);
    day.deliver('cleo', 'statue1/pose');
    expect(states(day.steps('cleo', 'statue1'))).toEqual(['done', 'later']);
    expect(states(day.steps('ada', 'statue1'))).toEqual(['done', 'now']);
    day.do('ada', { do: 'score', entry: 'file-1', value: 8 });
    expect(states(day.steps('ada', 'statue1'))).toEqual(['done', 'done']);
  });
  it('leave as they are the ones that only have to be known', () => {
    expect(states(new Day(4, '12:00').steps('ada', 'parcel', true))).toEqual([
      'done',
      'now',
      'told',
      'later',
    ]);
  });
});

describe('who is missing', () => {
  const say = (what: 'lo' | 'el voto', ...missing: string[]) =>
    missingText(what, missing, PLAYERS, 'ada', (one) => one);
  it('is said to whoever reads it', () => {
    expect(say('lo', ...PLAYERS)).toBe('falta lo de todos');
    expect(say('lo', 'ada')).toBe('solo falta lo tuyo');
    expect(say('lo', 'ada', 'ben')).toBe('falta lo tuyo y lo de ben');
    expect(say('lo', 'ben', 'dan')).toBe('falta lo de ben y dan');
    expect(say('el voto', 'ada', 'ben')).toBe('falta tu voto y el de ben');
    expect(say('el voto', 'ada')).toBe('solo falta tu voto');
    expect(say('el voto')).toBe('');
  });
});

describe('what the menu says of a challenge', () => {
  it('is the first thing to do, without the details', () => {
    expect(new Day(1, '20:00').says('ada', 'words', true)).toEqual({
      is: 'mine',
      text: 'Say them today in a normal sentence',
    });
  });
  it('is who has not delivered', () => {
    const day = new Day(2, '12:00');
    for (const player of ['ada', 'ben', 'dan']) day.deliver(player, `doors/door/${player}`);
    expect(day.says('ada', 'doors', true)).toEqual({ is: 'others', text: 'esperando a cleo' });
    expect(new Day(1, '12:00').says('ada', 'statue1').text).toBe('esperando a cleo y dan');
  });
  it('is to vote, and who is left', () => {
    const day = new Day(2, '22:30').deliver('ben', 'hat/noon');
    expect(day.says('ada', 'hat', true)).toEqual({ is: 'mine', text: 'toca votar' });
    for (const player of ['ben', 'cleo', 'dan'])
      day.do(player, { do: 'vote', challenge: 'hat', choice: 'ada' });
    expect(day.says('ada', 'hat', true).text).toBe('toca votar. solo faltas tú');
    expect(day.says('ben', 'hat', true)).toEqual({ is: 'others', text: 'falta el voto de ada' });
  });
  it('is how it ended', () => {
    const day = new Day(1, '20:00').deliver('cleo', 'statue1/pose');
    day.do('ada', { do: 'score', entry: 'file-1', value: 8 });
    day.do('ben', { do: 'score', entry: 'file-1', value: 7 });
    expect(day.says('cleo', 'statue1')).toEqual({ is: 'over', text: 'nota: 7,5' });
    expect(day.at(7, '12:00').says('ada', 'glove').text).toBe('No glove.');
    expect(day.says('ada', 'words').text).toBe('no lo hizo nadie');
  });
});
