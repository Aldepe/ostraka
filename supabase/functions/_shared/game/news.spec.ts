import { act } from './act.ts';
import { instant } from './clock.ts';
import { newsOf } from './news.ts';
import { sample } from './sample.ts';
import { settle } from './settle.ts';
import { emptyState } from './state.ts';

const ALL = ['ada', 'ben', 'cleo', 'dan'];
const at = (day: number, time: string) => instant(sample.zone, `2027-03-0${day}`, time);

/** A game that somebody looks at from outside. */
class Trip {
  state = emptyState();
  private files = 0;
  do(at: number, player: string, action: Parameters<typeof act>[3]) {
    this.state = act(
      sample,
      settle(sample, this.state, at, () => 0.4),
      player,
      action,
      at,
    );
    return this;
  }
  doors(at: number, ...players: string[]) {
    for (const player of players) {
      const entry = { id: `file-${++this.files}`, media: 'photo' as const, ext: 'jpg' };
      this.do(at, player, { do: 'deliver', slot: `doors/door/${player}`, entry });
    }
    return this;
  }
  news(at: number, player = 'ada') {
    return newsOf(sample, this.state, at).find((one) => one.player === player);
  }
}

describe('what is worth telling', () => {
  it('is the game that has just opened', () => {
    const trip = new Trip();
    expect(trip.news(at(1, '07:59'))).toBeUndefined();
    expect(newsOf(sample, trip.state, at(1, '08:00')).map((one) => one.player)).toEqual(ALL);
    expect(trip.news(at(1, '08:00'))).toEqual({
      player: 'ada',
      // The pictures of every day are not news.
      ids: ['play/words/1'],
      votes: [],
      isStory: false,
      games: ['ODD WORDS'],
      letters: [],
      day: 1,
    });
  });

  it('is not a game that opened hours ago', () => {
    expect(new Trip().news(at(1, '10:59'))).toBeDefined();
    expect(new Trip().news(at(1, '11:00'))).toBeUndefined();
  });

  it('is a vote that opens, to whoever has not voted', () => {
    const trip = new Trip().doors(at(2, '18:00'), 'ada', 'ben', 'cleo');
    expect(trip.news(at(2, '18:01'))).toBeUndefined();
    trip.doors(at(2, '18:05'), 'dan');
    expect(trip.news(at(2, '18:05'))).toMatchObject({
      ids: ['vote/doors/2'],
      votes: ['A DOOR LIKE YOU'],
      games: [],
      day: 2,
    });
    trip.do(at(2, '18:06'), 'ada', { do: 'vote', challenge: 'doors', choice: 'file-2' });
    expect(trip.news(at(2, '18:07'))).toBeUndefined();
    expect(trip.news(at(2, '18:07'), 'ben')).toBeDefined();
  });

  it('is a vote with its own hour, even if somebody has not delivered', () => {
    const trip = new Trip();
    const entry = { id: 'file-noon', media: 'photo' as const, ext: 'jpg' };
    trip.do(at(2, '13:00'), 'ben', { do: 'deliver', slot: 'hat/noon', entry });
    expect(trip.news(at(2, '21:59'))).toBeUndefined();
    expect(trip.news(at(2, '22:00'))?.votes).toEqual(['THE HAT']);
  });

  it('is the end of a story, that is solved and not voted', () => {
    expect(new Trip().news(at(4, '21:00'))).toMatchObject({ votes: ['THE PARCEL'], isStory: true });
  });

  it('wakes nobody up: a vote that opens at night is told with the next game', () => {
    const trip = new Trip().doors(at(2, '20:00'), 'ada', 'ben');
    expect(trip.news(at(2, '27:00'))).toBeUndefined();
    expect(trip.news(at(3, '07:59'))).toBeUndefined();
    expect(trip.news(at(3, '08:00'))).toEqual({
      player: 'ada',
      ids: ['vote/doors/2', 'play/question/3'],
      votes: ['A DOOR LIKE YOU'],
      isStory: false,
      games: ['THE QUESTION'],
      letters: [],
      // Without that vote there is no new game.
      day: 2,
    });
  });

  it('is a letter that can be opened, at noon and to whoever wrote one', () => {
    const entry = { id: 'file-letter', media: 'video' as const, ext: 'mp4' };
    const trip = new Trip().do(at(4, '12:00'), 'ada', {
      do: 'skip',
      challenge: 'parcel',
      on: true,
    });
    trip.do(at(5, '12:00'), 'ada', {
      do: 'deliver',
      slot: 'letter/letter/ada',
      entry,
    });
    const noon = Date.parse('2028-03-01T10:00:00Z');
    expect(trip.news(Date.parse('2028-03-01T08:30:00Z'))).toBeUndefined();
    expect(trip.news(noon)).toEqual({
      player: 'ada',
      ids: ['open/letter/5'],
      votes: [],
      isStory: false,
      games: [],
      letters: ['THE LETTER'],
      day: 5,
    });
    expect(trip.news(noon, 'ben')).toBeUndefined();
    expect(trip.news(noon + 4 * 86_400_000)).toBeUndefined();
  });

  it('follows the changes of plans', () => {
    const trip = new Trip().do(at(1, '07:00'), 'ada', { do: 'move', challenge: 'words', stage: 2 });
    expect(trip.news(at(1, '08:00'))).toBeUndefined();
    expect(trip.news(at(2, '08:00'))?.ids).toEqual(['play/words/2', 'play/doors/2', 'play/hat/2']);
    trip.do(at(1, '07:00'), 'ada', { do: 'skip', challenge: 'hat', on: true });
    expect(trip.news(at(2, '08:00'))?.games).toEqual(['ODD WORDS', 'A DOOR LIKE YOU']);
  });
});
